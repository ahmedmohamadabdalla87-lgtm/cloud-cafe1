import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Coffee } from "lucide-react";
import { useState } from "react";
import { ProductCard } from "@/components/site/ProductCard";
import { EmptyState, PageHero } from "@/components/site/ui";
import { Skeleton } from "@/components/ui/skeleton";
import { categoriesQuery, DEFAULT_SETTINGS, productsQuery, settingsQuery } from "@/lib/site";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/menu")({
  head: () => ({
    meta: [
      { title: "القائمة | Cloud Café – كلاود كافيه" },
      { name: "description", content: "قائمة كلاود كافيه: القهوة والمشروبات والأطعمة والحلويات. اطلب أونلاين." },
      { property: "og:title", content: "قائمة كلاود كافيه" },
      { property: "og:description", content: "تصفح القائمة وأضف طلبك إلى السلة." },
    ],
  }),
  component: MenuPage,
});

function MenuPage() {
  const { data: s = DEFAULT_SETTINGS } = useQuery(settingsQuery);
  const cats = useQuery(categoriesQuery);
  const prods = useQuery(productsQuery);
  const [active, setActive] = useState<string>("all");

  const list = (prods.data ?? []).filter((p) => active === "all" || p.category_id === active);
  const loading = cats.isLoading || prods.isLoading;

  return (
    <>
      <PageHero eyebrow="Cloud Café" title="القائمة">اختر ما يناسب لحظتك وأضفه إلى السلة.</PageHero>
      <section className="container-site py-12">
        <div className="sticky top-[72px] z-20 -mx-5 mb-8 overflow-x-auto bg-background/85 px-5 py-3 backdrop-blur">
          <div className="flex w-max gap-2">
            {[{ id: "all", name: "الكل" }, ...(cats.data ?? [])].map((c) => (
              <button
                key={c.id}
                onClick={() => setActive(c.id)}
                className={cn(
                  "h-11 rounded-full border px-5 text-sm font-semibold transition",
                  active === c.id ? "border-deep bg-deep text-deep-foreground" : "border-border bg-card hover:bg-secondary",
                )}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-80 rounded-3xl" />)}
          </div>
        ) : prods.isError ? (
          <EmptyState title="تعذر تحميل القائمة">يرجى إعادة تحميل الصفحة.</EmptyState>
        ) : list.length === 0 ? (
          <EmptyState title="القائمة قيد التحديث" icon={<Coffee className="h-6 w-6" />}>
            سيتم إضافة المنتجات قريباً من إدارة الكافيه.
          </EmptyState>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((p) => <ProductCard key={p.id} product={p} currency={s.currency} />)}
          </div>
        )}
      </section>
    </>
  );
}
