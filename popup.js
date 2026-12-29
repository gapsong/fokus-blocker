// Popup UI. The dynamic DNR rules are the only storage: the list shown here is
// always read back from chrome.declarativeNetRequest.getDynamicRules().

import { isCoveredBy, listBlockedDomains, normalizeDomainInput, planAdd } from "./lib/domain.js";

const dnr = chrome.declarativeNetRequest;

const form = document.getElementById("add-form");
const input = document.getElementById("domain");
const status = document.getElementById("status");
const list = document.getElementById("domains");
const empty = document.getElementById("empty");

function showStatus(message, isError) {
  status.textContent = message;
  status.classList.toggle("error", isError);
  input.setAttribute("aria-invalid", isError ? "true" : "false");
}

async function render() {
  const entries = listBlockedDomains(await dnr.getDynamicRules());
  list.replaceChildren(
    ...entries.map(({ id, domain }) => {
      const item = document.createElement("li");
      const name = document.createElement("span");
      name.className = "name";
      name.textContent = domain;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Entfernen";
      remove.setAttribute("aria-label", `${domain} entfernen`);
      remove.addEventListener("click", () => removeDomain(id, domain));
      item.append(name, remove);
      return item;
    }),
  );
  empty.hidden = entries.length > 0;
  return entries;
}

async function addDomain(rawInput) {
  const parsed = normalizeDomainInput(rawInput);
  if (!parsed.ok) {
    showStatus(parsed.error, true);
    return;
  }
  const plan = planAdd(await dnr.getDynamicRules(), parsed.domain);
  if (!plan.ok) {
    showStatus(plan.error, true);
    return;
  }
  await dnr.updateDynamicRules(plan.update);

  const notes = [`${parsed.domain} und alle Subdomains sind jetzt gesperrt.`];
  if (parsed.strippedWww) notes.push("„www.“ wurde weggelassen.");
  if (parsed.hadPath) notes.push("Der Pfad wurde ignoriert; gesperrt ist die ganze Domain.");
  showStatus(notes.join(" "), false);
  input.value = "";
  await render();
}

async function removeDomain(id, domain) {
  await dnr.updateDynamicRules({ removeRuleIds: [id] });
  const remaining = await render();
  const covering = remaining.find((entry) => isCoveredBy(domain, entry.domain));
  showStatus(
    covering
      ? `${domain} ist weiterhin über ${covering.domain} gesperrt.`
      : `Sperre für ${domain} entfernt. Eigene Subdomain-Sperren bleiben bestehen.`,
    false,
  );
  input.focus();
}

function reportFailure(error) {
  showStatus(`Fehler: ${error?.message ?? error}`, true);
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  addDomain(input.value).catch(reportFailure);
});

render().catch(reportFailure);
input.focus();
