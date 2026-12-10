export type ServingType = "dine_in" | "takeaway";
export function resolveServingType(orderType: ServingType, itemType?: ServingType | null): ServingType {
  return orderType === "takeaway" ? "takeaway" : itemType ?? "dine_in";
}
export function servingLabel(itemType: string | null | undefined, orderType: string): string {
  return (itemType ?? orderType) === "takeaway" ? "سفري" : "محلي";
}

export function splitServingQuantities(
  orderType: ServingType,
  quantity: number,
  dineInQuantity?: number,
): { quantity: number; servingType: ServingType }[] {
  if (orderType === "takeaway") return [{ quantity, servingType: "takeaway" }];

  const dineIn = Math.min(quantity, Math.max(0, Math.trunc(dineInQuantity ?? quantity)));
  const takeaway = quantity - dineIn;
  return [
    ...(dineIn > 0 ? [{ quantity: dineIn, servingType: "dine_in" as const }] : []),
    ...(takeaway > 0 ? [{ quantity: takeaway, servingType: "takeaway" as const }] : []),
  ];
}
