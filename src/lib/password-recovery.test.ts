import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { validateRecoveryPassword } from "./password-recovery";

describe("recovery password validation", () => {
  it("rejects passwords shorter than eight characters", () => {
    assert.ok(validateRecoveryPassword("1234567", "1234567"));
    assert.equal(validateRecoveryPassword("12345678", "12345678"), null);
  });
  it("requires the confirmation to match", () => {
    assert.ok(validateRecoveryPassword("abcdefgh", "abcdEFGH"));
    assert.equal(validateRecoveryPassword("abcdefgh", "abcdefgh"), null);
  });
});