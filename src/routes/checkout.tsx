import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, WifiOff } from "lucide-react";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState, PageHero } from "@/components/site/ui";
import { useCart } from "@/lib/cart";
import { createOrder } from "@/lib/orders.functions";
import { DEFAULT_SETTINGS, formatPrice, ORDER_TYPE_LABELS, ORDER_TYPES_ALLOWED, settingsQuery, type OrderType } from "@/lib/site";
import { cn } from "@/lib/utils";
import { useOnline } from "@/hooks/use-online";
import { canAcceptOrders, ORDERS_PAUSED_MESSAGE } from "@/lib/order-availability";
import { resolveServingType, type ServingType } from "@/lib/order-serving";

export const Route = createFileRoute("/checkout")({
  validateSearch: (search: Record<string, unknown>) => ({
    table: typeof search["table"] === "string" ? search["table"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "إتمام الطلب | Cloud Café" },
      { name: "description", content: "أكمل بيانات طلبك من كلاود كافيه." },
      { property: "og:title", content: "إتمام الطلب | Cloud Café" },
      { property: "og:description", content: "أكمل بيانات طلبك من كلاود كافيه." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Checkout,
});

function Checkout() {
  const isOnline = useOnline();
  const { table: urlTable } = Route.useSearch();
  const { items, subtotal, discount, total, promo, clear } = useCart();
  const { data: s = DEFAULT_SETTINGS } = useQuery(settingsQuery);
  const ordersEnabled = canAcceptOrders(s.orders_enabled);
  const create = useServerFn(createOrder);
  const navigate = useNavigate();

  const [type, setType] = useState<OrderType>("dine_in");
  const [serving, setServing] = useState<Record<string, ServingType>>({});
  const [tableNumber, setTableNumber] = useState(urlTable || "");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});

  const [tableLocked, setTableLocked] = useState(false);
  useEffect(() => {
    const t = urlTable || sessionStorage.getItem("cc_table");
    if (t) {
      setTableNumber(t);
      setType("dine_in");
      setTableLocked(true);
    }
  }, [urlTable]);

  if (items.length === 0)
    return (
      <>
        <PageHero title="إتمام الطلب" />
        <section className="container-site py-12">
          <EmptyState title="السلة فارغة">
            <Button asChild className="mt-4"><Link to="/menu">استكشف القائمة</Link></Button>
          </EmptyState>
        </section>
      </>
    );

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!ordersEnabled) {
      toast.error(ORDERS_PAUSED_MESSAGE);
      return;
    }
    if (!isOnline) {
      toast.error("لا يمكن إرسال الطلب بدون اتصال بالإنترنت");
      return;
    }

    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim();
    const errs: { name?: string; phone?: string } = {};

    if (v("name").length < 2) errs.name = "يرجى إدخال الاسم الكامل";
    if (!/^[+\d][\d\s-]{6,19}$/.test(v("phone"))) errs.phone = "رقم الهاتف غير صحيح";

    setErrors(errs);
    if (Object.keys(errs).length) return;

    if (promo?.code) {
      try {
        const usedPromos: string[] = JSON.parse(localStorage.getItem("cloud-used-promos") || "[]");
        if (usedPromos.includes(promo.code)) {
          toast.error("لقد تم استخدام كود الخصم هذا مسبقاً على هذا الجهاز");
          return;
        }
      } catch {}
    }

    setBusy(true);
    try {
      const res = await create({
        data: {
          customer_name: v("name"),
          phone: v("phone"),
          order_type: type as "dine_in" | "takeaway",
          table_number: type === "dine_in" && tableNumber.trim() ? tableNumber.trim() : null,
          notes: v("notes"),
          promo_code: promo?.code ?? null,
          items: items.map((i) => ({ productId: i.productId, optionId: i.optionId ?? null, quantity: i.quantity, servingType: resolveServingType(type as ServingType, serving[i.key]) })),
        },
      });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      if (promo?.code) {
        try {
          const used: string[] = JSON.parse(localStorage.getItem("cloud-used-promos") || "[]");
          if (!used.includes(promo.code)) {
            used.push(promo.code);
            localStorage.setItem("cloud-used-promos", JSON.stringify(used));
          }
        } catch {}
      }

      try { localStorage.setItem(`cld-token-${res.order_number}`, res.token); } catch {}
      // حفظ بيانات الطلب الأخير محلياً لصفحة الدفع
      try {
        sessionStorage.setItem(
          "cloud-last-order",
          JSON.stringify({
            n: res.order_number,
            p: v("phone"),
            name: v("name"),
            t: res.total,
          })
        );
      } catch {}

      clear();
      toast.success("تم إرسال الطلب بنجاح");
      navigate({
        to: "/payment",
        search: { order: res.order_number },
      });
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "تعذر إرسال الطلب");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHero title="إتمام الطلب" eyebrow="الخطوة الأخيرة لتأكيد طلبك" />
      <section className="container-site py-8">
        {!ordersEnabled && (
          <p role="status" className="mb-6 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm font-semibold text-foreground">
            {ORDERS_PAUSED_MESSAGE}
          </p>
        )}
        {!isOnline && (
          <div className="mb-6 flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-amber-800 dark:text-amber-200">
            <WifiOff className="h-5 w-5 shrink-0" />
            <p className="text-sm font-medium">أنت حالياً بدون اتصال بالإنترنت. يرجى الاتصال بالشبكة لتتمكن من إرسال الطلب.</p>
          </div>
        )}
        <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
          <form onSubmit={onSubmit} className="space-y-6">
            <div className="card-site p-6 space-y-4">
              <h2 className="font-display text-xl">بيانات الاستلام</h2>

              <div>
                <Label>نوع الطلب</Label>
                <div className="mt-2 grid grid-cols-2 gap-3">
                  {ORDER_TYPES_ALLOWED.map((t) => (
                    <Button
                      key={t}
                      type="button"
                      variant="outline"
                      onClick={() => setType(t)}
                      className={cn(
                        "rounded-xl border p-3 text-sm font-medium transition",
                        type === t ? "border-primary bg-primary/10 text-primary font-bold" : "border-border hover:bg-muted"
                      )}
                    >
                      {ORDER_TYPE_LABELS[t]}
                    </Button>
                  ))}
                </div>
              </div>

              {type === "dine_in" && (
                <div>
                  <Label htmlFor="tableNumber">
                    رقم الطاولة <span className="text-xs text-muted-foreground font-normal">(اختياري)</span>
                  </Label>
                  <Input
                    id="tableNumber"
                    name="tableNumber"
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                    readOnly={tableLocked}
                    placeholder="مثال: 5"
                    className={tableLocked ? "mt-1 bg-muted font-bold" : "mt-1"}
                  />
                  {tableLocked && <p className="mt-1 text-xs text-sky">✓ تم تحديد طاولتك تلقائياً من رمز QR</p>}
                </div>
              )}

              <div>
                <Label htmlFor="name">الاسم الكامل *</Label>
                <Input id="name" name="name" required placeholder="أدخل اسمك" className="mt-1" />
                {errors.name && <p className="mt-1 text-xs text-destructive">{errors.name}</p>}
              </div>

              <div>
                <Label htmlFor="phone">رقم الهاتف *</Label>
                <Input id="phone" name="phone" type="tel" required placeholder="09xxxxxxxx" dir="ltr" className="mt-1 text-right" />
                {errors.phone && <p className="mt-1 text-xs text-destructive">{errors.phone}</p>}
              </div>

              <div>
                <Label htmlFor="notes">ملاحظات إضافية (اختياري)</Label>
                <Textarea id="notes" name="notes" placeholder="أي تفضيلات خاصة بالطلب..." className="mt-1" />
              </div>
            </div>

            <Button type="submit" size="lg" className="w-full text-base" disabled={busy || !isOnline || !ordersEnabled}>
              {!ordersEnabled ? "استقبال الطلبات متوقف حالياً" : !isOnline ? (
                <>
                  <WifiOff className="ml-2 h-4 w-4" />
                  يلزم الاتصال بالإنترنت لتأكيد الطلب
                </>
              ) : busy ? (
                <>
                  <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                  جارٍ تأكيد الطلب...
                </>
              ) : (
                `تأكيد الطلب (${formatPrice(total, s.currency)})`
              )}
            </Button>
          </form>

          <aside className="card-site h-fit p-6 space-y-4">
            <h3 className="font-display text-lg">ملخص الطلب ({items.reduce((n, i) => n + i.quantity, 0)})</h3>
            <div className="divide-y divide-border text-sm max-h-[300px] overflow-y-auto">
              {items.map((i) => (
                <div key={i.key} className="py-2.5 flex justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">{i.name}</p>
                    {i.optionName && <p className="text-xs text-muted-foreground">{i.optionName}</p>}
                    <p className="text-xs text-muted-foreground">الكمية: {i.quantity}</p>
                    {type === "dine_in" ? (
                      <div role="group" aria-label={`طريقة تقديم ${i.name}`} className="mt-2 flex gap-1">
                        {(["dine_in", "takeaway"] as const).map((value) => (
                          <Button key={value} type="button" size="sm" variant={(serving[i.key] ?? "dine_in") === value ? "default" : "outline"}
                            aria-pressed={(serving[i.key] ?? "dine_in") === value}
                            onClick={() => setServing((prev) => ({ ...prev, [i.key]: value }))}>
                            {value === "dine_in" ? "محلي" : "سفري"}
                          </Button>
                        ))}
                      </div>
                    ) : <p className="mt-1 font-semibold text-coffee">سفري</p>}
                  </div>
                  <p className="font-semibold">{formatPrice(i.price * i.quantity, s.currency)}</p>
                </div>
              ))}
            </div>

            <div className="border-t border-border pt-3 space-y-2 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>المجموع الفرعي</span>
                <span>{formatPrice(subtotal, s.currency)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-600 font-medium">
                  <span>الخصم {promo?.code ? `(${promo.code})` : ""}</span>
                  <span>-{formatPrice(discount, s.currency)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold pt-2 border-t border-border">
                <span>الإجمالي النهائي</span>
                <span className="text-primary">{formatPrice(total, s.currency)}</span>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
