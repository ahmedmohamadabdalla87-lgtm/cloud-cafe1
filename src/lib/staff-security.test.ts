import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { inviteCodeMatches, staffTargetError } from "./staff-security";

describe("staff security boundaries", () => {
  it("rejects self-granted access through the add/edit path", () => {
    assert.ok(staffTargetError("edit", "manager", "manager", true, false));
    assert.equal(staffTargetError("edit", "manager", "employee", true, false), null);
  });
  it("refuses deletion of accounts without a staff record", () => {
    assert.ok(staffTargetError("delete", "manager", "customer", false, false));
    assert.equal(staffTargetError("delete", "manager", "employee", true, false), null);
  });
  it("refuses deletion of admin accounts and self through staff management", () => {
    assert.ok(staffTargetError("delete", "manager", "owner", true, true));
    assert.ok(staffTargetError("delete", "manager", "manager", true, false));
  });
  it("fails closed without a configured invitation and has no default code", () => {
    assert.equal(inviteCodeMatches(null, "CLOUD10"), false);
    assert.equal(inviteCodeMatches(undefined, "CLOUD10"), false);
    assert.equal(inviteCodeMatches("", ""), false);
  });
  it("requires the protected configured code, not a chosen log value", () => {
    assert.equal(inviteCodeMatches("PRIVATE-CODE", "forged-log-code"), false);
    assert.equal(inviteCodeMatches("PRIVATE-CODE", " private-code "), true);
  });
});