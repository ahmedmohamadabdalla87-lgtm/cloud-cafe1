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
  it("splits five juices into three dine-in and two takeaway lines", () => {
   assert.deepEqual(splitServingQuantities("dine_in", 5, 3), [
    { quantity: 3, servingType: "dine_in" },
    { quantity: 2, servingType: "takeaway" },
   ]);
  });
  it("preserves the total quantity and omits zero-quantity lines", () => {
   for (let dineIn = 0; dineIn <= 5; dineIn++) {
    const lines = splitServingQuantities("dine_in", 5, dineIn);
    assert.equal(lines.reduce((sum, line) => sum + line.quantity, 0), 5);
    assert.ok(lines.every((line) => line.quantity > 0));
   }
  });
  it("keeps all five juices takeaway in a takeaway order despite a split", () => {
   assert.deepEqual(splitServingQuantities("takeaway", 5, 3), [{ quantity: 5, servingType: "takeaway" }]);
  });
  it("defaults the full quantity to dine-in and clamps outdated counts", () => {
   assert.deepEqual(splitServingQuantities("dine_in", 5), [{ quantity: 5, servingType: "dine_in" }]);
   assert.deepEqual(splitServingQuantities("dine_in", 2, 3), [{ quantity: 2, servingType: "dine_in" }]);
   assert.deepEqual(splitServingQuantities("dine_in", 5, -1), [{ quantity: 5, servingType: "takeaway" }]);
  });
});
