import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { Loader2, MessageCircle, Volume2, Printer } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { StatusBadge } from "@/components/site/ui";
import {
  formatPrice,
  ORDER_STATUS_LABELS,
  ORDER_TYPE_LABELS,
  PAYMENT_STATUS_LABELS,
  whatsappLink,
  type OrderStatus,
} from "@/lib/site";
import { printOrder, type PrintOrder } from "@/lib/print";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AdminCard } from "./shared";
import { ReceiptList } from "./Receipts";
import { ConfirmDelete } from "./ConfirmDelete";
import { useServerFn } from "@tanstack/react-start";
import { deleteOrder } from "@/lib/staff.functions";
import { servingLabel } from "@/lib/order-serving";

function playOrderAlertSound() {
  try {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.15);

    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.45);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {}
}

function buildWhatsAppMessage(order: { order_number: string; customer_name: string; status: OrderStatus }) {
  const statusLabel = ORDER_STATUS_LABELS[order.status] ?? order.status;
  return `مرحباً ${order.customer_name}،\nبخصوص طلبك رقم #${order.order_number} في كلاود كافيه:\nحالة الطلب حالياً: *${statusLabel}*.\nشكراً لاختيارك كلاود كافيه! ☕`;
}

export function AdminOrders({ canDelete = false }: { canDelete?: boolean }) {
  const qc = useQueryClient();
  const del = useServerFn(deleteOrder);

  async function remove(id: string) {
    try {
      const r = await del({ data: { id } });
      if (!r.ok) return toast.error(r.error);
      toast.success("تم حذف الطلب");
      qc.invalidateQueries({ queryKey: ["admin"] });
    } catch {
      toast.error("تعذر حذف الطلب");
    }
  }

  const [filter, setFilter] = useState<string>("all");
  const [branchFilter, setBranchFilter] = useState<string>("all");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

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

  const branchName = (id?: string | null) => {
    if (!id) return "طلب قديم (بلا فرع)";
    return branches.find((b) => b.id === id)?.name ?? "فرع غير معروف";
  };

  const { data = [], isLoading } = useQuery({
    queryKey: ["admin", "orders"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("*, order_items(product_name,option_name,quantity,unit_price,serving_type)")
        .order("created_at", { ascending: false })
        .limit(300);
      if (error) throw error;
      return data;
    },
    refetchInterval: 20_000,
  });

  useEffect(() => {
    const channel = supabase
      .channel("admin-new-orders-alert")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "orders" },
        (payload) => {
          playOrderAlertSound();
          const newOrder = payload.new as { order_number?: string; customer_name?: string };
          toast.success(
            `🔔 طلب جديد وصل: #${newOrder.order_number ?? ""} (${newOrder.customer_name ?? ""})`,
            { duration: 8000 }
          );
          qc.invalidateQueries({ queryKey: ["admin", "orders"] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [qc]);

  async function toggleOrderDetails(order: { id: string; order_number: string }) {
    if (openId === order.id) {
      setOpenId(null);
      return;
    }

    setOpenId(order.id);

    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      const user = authData?.user;

      if (authError || !user) return;

      const { error } = await supabase.from("activity_log").insert({
        actor_id: user.id,
        actor_email: user.email ?? null,
        action: "فتح تفاصيل الطلب",
        entity: "order",
        entity_id: order.id,
        details: {
          order: order.order_number,
        },
      });

      if (error) {
        console.error("تعذر تسجيل مشاهدة الطلب:", error.message);
      }
    } catch (error) {
      console.error("تعذر تسجيل مشاهدة الطلب:", error);
    }
  }

  async function setStatus(id: string, status: OrderStatus) {
    const { error } = await supabase.from("orders").update({ status }).eq("id", id);
    if (error) return toast.error("تعذر تحديث الحالة");
    toast.success("تم تحديث حالة الطلب");
    qc.invalidateQueries({ queryKey: ["admin"] });
  }

  const list = data.filter(
    (o) =>
      (filter === "all" || o.status === filter) &&
      (branchFilter === "all" ||
        (branchFilter === "none" ? !o.branch_id : o.branch_id === branchFilter)) &&
      (!q ||
        o.order_number.includes(q.toUpperCase()) ||
        o.phone.includes(q) ||
        o.customer_name.includes(q)),
  );

  return (
    <AdminCard
      title={`الطلبات (${list.length})`}
      action={
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={playOrderAlertSound}
            title="تجربة صوت التنبيه"
            className="gap-1.5 text-xs"
          >
            <Volume2 className="h-3.5 w-3.5" />
            تجربة الصوت
          </Button>
          <Input
            placeholder="بحث برقم الطلب أو الهاتف أو الاسم"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="w-64"
          />
          {branches.length > 1 && (
            <Select value={branchFilter} onValueChange={setBranchFilter}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="كل الفروع" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">كل الفروع</SelectItem>
                {branches.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.name}
                  </SelectItem>
                ))}
                <SelectItem value="none">طلبات قديمة (بلا فرع)</SelectItem>
              </SelectContent>
            </Select>
          )}
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل الحالات</SelectItem>
              {Object.entries(ORDER_STATUS_LABELS).map(([k, v]) => (
                <SelectItem key={k} value={k}>
                  {v}
                </SelectItem>
              ))}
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
              <button
                onClick={() => void toggleOrderDetails({ id: o.id, order_number: o.order_number })}
                className="grid w-full gap-2 p-4 text-right sm:grid-cols-[140px_1fr_auto] sm:items-center"
              >
                <span dir="ltr" className="text-left font-latin font-semibold text-deep sm:text-right">
                  {o.order_number}
                </span>
                <span className="min-w-0 text-sm">
                  <span className="font-semibold">{o.customer_name}</span>
                  <span className="mx-2 text-muted-foreground" dir="ltr">
                    {o.phone}
                  </span>
                  <span className="text-muted-foreground">
                    · {ORDER_TYPE_LABELS[o.order_type]} {o.table_number ? `(طاولة ${o.table_number})` : ""} · {new Date(o.created_at).toLocaleString("ar-EG")}
                  </span>
                </span>
                <span className="flex flex-wrap items-center gap-2">
                  <StatusBadge tone="info">{ORDER_STATUS_LABELS[o.status]}</StatusBadge>
                  <StatusBadge
                    tone={
                      o.payment_status === "confirmed"
                        ? "success"
                        : o.payment_status === "rejected"
                        ? "danger"
                        : "warning"
                    }
                  >
                    {PAYMENT_STATUS_LABELS[o.payment_status]}
                  </StatusBadge>
                  <StatusBadge tone="info">{branchName(o.branch_id)}</StatusBadge>
                  <span className="font-bold text-coffee">{formatPrice(o.total)}</span>
                </span>
              </button>

              {openId === o.id && (
                <div className="space-y-4 border-t border-border p-4">
                  <ul className="space-y-1 text-sm">
                    {o.order_items.map((it, i) => (
                      <li key={i} className="flex justify-between">
                        <span>
                          {it.product_name}
                          {it.option_name ? ` (${it.option_name})` : ""} × {it.quantity}
                          <b className="text-coffee"> · {servingLabel(it.serving_type, o.order_type)}</b>
                        </span>
                        <span>{formatPrice(Number(it.unit_price) * it.quantity)}</span>
                      </li>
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

                  {o.address && (
                    <p className="text-sm">
                      <b>العنوان:</b> {o.address} {o.delivery_notes && `— ${o.delivery_notes}`}
                    </p>
                  )}
                  {o.table_number && (
                    <p className="text-sm">
                      <b>رقم الطاولة:</b> {o.table_number}
                    </p>
                  )}
                  {o.notes && (
                    <p className="text-sm">
                      <b>ملاحظات:</b> {o.notes}
                    </p>
                  )}
                  {o.rejection_reason && (
                    <p className="text-sm text-destructive">
                      <b>سبب رفض الإيصال:</b> {o.rejection_reason}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">تحديث الحالة:</span>
                      <Select value={o.status} onValueChange={(v) => setStatus(o.id, v as OrderStatus)}>
                        <SelectTrigger className="w-48">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(ORDER_STATUS_LABELS).map(([k, v]) => (
                            <SelectItem key={k} value={k}>
                              {v}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => printOrder(o as unknown as PrintOrder, "customer")}
                      className="gap-1.5"
                    >
                      <Printer className="h-4 w-4" />
                      طباعة الفاتورة
                    </Button>

                    {o.phone && (
                      <a
                        href={whatsappLink(o.phone, buildWhatsAppMessage(o))}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
                      >
                        <MessageCircle className="h-4 w-4" />
                        إشعار عبر واتساب
                      </a>
                    )}

                    {canDelete && (o.status === "completed" || o.status === "cancelled") && (
                      <span className="flex items-center text-sm text-destructive">
                        حذف الطلب <ConfirmDelete label="حذف الطلب" onConfirm={() => remove(o.id)} />
                      </span>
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
