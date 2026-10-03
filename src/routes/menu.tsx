import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Coffee } from "lucide-react";
import { useState } from "react";
import { ProductCard } from "@/components/site/ProductCard";
import { EmptyState, PageHero } from "@/components/site/ui";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { categoriesQuery, DEFAULT_SETTINGS, productsQuery, settingsQuery, type Category } from "@/lib/site";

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

function CategoryButton({ category, onClick }: { category: Category; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="group relative flex h-20 w-full items-center gap-3 overflow-hidden rounded-3xl bg-gradient-deep px-5 text-right shadow-soft transition hover:-translate-y-0.5 hover:shadow-float focus-visible:outline-2 focus-visible:outline-sky md:h-24"
    >
      <span className="absolute inset-y-0 right-0 w-1.5 bg-sky/70 transition group-hover:w-3" aria-hidden />
      <span className="min-w-0 flex-1 truncate font-display text-xl font-bold text-deep-foreground md:text-2xl">
        {category.name}
      </span>
      {category.image_url ? (
        <img
          src={category.image_url}
          alt=""
          loading="lazy"
          className="h-14 w-14 shrink-0 rounded-2xl border border-cloud/30 object-cover md:h-16 md:w-16"
        />
      ) : (
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-cloud/30 bg-cloud/10 text-deep-foreground/70 md:h-16 md:w-16">
          <Coffee className="h-6 w-6" />
        </span>
      )}
      {category.name_en && (
        <span className="w-24 shrink-0 truncate font-latin text-sm font-semibold text-deep-foreground/90 md:w-32 md:text-base">
          {category.name_en}
        </span>
      )}
    </button>
  );
}

function MenuPage() {
  const { data: s = DEFAULT_SETTINGS } = useQuery(settingsQuery);
  const cats = useQuery(categoriesQuery);
  const prods = useQuery(productsQuery);
  const [active, setActive] = useState<string | null>(null);

  const activeCategory = (cats.data ?? []).find((c) => c.id === active) ?? null;
  const list = (prods.data ?? []).filter((p) => p.category_id === active);
  const loading = cats.isLoading || prods.isLoading;

  return (
    <>
      <PageHero eyebrow="Cloud Café" title="القائمة">اختر التصنيف ثم أضف ما يناسب لحظتك إلى السلة.</PageHero>
      <section className="container-site py-12">
        {loading ? (
          <div className="grid gap-4">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-3xl" />)}
          </div>
        ) : cats.isError ? (
          <EmptyState title="تعذر تحميل القائمة">يرجى إعادة تحميل الصفحة.</EmptyState>
        ) : activeCategory ? (
          <>
            <div className="mb-8 flex flex-wrap items-center gap-4">
              <Button variant="outline" className="rounded-full" onClick={() => setActive(null)}>
                <ArrowRight /> كل التصنيفات
              </Button>
              <h2 className="font-display text-2xl font-bold text-deep md:text-3xl">{activeCategory.name}</h2>
            </div>
            {prods.isError ? (
              <EmptyState title="تعذر تحميل القائمة">يرجى إعادة تحميل الصفحة.</EmptyState>
            ) : list.length === 0 ? (
              <EmptyState title="لا توجد منتجات في هذا التصنيف بعد" icon={<Coffee className="h-6 w-6" />}>
                سيتم إضافة المنتجات قريباً من إدارة الكافيه.
              </EmptyState>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((p) => <ProductCard key={p.id} product={p} currency={s.currency} />)}
              </div>
            )}
          </>
        ) : (cats.data ?? []).length === 0 ? (
          <EmptyState title="القائمة قيد التحديث" icon={<Coffee className="h-6 w-6" />}>
            سيتم إضافة التصنيفات قريباً من إدارة الكافيه.
          </EmptyState>
        ) : (
          <div className="grid gap-4">
            {(cats.data ?? []).map((c) => (
              <CategoryButton key={c.id} category={c} onClick={() => setActive(c.id)} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
