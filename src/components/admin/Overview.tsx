import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice, ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/site";

export function AdminOverview({ onGo, canOrders = true }: { onGo: (t: string) => void; canOrders?: boolean }) {
  const stats = useQuery({
    queryKey: ["admin", "overview", "status"],
    enabled: canOrders,
    queryFn: async () => {
      const [all, latest] = await Promise.all([
        supabase.from("orders").select("status").limit(5000),
        supabase.from("orders").select("id,order_number,customer_name,total,status,created_at").order("created_at", { ascending: false }).limit(8),
      ]);
      const counts: Partial<Record<OrderStatus, number>> = {};
      for (const o of all.data ?? []) counts[o.status] = (counts[o.status] ?? 0) + 1;
      return { counts, latest: latest.data ?? [] };
    },
    refetchInterval: 30_000,
  });
  const { data } = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: async () => {
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const [orders, pending, products, banks] = await Promise.all([
        supabase.from("orders").select("total,status,payment_status,created_at").gte("created_at", today.toISOString()),
        supabase.from("payment_receipts").select("id", { count: "exact", head: true }).eq("status", "pending_review"),
        supabase.from("products").select("id", { count: "exact", head: true }),
        supabase.from("bank_accounts").select("id", { count: "exact", head: true }).eq("is_active", true),
      ]);
      const o = orders.data ?? [];
      return {
        todayOrders: o.length,
        todayRevenue: o.filter((x) => x.payment_status === "confirmed").reduce((s, x) => s + Number(x.total), 0),
        active: o.filter((x) => ["payment_confirmed", "preparing", "ready"].includes(x.status)).length,
        pending: pending.count ?? 0,
        products: products.count ?? 0,
        banks: banks.count ?? 0,
      };
    },
    refetchInterval: 30_000,
  });
  const cards = [
    { l: "طلبات اليوم", v: data?.todayOrders ?? "—", t: "orders" },
    { l: "إيرادات مؤكدة اليوم", v: data ? formatPrice(data.todayRevenue) : "—", t: "orders" },
    { l: "إيصالات بانتظار المراجعة", v: data?.pending ?? "—", t: "receipts" },
    { l: "طلبات قيد التنفيذ", v: data?.active ?? "—", t: "orders" },
  ];
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <button key={c.l} onClick={() => onGo(c.t)} className="rounded-3xl border border-border bg-card p-6 text-right shadow-soft transition hover:-translate-y-0.5">
            <p className="text-sm text-muted-foreground">{c.l}</p>
            <p className="mt-2 text-3xl font-bold text-deep">{c.v}</p>
          </button>
        ))}
      </div>
      {stats.data && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-border bg-card p-6 shadow-soft">
            <h2 className="mb-4 font-bold text-deep">الطلبات حسب الحالة</h2>
            <ul className="grid grid-cols-2 gap-2 text-sm">
              {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((k) => (
                <li key={k} className="flex justify-between rounded-xl bg-muted/50 px-3 py-2"><span>{ORDER_STATUS_LABELS[k]}</span><b>{stats.data.counts[k] ?? 0}</b></li>
              ))}
            </ul>
          </div>
          <div className="rounded-3xl border border-border bg-card p-6 shadow-soft">
            <h2 className="mb-4 font-bold text-deep">أحدث الطلبات</h2>
            {stats.data.latest.length === 0 ? <p className="text-sm text-muted-foreground">لا توجد طلبات بعد.</p> : (
              <ul className="space-y-2 text-sm">
                {stats.data.latest.map((o) => (
                  <li key={o.id}><button onClick={() => onGo("orders")} className="flex w-full justify-between gap-2 text-right">
                    <span><span dir="ltr" className="font-latin font-semibold">{o.order_number}</span> · {o.customer_name}</span>
                    <span className="text-muted-foreground">{ORDER_STATUS_LABELS[o.status]} · {formatPrice(o.total)}</span>
                  </button></li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
      {data && (data.products === 0 || data.banks === 0) && (
        <div className="rounded-3xl border border-warning/40 bg-warning/10 p-6">
          <h2 className="font-bold text-deep">إعدادات مطلوبة قبل استقبال الطلبات</h2>
          <ul className="mt-3 list-inside list-disc space-y-1 text-sm">
            {data.products === 0 && <li><button className="underline" onClick={() => onGo("products")}>أضف منتجات القائمة وأسعارها</button></li>}
            {data.banks === 0 && <li><button className="underline" onClick={() => onGo("banks")}>أضف الحسابات البنكية لاستقبال المدفوعات</button></li>}
            <li><button className="underline" onClick={() => onGo("settings")}>راجع معلومات الكافيه (ساعات العمل، نص "عن كلاود"، روابط التواصل)</button></li>
          </ul>
        </div>
      )}
    </div>
  );
}
