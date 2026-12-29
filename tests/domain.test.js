import { test } from "node:test";
import assert from "node:assert/strict";

import {
  ERRORS,
  buildBlockRule,
  isCoveredBy,
  listBlockedDomains,
  normalizeDomainInput,
  planAdd,
} from "../lib/domain.js";

const ACCEPTED = [
  // [input, domain, hadPath, strippedWww]
  ["example.com", "example.com", false, false],
  ["  Example.COM  ", "example.com", false, false],
  ["www.example.com", "example.com", false, true],
  ["WWW.Example.com", "example.com", false, true],
  ["https://www.youtube.com/watch?v=abc", "youtube.com", true, true],
  ["http://news.example.co.uk/", "news.example.co.uk", false, false],
  ["HTTPS://Mail.Example.com/inbox#x", "mail.example.com", true, false],
  ["https://example.com:8443", "example.com", false, false],
  ["example.com/some/path", "example.com", true, false],
  ["example.com.", "example.com", false, false],
  ["www.mail.example.com", "mail.example.com", false, true],
  ["mail.www.example.com", "mail.www.example.com", false, false],
  ["wwwexample.com", "wwwexample.com", false, false],
  ["www2.example.com", "www2.example.com", false, false],
  ["münchen.de", "xn--mnchen-3ya.de", false, false],
  ["a-b.example", "a-b.example", false, false],
  // "www." is kept when dropping it would leave a bare TLD (never widen to "com").
  ["www.com", "www.com", false, false],
  ["https://www.de/", "www.de", false, false],
];

for (const [input, domain, hadPath, strippedWww] of ACCEPTED) {
  test(`accepts ${JSON.stringify(input)} as ${domain}`, () => {
    assert.deepEqual(normalizeDomainInput(input), {
      ok: true,
      domain,
      hadPath,
      strippedWww,
    });
  });
}

const REJECTED = [
  ["", ERRORS.EMPTY],
  ["   ", ERRORS.EMPTY],
  [undefined, ERRORS.EMPTY],
  ["ftp://example.com", ERRORS.SCHEME],
  ["chrome://settings", ERRORS.SCHEME],
  ["file:///etc/passwd", ERRORS.SCHEME],
  ["mailto:user@example.com", ERRORS.CREDENTIALS],
  ["https://user:pw@example.com", ERRORS.CREDENTIALS],
  ["https://example.com@evil.com", ERRORS.CREDENTIALS],
  ["javascript:alert(1)", ERRORS.MALFORMED],
  ["example .com", ERRORS.MALFORMED],
  ["example.com evil.com", ERRORS.MALFORMED],
  ["example.com,evil.com", ERRORS.MALFORMED],
  ["*.example.com", ERRORS.MALFORMED],
  ["-bad.example.com", ERRORS.MALFORMED],
  ["bad-.example.com", ERRORS.MALFORMED],
  ["exa_mple.com", ERRORS.MALFORMED],
  ["example..com", ERRORS.MALFORMED],
  [".example.com", ERRORS.MALFORMED],
  ["//example.com", ERRORS.MALFORMED],
  ["http://", ERRORS.MALFORMED],
  ["https://example.123", ERRORS.MALFORMED],
  [`${"a".repeat(64)}.com`, ERRORS.MALFORMED],
  [`${"a.".repeat(127)}com`, ERRORS.TOO_LONG],
  ["127.0.0.1", ERRORS.IP],
  ["http://192.168.0.1:8080/", ERRORS.IP],
  ["http://[::1]/", ERRORS.IP],
  ["localhost", ERRORS.SINGLE_LABEL],
  ["youtube", ERRORS.SINGLE_LABEL],
  ["com", ERRORS.SINGLE_LABEL],
];

for (const [input, error] of REJECTED) {
  test(`rejects ${JSON.stringify(input)}`, () => {
    assert.deepEqual(normalizeDomainInput(input), { ok: false, error });
  });
}

test("isCoveredBy matches on label boundaries only", () => {
  assert.equal(isCoveredBy("example.com", "example.com"), true);
  assert.equal(isCoveredBy("mail.example.com", "example.com"), true);
  assert.equal(isCoveredBy("notexample.com", "example.com"), false);
  assert.equal(isCoveredBy("example.com.evil.net", "example.com"), false);
  assert.equal(isCoveredBy("example.com", "mail.example.com"), false);
});

test("buildBlockRule makes a top-level HTTP(S) block for one domain", () => {
  assert.deepEqual(buildBlockRule(7, "example.com"), {
    id: 7,
    priority: 1,
    action: { type: "block" },
    condition: {
      urlFilter: "|http",
      requestDomains: ["example.com"],
      resourceTypes: ["main_frame"],
    },
  });
});

test("planAdd on an empty list uses rule id 1", () => {
  assert.deepEqual(planAdd([], "example.com"), {
    ok: true,
    update: { addRules: [buildBlockRule(1, "example.com")] },
  });
});

test("planAdd picks an id above every existing rule id", () => {
  const rules = [buildBlockRule(3, "a.com"), buildBlockRule(9, "b.com")];
  assert.equal(planAdd(rules, "c.com").update.addRules[0].id, 10);
});

test("planAdd rejects an exact duplicate", () => {
  assert.deepEqual(planAdd([buildBlockRule(1, "example.com")], "example.com"), {
    ok: false,
    error: "example.com ist bereits gesperrt.",
  });
});

test("planAdd rejects a subdomain of a blocked domain", () => {
  assert.deepEqual(planAdd([buildBlockRule(1, "example.com")], "mail.example.com"), {
    ok: false,
    error: "mail.example.com ist bereits über example.com gesperrt.",
  });
});

test("planAdd allows a lookalike and a parent domain", () => {
  const rules = [buildBlockRule(1, "mail.example.com")];
  assert.equal(planAdd(rules, "notexample.com").ok, true);
  assert.equal(planAdd(rules, "example.com").ok, true);
});

test("listBlockedDomains sorts and ignores foreign rule shapes", () => {
  const foreign = {
    id: 5,
    priority: 1,
    action: { type: "block" },
    condition: { requestDomains: ["x.com"], resourceTypes: ["script"] },
  };
  const rules = [buildBlockRule(2, "zeta.com"), foreign, buildBlockRule(1, "alpha.com")];
  assert.deepEqual(listBlockedDomains(rules), [
    { id: 1, domain: "alpha.com" },
    { id: 2, domain: "zeta.com" },
  ]);
});

test("listBlockedDomains on an empty list is empty (no restrictions)", () => {
  assert.deepEqual(listBlockedDomains([]), []);
});
