export const ORDERS_PAUSED_MESSAGE = "استقبال الطلبات متوقف حالياً، يرجى المحاولة لاحقاً";

// Missing or unreadable live settings must never permit a new order.
export function canAcceptOrders(enabled: boolean | null | undefined): boolean {
  return enabled === true;
}