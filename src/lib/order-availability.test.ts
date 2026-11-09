import { describe, expect, it } from "bun:test";
import { canAcceptOrders } from "./order-availability";

describe("manual order availability", () => {
  it("blocks new orders when staff manually turn ordering off", () => {
    expect(canAcceptOrders(false)).toBe(false);
  });
  it("accepts new orders when staff manually turn ordering on", () => {
    expect(canAcceptOrders(true)).toBe(true);
  });
  it("does not allow orders without a readable live setting", () => {
    expect(canAcceptOrders(null)).toBe(false);
    expect(canAcceptOrders(undefined)).toBe(false);
  });
});