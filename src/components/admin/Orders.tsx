import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { StatusBadge } from "@/components/site/ui";
import {
  formatPrice, ORDER_STATUS_LABELS, ORDER_TYPE_LABELS, PAYMENT_STATUS_LABELS, type OrderStatus,
} from "@/lib/site";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { AdminCard } from "./shared";
import { ReceiptList } from "./Receipts";
import { ConfirmDelete } from "./ConfirmDelete";
import { useServerFn } from "@tanstack/react-start";
import { deleteOrder } from "@/lib/staff.functions";

export function AdminOrders({ canDelete = false }: { canDelete?: boolean }) {
  const qc = useQueryClient();
  const del = useServerFn(deleteOrder);
  async function remove(id: string) {
    try {
      const r = await del({ data: { id } });
      if (!r.ok) return toast.error(r.error);
      toast.success("تم حذف الطلب");
      qc.invalidateQueries({ queryKey: ["admin"] });
    } catch { toast.error("تعذر حذف الطلب"); }
  }
  const [filter, setFilter] = useState<string>("all");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const { data = [], isLoading } = useQuery({
    queryKey: ["admin", "orders"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("*, order_items(product_name,option_name,quantity,unit_price)")
        .order("created_at", { ascending: false })
        .limit(300);
      if (error) throw error;
      return data;
    },
    refetchInterval: 20_000,
  });

  async function setStatus(id: string, status: OrderStatus) {
    const { error } = await supabase.from("orders").update({ status }).eq("id", id);
    if (error) return toast.error("تعذر تحديث الحالة");
    toast.success("تم تحديث حالة الطلب");
    qc.invalidateQueries({ queryKey: ["admin"] });
  }

  const list = data.filter(
    (o) => (filter === "all" || o.status === filter) && (!q || o.order_number.includes(q.toUpperCase()) || o.phone.includes(q) || o.customer_name.includes(q)),
  );

  return (
    <AdminCard
      title={`الطلبات (${list.length})`}
      action={
        <div className="flex flex-wrap gap-2">
          <Input placeholder="بحث برقم الطلب أو الهاتف أو الاسم" value={q} onChange={(e) => setQ(e.target.value)} className="w-64" />
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل الحالات</SelectItem>
              {Object.entries(ORDER_STATUS_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      }
    >
      {isLoading ? (
        <Loader2 className="mx-auto animate-spin text-sky" />
      ) : list.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">لا توجد طلبات.</p>
      ) : (
        <div className="space-y-3">
          {list.map((o) => (
            <div key={o.id} className="rounded-2xl border border-border">
              <button onClick={() => setOpenId(openId === o.id ? null : o.id)} className="grid w-full gap-2 p-4 text-right sm:grid-cols-[140px_1fr_auto] sm:items-center">
                <span dir="ltr" className="text-left font-latin font-semibold text-deep sm:text-right">{o.order_number}</span>
                <span className="min-w-0 text-sm">
                  <span className="font-semibold">{o.customer_name}</span>
                  <span className="mx-2 text-muted-foreground" dir="ltr">{o.phone}</span>
                  <span className="text-muted-foreground">· {ORDER_TYPE_LABELS[o.order_type]} · {new Date(o.created_at).toLocaleString("ar-EG")}</span>
                </span>
                <span className="flex flex-wrap gap-2">
                  <StatusBadge tone="info">{ORDER_STATUS_LABELS[o.status]}</StatusBadge>
                  <StatusBadge tone={o.payment_status === "confirmed" ? "success" : o.payment_status === "rejected" ? "danger" : "warning"}>{PAYMENT_STATUS_LABELS[o.payment_status]}</StatusBadge>
                  <span className="font-bold text-coffee">{formatPrice(o.total)}</span>
                </span>
              </button>
              {openId === o.id && (
                <div className="space-y-4 border-t border-border p-4">
                  <ul className="space-y-1 text-sm">
                    {o.order_items.map((it, i) => (
                      <li key={i} className="flex justify-between"><span>{it.product_name}{it.option_name ? ` (${it.option_name})` : ""} × {it.quantity}</span><span>{formatPrice(Number(it.unit_price) * it.quantity)}</span></li>
                    ))}
                  </ul>

                  {Number(o.discount ?? 0) > 0 && (
                    <div className="space-y-1 rounded-xl bg-emerald-500/10 p-3 text-xs text-emerald-800 dark:text-emerald-300">
                      <div className="flex justify-between">
                        <span>المجموع الفرعي:</span>
                        <span>{formatPrice(Number(o.subtotal ?? o.total))}</span>
                      </div>
                      <div className="flex justify-between font-semibold">
                        <span>الخصم {o.promo_code ? `(${o.promo_code})` : ""}:</span>
                        <span>- {formatPrice(Number(o.discount))}</span>
                      </div>
                      <div className="flex justify-between border-t border-emerald-500/20 pt-1 font-bold">
                        <span>الإجمالي بعد الخصم:</span>
                        <span>{formatPrice(Number(o.total))}</span>
                      </div>
                    </div>
                  )}

                  {o.address && <p className="text-sm"><b>العنوان:</b> {o.address} {o.delivery_notes && `— ${o.delivery_notes}`}</p>}
                  {o.notes && <p className="text-sm"><b>ملاحظات:</b> {o.notes}</p>}
                  {o.rejection_reason && <p className="text-sm text-destructive"><b>سبب رفض الإيصال:</b> {o.rejection_reason}</p>}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold">تحديث الحالة:</span>
                    <Select value={o.status} onValueChange={(v) => setStatus(o.id, v as OrderStatus)}>
                      <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {Object.entries(ORDER_STATUS_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    {canDelete && (o.status === "completed" || o.status === "cancelled") && (
                      <span className="flex items-center text-sm text-destructive">حذف الطلب <ConfirmDelete label="حذف الطلب" onConfirm={() => remove(o.id)} /></span>
                    )}
                  </div>
                  <ReceiptList orderId={o.id} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </AdminCard>
  );
}
