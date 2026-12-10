import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { resolveServingType, splitServingQuantities } from "./order-serving";
describe("mixed orders", () => {
 it("retains separate dine-in and takeaway lines in one dine-in order", () => {
  assert.deepEqual([resolveServingType("dine_in", "dine_in"), resolveServingType("dine_in", "takeaway")], ["dine_in", "takeaway"]);
 });
 it("forces all takeaway order items to takeaway", () => {
  assert.equal(resolveServingType("takeaway", "dine_in"), "takeaway");
 });
 it("defaults an unspecified dine-in line to dine-in", () => {
  assert.equal(resolveServingType("dine_in"), "dine_in");
 });
});
