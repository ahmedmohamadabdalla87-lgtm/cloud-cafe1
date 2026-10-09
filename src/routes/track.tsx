import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHero, StatusBadge } from "@/components/site/ui";
import { trackOrder } from "@/lib/orders.functions";
import {
  DEFAULT_SETTINGS, formatPrice, ORDER_STATUS_LABELS, ORDER_TYPE_LABELS, PAYMENT_STATUS_LABELS, settingsQuery, type OrderStatus,
} from "@/lib/site";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/track")({
  head: () => ({
    meta: [
      { title: "تتبع الطلب | Cloud Café" },
      { name: "description", content: "تحقق من حالة طلبك في كلاود كافيه برقم الطلب ورقم الهاتف." },
      { property: "og:title", content: "تتبع الطلب | Cloud Café" },
      { property: "og:description", content: "تابع حالة طلبك خطوة بخطوة." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Track,
});

type Result = Extract<Awaited<ReturnType<typeof trackOrder>>, { ok: true }>;
const STEPS: OrderStatus[] = ["awaiting_payment", "awaiting_verification", "payment_confirmed", "preparing", "ready", "completed"];

function Track() {
  const { data: s = DEFAULT_SETTINGS } = useQuery(settingsQuery);
  const track = useServerFn(trackOrder);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Result | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const order_number = String(f.get("order_number")).trim();
    const phone = String(f.get("phone")).trim();
    if (!/^CLD-\d+$/i.test(order_number)) return toast.error("رقم الطلب غير صحيح");
    setBusy(true);
    try {
      const r = await track({ data: { order_number, phone } });
      if (!r.ok) { setRes(null); toast.error("رقم الطلب غير صحيح"); return; }
      setRes(r);
    } catch {
      toast.error("رقم الطلب غير صحيح");
    } finally {
      setBusy(false);
    }
  }

  const o = res?.order;
  const stepIdx = o ? STEPS.indexOf(o.status) : -1;

  return (
    <>
      <PageHero title="تتبع طلبك">أدخل رقم الطلب ورقم الهاتف المستخدم عند الطلب.</PageHero>
      <section className="container-site grid gap-8 py-12 lg:grid-cols-[380px_1fr]">
        <form onSubmit={onSubmit} className="h-fit space-y-5 rounded-3xl border border-border bg-card p-6 shadow-soft">
          <div className="space-y-2"><Label>رقم الطلب</Label><Input name="order_number" dir="ltr" className="h-12 font-latin" placeholder="CLD-...." required /></div>
          <div className="space-y-2"><Label>رقم الهاتف</Label><Input name="phone" dir="ltr" inputMode="tel" className="h-12" required /></div>
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Search />} عرض حالة الطلب
          </Button>
        </form>

        {o ? (
          <div className="space-y-6 rounded-3xl border border-border bg-card p-6 shadow-soft md:p-8 animate-rise">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm text-muted-foreground">طلب رقم</p>
                <p dir="ltr" className="font-latin text-2xl font-semibold text-deep">{o.order_number}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <StatusBadge tone={o.status === "cancelled" ? "danger" : o.status === "completed" ? "success" : "info"}>{ORDER_STATUS_LABELS[o.status]}</StatusBadge>
                <StatusBadge tone={o.payment_status === "confirmed" ? "success" : o.payment_status === "rejected" ? "danger" : "warning"}>الدفع: {PAYMENT_STATUS_LABELS[o.payment_status]}</StatusBadge>
              </div>
            </div>

            {o.status !== "cancelled" && (
              <ol className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {STEPS.map((st, i) => (
                  <li key={st} className="text-center">
                    <div className={cn("mx-auto h-2 rounded-full", i <= stepIdx ? "bg-sky" : "bg-muted")} />
                    <p className={cn("mt-2 text-[11px] leading-tight", i <= stepIdx ? "font-semibold text-deep" : "text-muted-foreground")}>{ORDER_STATUS_LABELS[st]}</p>
                  </li>
                ))}
              </ol>
            )}

            {o.payment_status === "rejected" && (
              <div className="rounded-2xl bg-destructive/10 p-4 text-sm text-destructive">
                تم رفض الإيصال{o.rejection_reason ? `: ${o.rejection_reason}` : ""}. يرجى رفع إيصال صحيح.
                <Link to="/payment" search={{ order: o.order_number }} className="mr-2 font-semibold underline">رفع إيصال جديد</Link>
              </div>
            )}
            {o.payment_status === "unpaid" && o.status !== "cancelled" && (
              <Button asChild variant="coffee"><Link to="/payment" search={{ order: o.order_number }}>ادفع وارفع الإيصال</Link></Button>
            )}

            <div className="grid gap-2 text-sm sm:grid-cols-2">
              <p><span className="text-muted-foreground">الاسم: </span>{o.customer_name}</p>
              <p><span className="text-muted-foreground">نوع الطلب: </span>{ORDER_TYPE_LABELS[o.order_type]}</p>
              <p><span className="text-muted-foreground">التاريخ: </span>{new Date(o.created_at).toLocaleString("ar-EG")}</p>
            </div>

            <ul className="divide-y divide-border rounded-2xl border border-border">
              {res!.items.map((it, i) => (
                <li key={i} className="flex justify-between gap-3 px-4 py-3 text-sm">
                  <span>{it.product_name} × {it.quantity}</span>
                  <span>{formatPrice(Number(it.unit_price) * it.quantity, s.currency)}</span>
                </li>
              ))}
              <li className="flex justify-between px-4 py-2.5 text-sm text-muted-foreground">
                <span>المجموع الفرعي</span>
                <span>{formatPrice(o.subtotal, s.currency)}</span>
              </li>
              {o.discount > 0 && (
                <li className="flex justify-between px-4 py-2.5 text-sm font-semibold text-emerald-600">
                  <span>الخصم {o.promo_code ? `(${o.promo_code})` : ""}</span>
                  <span>- {formatPrice(o.discount, s.currency)}</span>
                </li>
              )}
              <li className="flex justify-between border-t border-border px-4 py-3 font-bold text-deep">
                <span>الإجمالي</span>
                <span>{formatPrice(o.total, s.currency)}</span>
              </li>
            </ul>
          </div>
        ) : (
          <div className="grid place-items-center rounded-3xl border border-dashed border-border bg-card/50 p-10 text-center text-muted-foreground">
            ستظهر تفاصيل طلبك هنا.
          </div>
        )}
      </section>
    </>
  );
}
