import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Minus, Plus, ShoppingBag, Tag, Trash2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState, ImagePlaceholder, PageHero } from "@/components/site/ui";
import { useCart } from "@/lib/cart";
import { DEFAULT_SETTINGS, formatPrice, settingsQuery } from "@/lib/site";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [
      { title: "السلة | Cloud Café" },
      { name: "description", content: "راجع طلبك في سلة كلاود كافيه." },
      { property: "og:title", content: "السلة | Cloud Café" },
      { property: "og:description", content: "راجع طلبك قبل الإرسال." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CartPage,
});

function CartPage() {
  const { items, setQty, remove, subtotal, discount, total, promo, applyPromo, removePromo } = useCart();
  const { data: s = DEFAULT_SETTINGS } = useQuery(settingsQuery);
  const [code, setCode] = useState("");
  const [checking, setChecking] = useState(false);

  async function checkCode() {
    const c = code.trim().toUpperCase();
    if (!c) return;

    // فحص ذاكرة الجهاز لمنع تكرار استخدام الكوبون
    try {
      const usedPromos: string[] = JSON.parse(localStorage.getItem("cloud-used-promos") || "[]");
      if (usedPromos.includes(c)) {
        toast.error("لقد تم استخدام كود الخصم هذا مسبقاً على هذا الجهاز");
        return;
      }
    } catch {}

    setChecking(true);
    try {
      const { data, error } = await supabase
        .from("promo_codes")
        .select("*")
        .eq("code", c)
        .eq("is_active", true)
        .maybeSingle();

      if (error || !data) {
        toast.error("كود الخصم غير صحيح أو غير مفعل");
        return;
      }
      if (data.expires_at && new Date(data.expires_at) < new Date()) {
        toast.error("هذا الكود منتهي الصلاحية");
        return;
      }
      if (data.max_uses && data.uses >= data.max_uses) {
        toast.error("تم استنفاد الحد الأقصى لاستخدام هذا الكود");
        return;
      }

      applyPromo({
        code: data.code,
        kind: data.kind as "percent" | "fixed",
        value: Number(data.value),
      });
      setCode("");
      toast.success("تم تطبيق الخصم بنجاح");
    } catch {
      toast.error("تعذر التحقق من الكود");
    } finally {
      setChecking(false);
    }
  }

  return (
    <>
      <PageHero title="سلة الطلبات" />
      <section className="container-site py-12">
        {items.length === 0 ? (
          <EmptyState title="السلة فارغة" icon={<ShoppingBag className="h-6 w-6" />}>
            <p>ابدأ بإضافة منتجات من القائمة.</p>
            <Button asChild className="mt-5"><Link to="/menu">استكشف القائمة</Link></Button>
          </EmptyState>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
            <ul className="space-y-4">
              {items.map((i) => (
                <li key={i.key} className="flex items-center gap-4 rounded-3xl border border-border bg-card p-4 shadow-soft">
                  {i.imageUrl ? (
                    <img src={i.imageUrl} alt={i.name} className="h-20 w-20 shrink-0 rounded-2xl object-cover" loading="lazy" />
                  ) : (
                    <ImagePlaceholder label="" className="h-20 w-20 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-semibold text-deep">{i.name}{i.optionName ? ` — ${i.optionName}` : ""}</h3>
                    <p className="text-sm text-coffee">{formatPrice(i.price, s.currency)}</p>
                    <div className="mt-2 flex items-center gap-2">
                      <Button size="icon" variant="outline" className="h-9 w-9" onClick={() => setQty(i.key, i.quantity - 1)} aria-label="إنقاص"><Minus /></Button>
                      <span className="w-8 text-center font-semibold">{i.quantity}</span>
                      <Button size="icon" variant="outline" className="h-9 w-9" onClick={() => setQty(i.key, i.quantity + 1)} aria-label="زيادة"><Plus /></Button>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <span className="font-bold">{formatPrice(i.price * i.quantity, s.currency)}</span>
                    <Button size="icon" variant="ghost" onClick={() => remove(i.key)} aria-label="حذف"><Trash2 className="text-destructive" /></Button>
                  </div>
                </li>
              ))}
            </ul>
            <aside className="h-fit space-y-4 rounded-3xl border border-border bg-card p-6 shadow-soft lg:sticky lg:top-24">
              {/* قسم كود الخصم */}
              <div className="space-y-2 border-b border-border pb-4">
                <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5" /> كود الخصم
                </label>
                {promo ? (
                  <div className="flex items-center justify-between rounded-2xl bg-emerald-500/10 p-3 text-emerald-700 dark:text-emerald-400">
                    <div>
                      <p className="font-bold">{promo.code}</p>
                      <p className="text-xs">{promo.kind === "percent" ? `خصم ${promo.value}%` : `خصم ${formatPrice(promo.value, s.currency)}`}</p>
                    </div>
                    <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" onClick={removePromo}><X className="h-4 w-4" /></Button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Input
                      dir="ltr"
                      placeholder="CLOUD10"
                      value={code}
                      onChange={(e) => setCode(e.target.value.toUpperCase())}
                      className="h-10 uppercase"
                    />
                    <Button onClick={checkCode} disabled={checking || !code.trim()} className="h-10 px-4">
                      {checking && <Loader2 className="animate-spin h-4 w-4" />} تطبيق
                    </Button>
                  </div>
                )}
              </div>

              {/* تفاصيل الأسعار */}
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>المجموع الفرعي</span>
                <span>{formatPrice(subtotal, s.currency)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-sm font-semibold text-emerald-600">
                  <span>الخصم</span>
                  <span>- {formatPrice(discount, s.currency)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-border pt-4 text-lg font-bold text-deep">
                <span>الإجمالي</span>
                <span>{formatPrice(total, s.currency)}</span>
              </div>
              <Button asChild size="lg" className="w-full"><Link to="/checkout">إتمام الطلب</Link></Button>
              <Button asChild size="lg" variant="outline" className="w-full"><Link to="/menu">متابعة التسوق</Link></Button>
            </aside>
          </div>
        )}
      </section>
    </>
  );
}
