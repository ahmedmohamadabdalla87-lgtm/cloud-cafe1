import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Coffee, LayoutGrid, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useState, useEffect } from "react";
import { ProductCard } from "@/components/site/ProductCard";
import { EmptyState, PageHero } from "@/components/site/ui";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { categoriesQuery, DEFAULT_SETTINGS, optionsQuery, productsQuery, settingsQuery, type Category } from "@/lib/site";
import { useLanguage } from "@/lib/language";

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

function CategoryButton({
  category,
  onClick,
  isEn,
}: {
  category: Category;
  onClick: () => void;
  isEn: boolean;
}) {
  const title = isEn && category.name_en ? category.name_en : category.name;
  return (
    <button
      onClick={onClick}
      className="group relative flex h-20 sm:h-22 md:h-24 w-full items-center justify-between gap-4 overflow-hidden rounded-3xl bg-gradient-deep px-5 sm:px-7 text-start shadow-soft transition hover:-translate-y-0.5 hover:shadow-float focus-visible:outline-2 focus-visible:outline-sky cursor-pointer"
    >
      <span className="absolute inset-y-0 start-0 w-1.5 bg-sky/70 transition group-hover:w-3" aria-hidden />

      {/* اسم التصنيف */}
      <span className="min-w-0 flex-1 truncate font-display text-xl font-bold text-deep-foreground md:text-2xl">
        {title}
      </span>

      {/* الاسم الإنجليزي الثانوي (إن وُجد) وصورة/أيقونة القسم */}
      <div className="flex shrink-0 items-center gap-3 sm:gap-4">
        {!isEn && category.name_en && (
          <span className="hidden sm:inline-block font-latin text-sm font-semibold text-deep-foreground/80 md:text-base">
            {category.name_en}
          </span>
        )}
        {category.image_url ? (
          <img
            src={category.image_url}
            alt=""
            loading="lazy"
            className="h-14 w-14 shrink-0 rounded-2xl border border-cloud/30 object-cover md:h-16 md:w-16 shadow-inner"
          />
        ) : (
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-cloud/30 bg-cloud/10 text-deep-foreground/70 md:h-16 md:w-16">
            <Coffee className="h-6 w-6" />
          </span>
        )}
      </div>
    </button>
  );
}

function MenuPage() {
  const { t, isEn } = useLanguage();
  const { data: s = DEFAULT_SETTINGS } = useQuery(settingsQuery);
  const cats = useQuery(categoriesQuery);
  const prods = useQuery(productsQuery);
  const opts = useQuery(optionsQuery);
  const [active, setActive] = useState<string | null>(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    if (!active) return;
    const frame = window.requestAnimationFrame(() => {
      document
        .getElementById("menu-category-heading")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [active]);

  const norm = (text: string) => text.toLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").trim();
  const nq = norm(q);
  const optsFor = (id: string) => (opts.data ?? []).filter((o) => o.product_id === id);
  const catName = (id: string | null) => {
    const c = (cats.data ?? []).find((x) => x.id === id);
    return c ? `${c.name} ${c.name_en ?? ""}` : "";
  };
  const matches = (p: { name: string; description: string; category_id: string | null }) =>
    !nq || norm(`${p.name} ${p.description} ${catName(p.category_id)}`).includes(nq);

  const isAll = active === "all";
  const activeCategory = isAll
    ? { id: "all", name: t("جميع المنتجات"), name_en: "All Products" }
    : (cats.data ?? []).find((c) => c.id === active) ?? null;

  const list = isAll
    ? (prods.data ?? []).filter(matches)
    : (prods.data ?? []).filter((p) => p.category_id === active && matches(p));

  const searchResults = nq && !activeCategory ? (prods.data ?? []).filter(matches) : null;
  const loading = cats.isLoading || prods.isLoading;

  return (
    <>
      <PageHero eyebrow="Cloud Café" title={t("القائمة")} />

      <section className="container-site py-10">
        {/* شريط البحث */}
        <div className="relative mx-auto mb-10 max-w-xl">
          <Search className="pointer-events-none absolute top-1/2 start-4 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("بحث في القائمة...")}
            className="h-13 rounded-full border-border bg-card ps-12 pe-5 shadow-soft focus-visible:ring-sky"
          />
        </div>

        {/* أقسام القائمة - كل تصنيف في سطر مستقل بكامل العرض */}
        <div className="mx-auto mb-14 max-w-3xl">
          <div className="flex flex-col gap-4 sm:gap-5">
            {/* زر جميع المنتجات */}
            <button
              onClick={() => setActive("all")}
              className={`group relative flex h-20 sm:h-22 md:h-24 w-full items-center justify-between gap-4 overflow-hidden rounded-3xl px-5 sm:px-7 text-start shadow-soft transition hover:-translate-y-0.5 hover:shadow-float focus-visible:outline-2 focus-visible:outline-sky cursor-pointer ${
                active === "all"
                  ? "bg-deep text-deep-foreground ring-2 ring-sky"
                  : "bg-gradient-deep text-deep-foreground"
              }`}
            >
              <span className="absolute inset-y-0 start-0 w-1.5 bg-sky/70 transition group-hover:w-3" aria-hidden />
              <span className="min-w-0 flex-1 truncate font-display text-xl font-bold text-deep-foreground md:text-2xl">
                {t("جميع المنتجات")}
              </span>
              <div className="flex shrink-0 items-center gap-3 sm:gap-4">
                <span className="hidden sm:inline-block font-latin text-sm font-semibold text-deep-foreground/80 md:text-base">
                  All Products
                </span>
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-cloud/30 bg-cloud/10 text-deep-foreground/70 md:h-16 md:w-16">
                  <LayoutGrid className="h-6 w-6" />
                </span>
              </div>
            </button>

            {/* أزرار بقية التصنيفات: كل واحد في سطر منفصل */}
            {cats.data?.map((cat) => (
              <CategoryButton
                key={cat.id}
                category={cat}
                onClick={() => setActive(cat.id)}
                isEn={isEn}
              />
            ))}
          </div>
        </div>

        {/* عرض المنتجات عند اختيار تصنيف */}
        {activeCategory ? (
          <div>
            <div
              id="menu-category-heading"
              className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4"
            >
              <div>
                <h2 className="text-3xl font-bold text-deep dark:text-foreground">
                  {isEn && activeCategory.name_en ? activeCategory.name_en : activeCategory.name}
                </h2>
                {activeCategory.name_en && !isEn && (
                  <p className="font-latin text-sm text-coffee">{activeCategory.name_en}</p>
                )}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setActive(null)}
                className="gap-2 rounded-full cursor-pointer"
              >
                <ArrowRight className="h-4 w-4 rtl:rotate-0 ltr:rotate-180" />
                <span>{t("رجوع للأقسام")}</span>
              </Button>
            </div>

            {list.length === 0 ? (
              <EmptyState title={t("لا توجد منتجات مطابقة")}>
                <p>{t("جرب البحث بكلمات أخرى")}</p>
              </EmptyState>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    options={optsFor(p.id)}
                    currency={s.currency}
                  />
                ))}
              </div>
            )}
          </div>
        ) : searchResults ? (
          <div>
            <h2 className="mb-6 text-2xl font-bold text-deep dark:text-foreground">
              {t("نتائج البحث", "Search Results")} ({searchResults.length})
            </h2>
            {searchResults.length === 0 ? (
              <EmptyState title={t("لا توجد منتجات مطابقة")}>
                <p>{t("جرب البحث بكلمات أخرى")}</p>
              </EmptyState>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {searchResults.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    options={optsFor(p.id)}
                    currency={s.currency}
                  />
                ))}
              </div>
            )}
          </div>
        ) : null}

        {loading && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-80 rounded-3xl" />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
