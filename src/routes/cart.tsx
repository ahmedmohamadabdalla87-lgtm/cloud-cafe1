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
import { useLanguage } from "@/lib/language";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [
      { title: "السلة | Cloud Café" },
      { name: "description", content: "راجع طلبك في سلة كلاود كافيه." },
      { property: "og:title", content: "السلة | Cloud Café" },
      { property: "og:description", content: "راجع طلبك قبل الإرسال." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CartPage,
});

function CartPage() {
  const { t } = useLanguage();
  const { items, setQty, remove, subtotal, discount, total, promo, applyPromo, removePromo } = useCart();
  const { data: s = DEFAULT_SETTINGS } = useQuery(settingsQuery);
  const [code, setCode] = useState("");
  const [checking, setChecking] = useState(false);

  async function checkCode() {
    const c = code.trim().toUpperCase();
    if (!c) return;

    try {
      const usedPromos: string[] = JSON.parse(localStorage.getItem("cloud-used-promos") || "[]");
      if (usedPromos.includes(c)) {
        toast.error(t("لقد تم استخدام كود الخصم هذا مسبقاً على هذا الجهاز"));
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
        toast.error(t("كود الخصم غير صحيح أو غير مفعل"));
        return;
      }
      if (data.expires_at && new Date(data.expires_at) < new Date()) {
        toast.error(t("هذا الكود منتهي الصلاحية"));
        return;
      }
      if (data.max_uses && data.uses >= data.max_uses) {
        toast.error(t("تم استنفاد الحد الأقصى لاستخدام هذا الكود"));
        return;
      }

      applyPromo({
        code: data.code,
        kind: data.kind as "percent" | "fixed",
        value: Number(data.value),
      });
      setCode("");
      toast.success(t("تم تطبيق الخصم بنجاح"));
    } catch {
      toast.error(t("تعذر التحقق من الكود"));
    } finally {
      setChecking(false);
    }
  }

  return (
    <>
      <PageHero title={t("سلة الطلبات")} />
      <section className="container-site py-12">
        {items.length === 0 ? (
          <EmptyState title={t("السلة فارغة")} icon={<ShoppingBag className="h-6 w-6" />}>
            <p>{t("ابدأ بإضافة منتجات من القائمة.")}</p>
            <Button asChild className="mt-5">
              <Link to="/menu">{t("استكشف القائمة")}</Link>
            </Button>
          </EmptyState>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
            <ul className="space-y-4">
              {items.map((i) => (
                <li
                  key={i.key}
                  className="flex items-center gap-4 rounded-3xl border border-border bg-card p-4 shadow-soft"
                >
                  {i.imageUrl ? (
                    <img
                      src={i.imageUrl}
                      alt={i.name}
                      className="h-20 w-20 shrink-0 rounded-2xl object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <ImagePlaceholder label="" className="h-20 w-20 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    {/* اسم المنتج يظل بالعربية */}
                    <h3 className="truncate font-semibold text-deep dark:text-foreground">
                      {i.name}
                      {i.optionName ? ` — ${i.optionName}` : ""}
                    </h3>
                    {i.notes && <p className="text-xs text-muted-foreground mt-0.5">{i.notes}</p>}
                    <p className="text-sm text-coffee font-bold mt-1">{formatPrice(i.price, s.currency)}</p>

                    <div className="mt-2 flex items-center gap-2">
                      <Button
                        size="icon"
                        variant="outline"
                        className="h-8 w-8 rounded-full cursor-pointer"
                        onClick={() => setQty(i.key, i.quantity - 1)}
                        aria-label="إنقاص"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </Button>
                      <span className="w-8 text-center text-sm font-bold">{i.quantity}</span>
                      <Button
                        size="icon"
                        variant="outline"
                        className="h-8 w-8 rounded-full cursor-pointer"
                        onClick={() => setQty(i.key, i.quantity + 1)}
                        aria-label="زيادة"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="ms-auto text-destructive hover:bg-destructive/10 cursor-pointer"
                        onClick={() => remove(i.key)}
                        aria-label="حذف"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            {/* ملخص السلة والدفع */}
            <div className="h-fit space-y-4 rounded-3xl border border-border bg-card p-6 shadow-soft">
              <h2 className="text-lg font-bold text-deep dark:text-foreground">{t("سلة الطلبات")}</h2>

              {/* قسم كود الخصم */}
              <div className="space-y-2 border-b border-border pb-4">
                <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5 text-sky" /> {t("كود الخصم")}
                </label>
                {promo ? (
                  <div className="flex items-center justify-between rounded-xl bg-secondary/80 px-3 py-2 text-sm">
                    <span className="font-bold text-secondary-foreground">{promo.code}</span>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-6 w-6 text-muted-foreground hover:text-foreground"
                      onClick={removePromo}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Input
                      placeholder={t("أدخل كود الخصم")}
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      className="h-9 uppercase"
                    />
                    <Button
                      size="sm"
                      onClick={checkCode}
                      disabled={checking || !code.trim()}
                      className="cursor-pointer"
                    >
                      {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : t("تطبيق")}
                    </Button>
                  </div>
                )}
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>{t("المجموع الفرعي")}</span>
                  <span>{formatPrice(subtotal, s.currency)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-green-600 font-medium">
                    <span>{t("الخصم")}</span>
                    <span>-{formatPrice(discount, s.currency)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-border pt-2 text-base font-bold text-deep dark:text-foreground">
                  <span>{t("الإجمالي")}</span>
                  <span className="text-coffee">{formatPrice(total, s.currency)}</span>
                </div>
              </div>

              <Button asChild className="w-full rounded-2xl h-11 text-sm font-bold cursor-pointer">
                <Link to="/checkout" search={{ table: undefined }}>{t("متابعة للدفع")}</Link>
              </Button>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
