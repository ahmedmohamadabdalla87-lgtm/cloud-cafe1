import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ChefHat, Loader2, Printer } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ORDER_TYPE_LABELS, type OrderStatus } from "@/lib/site";
import { printOrder, type PrintOrder } from "@/lib/print";
import { AdminCard } from "./shared";
import { servingLabel } from "@/lib/order-serving";

export function AdminKitchen() {
  const qc = useQueryClient();
  const [branchFilter, setBranchFilter] = useState<string>("all");

  const { data: branches = [] } = useQuery({
    queryKey: ["admin", "branches-mini"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("branches")
        .select("id, name, is_main")
        .order("is_main", { ascending: false })
        .order("created_at");
      if (error) return [];
      return data ?? [];
    },
  });

  const branchName = (id?: string | null) =>
    id ? branches.find((b) => b.id === id)?.name ?? "فرع غير معروف" : "غير محدد";

  const { data = [], isLoading } = useQuery({
    queryKey: ["admin", "kitchen"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("id,order_number,customer_name,phone,order_type,table_number,notes,status,created_at,total,branch_id,order_items(product_name,option_name,quantity,unit_price,serving_type)")
        .eq("payment_status", "confirmed")
        .in("status", ["payment_confirmed", "preparing"])
        .order("created_at");
      if (error) throw error;
      return data;
    },
    refetchInterval: 15_000,
  });

  const visibleOrders = data.filter(
    (o) => branchFilter === "all" || o.branch_id === branchFilter,
  );

  const prods = useQuery({
    queryKey: ["admin", "kitchen-products"],
    queryFn: async () => (await supabase.from("products").select("id,name,is_available").eq("is_active", true).order("name")).data ?? [],
  });

  useEffect(() => {
    const ch = supabase.channel("kitchen-orders")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => qc.invalidateQueries({ queryKey: ["admin", "kitchen"] }))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [qc]);

  async function setStatus(id: string, status: OrderStatus) {
    const { error } = await supabase.from("orders").update({ status }).eq("id", id);
    if (error) return toast.error("تعذر تحديث الحالة");
    toast.success(status === "ready" ? "الطلب جاهز للاستلام" : "بدأ التحضير");
    qc.invalidateQueries({ queryKey: ["admin"] });
  }
  async function toggle(id: string, v: boolean) {
    const { error } = await supabase.from("products").update({ is_available: v }).eq("id", id);
    if (error) return toast.error("تعذر التحديث");
    qc.invalidateQueries({ queryKey: ["admin", "kitchen-products"] });
    qc.invalidateQueries({ queryKey: ["products"] });
  }

  return (
    <div className="space-y-6">
      {branches.length > 1 && (
        <div className="flex justify-end">
          <Select value={branchFilter} onValueChange={setBranchFilter}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="كل الفروع" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل الفروع</SelectItem>
              {branches.map((b) => (
                <SelectItem key={b.id} value={b.id}>
                  {b.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {isLoading ? <Loader2 className="mx-auto animate-spin text-sky" /> : visibleOrders.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-10 text-center text-muted-foreground">
          <ChefHat className="mx-auto mb-3 h-10 w-10" /> لا توجد طلبات مدفوعة بانتظار التحضير.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleOrders.map((o) => (
            <div key={o.id} className={`space-y-4 rounded-3xl border-2 bg-card p-5 shadow-soft ${o.status === "preparing" ? "border-coffee" : "border-sky"}`}>
              <div className="flex items-start justify-between gap-2">
                <span dir="ltr" className="font-latin text-3xl font-bold text-deep">{o.order_number}</span>
                <span className="rounded-full bg-deep px-3 py-1 text-sm font-semibold text-deep-foreground">
                  {ORDER_TYPE_LABELS[o.order_type]}{o.table_number ? ` · طاولة ${o.table_number}` : ""}
                </span>
              </div>
              <p className="text-xs font-semibold text-muted-foreground">
                الفرع: {branchName(o.branch_id)}
              </p>
              <ul className="space-y-2 text-lg">
                {o.order_items.map((it, i) => (
                  <li key={i}><b className="text-coffee">{it.quantity}×</b> {it.product_name}{it.option_name && <b> ({it.option_name})</b>} <span className="text-sm font-bold text-coffee">· {servingLabel(it.serving_type, o.order_type)}</span></li>
                ))}
              </ul>
              {o.notes && <p className="rounded-2xl bg-secondary p-3 text-sm"><b>ملاحظات:</b> {o.notes}</p>}
              <div className="flex gap-2">
                {o.status === "payment_confirmed" ? (
                  <Button size="lg" className="h-14 flex-1 text-lg" onClick={() => setStatus(o.id, "preparing")}>بدء التحضير</Button>
                ) : (
                  <Button size="lg" className="h-14 flex-1 bg-coffee text-lg hover:bg-coffee/90" onClick={() => setStatus(o.id, "ready")}>جاهز للاستلام</Button>
                )}
                <Button size="lg" variant="outline" className="h-14" aria-label="طباعة تذكرة المطبخ" onClick={() => printOrder(o as unknown as PrintOrder, "kitchen")}><Printer /></Button>
              </div>
            </div>
          ))}
        </div>
      )}
      <AdminCard title="توفر الأصناف">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {(prods.data ?? []).map((p) => (
            <label key={p.id} className="flex items-center justify-between rounded-2xl border border-border p-3 text-sm">
              <span>{p.name}</span>
              <span className="flex items-center gap-2 text-xs text-muted-foreground">{p.is_available ? "متوفر" : "غير متوفر"}
                <Switch checked={p.is_available} onCheckedChange={(v) => toggle(p.id, v)} />
              </span>
            </label>
          ))}
        </div>
      </AdminCard>
    </div>
  );
}
