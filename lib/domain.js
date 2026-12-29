// Pure helpers: turn user input into a blockable domain and into DNR rules.
// No browser APIs here, so Node tests can import this file directly.

const MAX_DOMAIN_LENGTH = 253;
const LABEL_PATTERN = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;
const SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:\/\//i;
const IPV4_PATTERN = /^\d{1,3}(\.\d{1,3}){3}$/;

export const ERRORS = Object.freeze({
  EMPTY: "Bitte eine Domain oder Adresse eingeben.",
  SCHEME: "Nur Adressen mit http:// oder https:// sind möglich.",
  CREDENTIALS: "Adressen mit Benutzername oder Passwort (@) sind nicht eindeutig.",
  MALFORMED: "Das ist keine gültige Domain. Beispiel: example.com",
  IP: "IP-Adressen werden nicht unterstützt. Bitte einen Domainnamen eingeben.",
  SINGLE_LABEL: "Bitte eine vollständige Domain mit Endung eingeben, z. B. example.com.",
  TOO_LONG: "Die Domain ist zu lang.",
});

/**
 * Normalize user input (bare domain or HTTP(S) address) to a lowercase ASCII
 * domain. A leading "www." is dropped; other subdomains are kept.
 * Returns { ok: true, domain, hadPath, strippedWww } or { ok: false, error }.
 */
export function normalizeDomainInput(rawInput) {
  const input = String(rawInput ?? "").trim();
  if (input === "") return fail(ERRORS.EMPTY);
  if (/\s/.test(input)) return fail(ERRORS.MALFORMED);

  const hasScheme = SCHEME_PATTERN.test(input);
  if (hasScheme && !/^https?:\/\//i.test(input)) return fail(ERRORS.SCHEME);
  if (!hasScheme && input.startsWith("//")) return fail(ERRORS.MALFORMED);

  let url;
  try {
    url = new URL(hasScheme ? input : `http://${input}`);
  } catch {
    return fail(ERRORS.MALFORMED);
  }
  if (url.username !== "" || url.password !== "" || input.includes("@")) {
    return fail(ERRORS.CREDENTIALS);
  }

  let host = url.hostname;
  if (host.startsWith("[")) return fail(ERRORS.IP);
  if (host.endsWith(".")) host = host.slice(0, -1);
  if (IPV4_PATTERN.test(host)) return fail(ERRORS.IP);
  if (host.length > MAX_DOMAIN_LENGTH) return fail(ERRORS.TOO_LONG);

  const labels = host.split(".");
  if (!labels.every((label) => LABEL_PATTERN.test(label))) {
    return fail(ERRORS.MALFORMED);
  }
  if (/^\d+$/.test(labels[labels.length - 1])) return fail(ERRORS.MALFORMED);

  let strippedWww = false;
  if (labels[0] === "www" && labels.length > 2) {
    labels.shift();
    strippedWww = true;
  }
  if (labels.length < 2) return fail(ERRORS.SINGLE_LABEL);

  const hadPath =
    url.pathname.replace(/\/+$/, "") !== "" || url.search !== "" || url.hash !== "";
  return { ok: true, domain: labels.join("."), hadPath, strippedWww };
}

/** True when `domain` equals `listed` or is a subdomain of it. */
export function isCoveredBy(domain, listed) {
  return domain === listed || domain.endsWith(`.${listed}`);
}

/** Build the single DNR rule that blocks top-level HTTP(S) loads of `domain`. */
export function buildBlockRule(id, domain) {
  return {
    id,
    priority: 1,
    action: { type: "block" },
    condition: {
      urlFilter: "|http",
      requestDomains: [domain],
      resourceTypes: ["main_frame"],
    },
  };
}

/** True when `rule` was written by buildBlockRule (one domain, main_frame block). */
export function isBlockRule(rule) {
  const c = rule?.condition;
  return (
    rule?.action?.type === "block" &&
    Array.isArray(c?.requestDomains) &&
    c.requestDomains.length === 1 &&
    Array.isArray(c?.resourceTypes) &&
    c.resourceTypes.length === 1 &&
    c.resourceTypes[0] === "main_frame"
  );
}

/** Sorted list of { id, domain } for the blocker's rules. */
export function listBlockedDomains(rules) {
  return rules
    .filter(isBlockRule)
    .map((rule) => ({ id: rule.id, domain: rule.condition.requestDomains[0] }))
    .sort((a, b) => a.domain.localeCompare(b.domain));
}

/**
 * Plan the DNR update for adding `domain` to the existing dynamic `rules`.
 * Returns { ok: true, update } for chrome.declarativeNetRequest.updateDynamicRules,
 * or { ok: false, error } when the domain is already blocked.
 */
export function planAdd(rules, domain) {
  const coveringEntry = listBlockedDomains(rules).find((entry) =>
    isCoveredBy(domain, entry.domain),
  );
  if (coveringEntry) {
    const error =
      coveringEntry.domain === domain
        ? `${domain} ist bereits gesperrt.`
        : `${domain} ist bereits über ${coveringEntry.domain} gesperrt.`;
    return fail(error);
  }
  const nextId = rules.reduce((max, rule) => Math.max(max, rule.id), 0) + 1;
  return { ok: true, update: { addRules: [buildBlockRule(nextId, domain)] } };
}

function fail(error) {
  return { ok: false, error };
}
