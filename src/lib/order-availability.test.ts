import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { canAcceptOrders } from "./order-availability";

describe("manual order availability", () => {
  it("blocks new orders when staff manually turn ordering off", () => {
    assert.equal(canAcceptOrders(false), false);
  });
  it("accepts new orders when staff manually turn ordering on", () => {
    assert.equal(canAcceptOrders(true), true);
  });
  it("does not allow orders without a readable live setting", () => {
    assert.equal(canAcceptOrders(null), false);
    assert.equal(canAcceptOrders(undefined), false);
  });
});