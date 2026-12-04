import assert from "node:assert/strict";
import test from "node:test";
import { createSessionToken, readSessionToken, SESSION_MAX_AGE, signToken } from "../../src/services/session.service";

test("browser session TTL is strictly 1 hour (3600s) and expires automatically on time", () => {
  assert.equal(SESSION_MAX_AGE, 3600);

  const loginTime = 1_796_380_000_000;
  const token = createSessionToken("u-test-123", loginTime, 2);

  // Valid right after login and at 59m59s
  const atStart = readSessionToken(token, loginTime + 1_000);
  assert.equal(atStart?.uid, "u-test-123");
  assert.equal(atStart?.sv, 2);

  const at59m59s = readSessionToken(token, loginTime + 3599 * 1000);
  assert.equal(at59m59s?.uid, "u-test-123");

  // Expired after 1 hour (60m01s) -> null
  const after1Hour = readSessionToken(token, loginTime + 3601 * 1000);
  assert.equal(after1Hour, null);
});

test("legacy 7-day session cookies without iat are also capped at 1 hour from issuance", () => {
  const loginTime = 1_796_380_000_000;
  const legacySevenDaysSec = 60 * 60 * 24 * 7;
  const legacyToken = signToken({ uid: "u-legacy", sv: 1, typ: "session" }, legacySevenDaysSec, loginTime);

  assert.equal(readSessionToken(legacyToken, loginTime + 30 * 60 * 1000)?.uid, "u-legacy");
  assert.equal(readSessionToken(legacyToken, loginTime + 61 * 60 * 1000), null);
});
