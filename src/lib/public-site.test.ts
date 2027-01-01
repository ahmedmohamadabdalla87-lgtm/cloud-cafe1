import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { branchSiteLink, tableSiteLink } from "./public-site";
describe("published customer QR destinations", () => {
  it("always uses the published menu for a branch", () => assert.equal(branchSiteLink("KHART10", "menu"), "https://cloud-cafe1.lovable.app/menu?branch=KHART10"));
  it("keeps the branch on the home destination", () => assert.equal(branchSiteLink("MAIN", "home"), "https://cloud-cafe1.lovable.app/?branch=MAIN"));
  it("preserves table and branch without accepting injected parameters", () => assert.equal(tableSiteLink("A & 2", "KHART10"), "https://cloud-cafe1.lovable.app/menu?table=A%20%26%202&branch=KHART10"));
});
