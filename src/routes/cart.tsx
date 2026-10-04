import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, ImagePlaceholder, PageHero } from "@/components/site/ui";
import { useCart } from "@/lib/cart";
import { DEFAULT_SETTINGS, formatPrice, settingsQuery } from "@/lib/site";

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
  const { items, setQty, remove, total } = useCart();
  const { data: s = DEFAULT_SETTINGS } = useQuery(settingsQuery);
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
              <div className="flex justify-between text-sm text-muted-foreground"><span>المجموع الفرعي</span><span>{formatPrice(total, s.currency)}</span></div>
              <div className="flex justify-between border-t border-border pt-4 text-lg font-bold text-deep"><span>الإجمالي</span><span>{formatPrice(total, s.currency)}</span></div>
              <Button asChild size="lg" className="w-full"><Link to="/checkout">إتمام الطلب</Link></Button>
              <Button asChild size="lg" variant="outline" className="w-full"><Link to="/menu">متابعة التسوق</Link></Button>
            </aside>
          </div>
        )}
      </section>
    </>
  );
}
