import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice } from "@/lib/site";

export function AdminOverview({ onGo }: { onGo: (t: string) => void }) {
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
