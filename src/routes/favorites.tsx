import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Heart, Loader2, UtensilsCrossed } from "lucide-react";
import { useFavorites } from "@/lib/favorites";
import { useBranch } from "@/lib/branch";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_SETTINGS, settingsQuery, type Product, type ProductOption } from "@/lib/site";
import { ProductCard } from "@/components/site/ProductCard";
import { PageHero } from "@/components/site/ui";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/favorites")({
  head: () => ({
    meta: [
      { title: "قائمة المفضلة | Cloud Café" },
      { name: "description", content: "منتجاتك ومشروباتك المفضلة المحفوظة في كلاود كافيه." },
      { property: "og:title", content: "قائمة المفضلة | Cloud Café" },
      { property: "og:description", content: "منتجاتك ومشروباتك المفضلة المحفوظة في كلاود كافيه." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FavoritesPage,
});

function FavoritesPage() {
  const { favorites } = useFavorites();
  const { branch, branchId } = useBranch();
  const { data: s = DEFAULT_SETTINGS } = useQuery(settingsQuery);

   const { data: products = [], isLoading } = useQuery({
    queryKey: ["products", "favorites", branchId, favorites],
    enabled: favorites.length > 0 && !!branchId,
    queryFn: async () => {
      const [prods, opts] = await Promise.all([
        supabase
          .from("products")
          .select("*")
          .eq("branch_id", branchId!)
          .in("id", favorites),
        supabase
          .from("product_options")
          .select("*")
          .eq("branch_id", branchId!)
          .in("product_id", favorites)
          .eq("is_active", true),
      ]);
      if (prods.error) throw prods.error;
      const optsMap: Record<string, ProductOption[]> = {};
      for (const o of (opts.data ?? []) as ProductOption[]) {
        (optsMap[o.product_id] ||= []).push(o);
      }
      return (prods.data ?? []).map((p) => ({
        product: p as Product,
        options: optsMap[p.id] ?? [],
      }));
    },
  });

  return (
    <>
      <PageHero title="قائمة المفضلة">
        مشروباتك ومنتجاتك المفضلة، يمكنك طلبها وإضافتها للسلة بضغطة واحدة في أي وقت.
      </PageHero>

      <main className="container-site py-12">
          {favorites.length === 0 || (!isLoading && products.length === 0) ? (
          <div className="mx-auto max-w-md text-center py-12 space-y-4">
            <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-red-50 text-red-500 dark:bg-red-950/30">
              <Heart className="h-10 w-10" />
            </div>
            <h2 className="text-2xl font-bold text-deep dark:text-foreground">
              {branch ? `قائمة المفضلة فارغة في ${branch.name}` : "قائمة المفضلة فارغة"}
            </h2>
            <p className="text-muted-foreground text-sm">
              لم تقم بإضافة أي مشروب أو صنف إلى مفضلتك بعد. تصفح قائمتنا واضغط على رمز القلب لحفظ ما تحب!
            </p>
            <Button asChild size="lg" className="mt-4">
              <Link to="/menu">
                <UtensilsCrossed className="ml-2 h-4 w-4" /> تصفح القائمة
              </Link>
            </Button>
          </div>
        ) : isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-deep" />
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {products.map(({ product, options }) => (
              <ProductCard key={product.id} product={product} options={options} currency={s.currency} />
            ))}
          </div>
        )}
      </main>
    </>
  );
}
