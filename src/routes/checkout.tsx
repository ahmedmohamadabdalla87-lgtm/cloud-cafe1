import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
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

export const Route = createFileRoute("/checkout")({
  validateSearch: (search: Record<string, unknown>) => ({
    table: typeof search.table === "string" ? search.table : undefined,
  }),
  head: () => ({
    meta: [
      { title: "إتمام الطلب | Cloud Café" },
      { name: "description", content: "أكمل بيانات طلبك من كلاود كافيه." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Checkout,
});

function Checkout() {
  const { table: urlTable } = Route.useSearch();
  const { items, subtotal, discount, total, promo, clear } = useCart();
  const { data: s = DEFAULT_SETTINGS } = useQuery(settingsQuery);
  const create = useServerFn(createOrder);
  const navigate = useNavigate();

  const [type, setType] = useState<OrderType>("dine_in");
  const [tableNumber, setTableNumber] = useState(urlTable || "");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; phone?: string; table?: string }>({});

  useEffect(() => {
    if (urlTable) {
      setTableNumber(urlTable);
      setType("dine_in");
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
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim();
    const errs: { name?: string; phone?: string; table?: string } = {};

    if (v("name").length < 2) errs.name = "يرجى إدخال الاسم الكامل";
    if (!/^[+\d][\d\s-]{6,19}$/.test(v("phone"))) errs.phone = "رقم الهاتف غير صحيح";
    if (type === "dine_in" && !tableNumber) errs.table = "يرجى إدخال رقم الطاولة";

    setErrors(errs);
    if (Object.keys(errs).length) return;

    // فحص إضافي قبل الإرسال للتأكد من عدم استخدام الكود على هذا الجهاز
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
          table_number: type === "dine_in" ? tableNumber : null,
          notes: v("notes"),
          promo_code: promo?.code ?? null,
          items: items.map((i) => ({ productId: i.productId, optionId: i.optionId ?? null, quantity: i.quantity })),
        },
      });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      // حفظ الكود في ذاكرة الجهاز عند اكتمال الطلب بنجاح
      if (promo?.code) {
        try {
          const used: string[] = JSON.parse(localStorage.getItem("cloud-used-promos") || "[]");
          if (!used.includes(promo.code)) {
            used.push(promo.code);
            localStorage.setItem("cloud-used-promos", JSON.stringify(used));
          }
        } catch {}
      }

      clear();
      toast.success("تم إرسال الطلب بنجاح");
      sessionStorage.setItem("cloud-last-order", JSON.stringify({ n: res.order_number, p: v("phone"), name: v("name"), t: res.total }));
      navigate({ to: "/payment", search: { order: res.order_number } });
    } catch {
      toast.error("تعذر إرسال الطلب، تحقق من البيانات وحاول مجدداً");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHero title="إتمام الطلب" />
      <section className="container-site grid gap-8 py-12 lg:grid-cols-[1fr_360px]">
        <form onSubmit={onSubmit} className="space-y-6 rounded-3xl border border-border bg-card p-6 shadow-soft md:p-8" noValidate>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="الاسم الكامل" error={errors.name}>
              <Input name="name" className="h-12" maxLength={80} autoComplete="name" required />
            </Field>
            <Field label="رقم الهاتف" error={errors.phone}>
              <Input name="phone" className="h-12" dir="ltr" inputMode="tel" maxLength={20} autoComplete="tel" placeholder="+249 ..." required />
            </Field>
          </div>

          <div>
            <Label className="mb-3 block">نوع الطلب</Label>
            <div className="grid grid-cols-2 gap-3">
              {ORDER_TYPES_ALLOWED.map((k) => (
                <button
                  type="button"
                  key={k}
                  onClick={() => setType(k)}
                  className={cn(
                    "h-14 rounded-2xl border text-sm font-semibold transition",
                    type === k ? "border-deep bg-deep text-deep-foreground" : "border-border bg-background hover:bg-secondary",
                  )}
                >
                  {ORDER_TYPE_LABELS[k]}
                </button>
              ))}
            </div>
          </div>

          {type === "dine_in" && (
            <Field label="رقم الطاولة" error={errors.table}>
              <Input
                value={tableNumber}
                onChange={(e) => setTableNumber(e.target.value)}
                placeholder="أدخل رقم الطاولة (أو يتم ملؤه عبر الباركود)"
                className="h-12 font-semibold"
              />
            </Field>
          )}

          <Field label="ملاحظات (اختياري)">
            <Textarea name="notes" rows={3} maxLength={500} placeholder="أي تعليمات خاصة بالطلب..." />
          </Field>

          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy && <Loader2 className="animate-spin" />} تأكيد الطلب والمتابعة للدفع
          </Button>
        </form>

        <aside className="h-fit rounded-3xl border border-border bg-card p-6 shadow-soft">
          <h2 className="mb-4 text-lg font-semibold text-deep">ملخص الطلب</h2>
          <ul className="space-y-2 text-sm">
            {items.map((i) => (
              <li key={i.key} className="flex justify-between gap-3">
                <span className="min-w-0 truncate">{i.name}{i.optionName ? ` (${i.optionName})` : ""} × {i.quantity}</span>
                <span className="shrink-0">{formatPrice(i.price * i.quantity, s.currency)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>المجموع الفرعي</span>
              <span>{formatPrice(subtotal, s.currency)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between font-semibold text-emerald-600">
                <span>الخصم {promo?.code ? `(${promo.code})` : ""}</span>
                <span>- {formatPrice(discount, s.currency)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-border pt-2 text-lg font-bold text-deep">
              <span>الإجمالي</span>
              <span>{formatPrice(total, s.currency)}</span>
            </div>
          </div>
        </aside>
      </section>
    </>
  );
}

export function Field({ label, error, children }: { label: string; error?: string | undefined; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
