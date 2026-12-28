import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AdminCard } from "./shared";
import { BranchPicker } from "./BranchPicker";

function detailText(d: unknown) {
  if (!d || typeof d !== "object") return "";
  const o = d as { name?: unknown; order?: unknown; bank?: unknown; email?: unknown; from?: unknown; to?: unknown; amount?: unknown; reason?: unknown };
  const parts: string[] = [];
  if (o.name) parts.push(String(o.name));
  if (o.order) parts.push(String(o.order));
  if (o.bank) parts.push(String(o.bank));
  if (o.email) parts.push(String(o.email));
  if (o.from !== undefined && o.to !== undefined) parts.push(`${o.from} ← ${o.to}`);
  if (o.amount) parts.push(`المبلغ: ${o.amount}`);
  if (o.reason) parts.push(`السبب: ${o.reason}`);
  return parts.join(" · ");
}

export function AdminLogs() {
  const [branchId, setBranchId] = useState("");
  const { data = [], isLoading } = useQuery({
    queryKey: ["admin", "logs", branchId],
    enabled: Boolean(branchId),
    queryFn: async () => {
      const { data, error } = await (supabase.from("activity_log") as any)
        .select("*")
        .eq("branch_id", branchId)
        .order("created_at", { ascending: false })
        .limit(300);
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });
  return (
    <AdminCard title="آخر العمليات">
      <BranchPicker value={branchId} onChange={setBranchId} />
      {isLoading ? (
        <Loader2 className="mx-auto animate-spin" />
      ) : data.length === 0 ? (
        <p className="py-6 text-center text-muted-foreground">لا توجد عمليات مسجلة لهذا الفرع بعد.</p>
      ) : (
        <ul className="divide-y divide-border">
          {data.map((l) => (
            <li key={l.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
              <span><b className="text-deep">{l.action}</b> <span className="text-muted-foreground">{detailText(l.details)}</span></span>
              <span className="text-xs text-muted-foreground"><span dir="ltr">{l.actor_email}</span> · {new Date(l.created_at).toLocaleString("ar-EG")}</span>
            </li>
          ))}
        </ul>
      )}
    </AdminCard>
  );
}
