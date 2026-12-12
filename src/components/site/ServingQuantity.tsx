import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { splitServingQuantities } from "@/lib/order-serving";

export function ServingQuantity({ name, quantity, dineInQuantity, onChange }: {
  name: string;
  quantity: number;
  dineInQuantity?: number;
  onChange: (quantity: number) => void;
}) {
  const lines = splitServingQuantities("dine_in", quantity, dineInQuantity);
  const dineIn = lines.find((line) => line.servingType === "dine_in")?.quantity ?? 0;
  const takeaway = quantity - dineIn;

  return (
    <div role="group" aria-label={`طريقة تقديم ${name}`} className="mt-2 space-y-2">
      {quantity === 1 ? (
        <div className="flex gap-1">
          {(["dine_in", "takeaway"] as const).map((value) => (
            <Button key={value} type="button" size="sm" variant={(dineIn === 1) === (value === "dine_in") ? "default" : "outline"}
              aria-pressed={(dineIn === 1) === (value === "dine_in")}
              onClick={() => onChange(value === "dine_in" ? 1 : 0)}>
              {value === "dine_in" ? "محلي" : "سفري"}
            </Button>
          ))}
        </div>
      ) : (
        ([{ label: "محلي", count: dineIn, direction: 1 }, { label: "سفري", count: takeaway, direction: -1 }]).map(({ label, count, direction }) => (
          <div key={label} className="flex items-center justify-between gap-3">
            <span className="font-medium">{label}</span>
            <div className="grid grid-cols-[32px_32px_32px] items-center gap-1">
              <Button type="button" size="icon" variant="outline" className="size-8" disabled={count === 0}
                aria-label={`تقليل ${label} ${name}`} title={`تقليل ${label}`}
                onClick={() => onChange(dineIn - direction)}><Minus className="size-3.5" /></Button>
              <output aria-label={`كمية ${label} ${name}`} className="text-center font-latin font-semibold tabular-nums">{count}</output>
              <Button type="button" size="icon" variant="outline" className="size-8" disabled={count === quantity}
                aria-label={`زيادة ${label} ${name}`} title={`زيادة ${label}`}
                onClick={() => onChange(dineIn + direction)}><Plus className="size-3.5" /></Button>
            </div>
          </div>
        ))
      )}
    </div>
  );
}