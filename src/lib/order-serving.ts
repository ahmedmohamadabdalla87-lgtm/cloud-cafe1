export type ServingType = "dine_in" | "takeaway";
export function resolveServingType(orderType: ServingType, itemType?: ServingType | null): ServingType {
  return orderType === "takeaway" ? "takeaway" : itemType ?? "dine_in";
}
export function servingLabel(itemType: string | null | undefined, orderType: string): string {
  return (itemType ?? orderType) === "takeaway" ? "سفري" : "محلي";
}
