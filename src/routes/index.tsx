import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Coffee, MapPin, Star, UtensilsCrossed } from "lucide-react";
import heroImg from "@/assets/hero-cloud-coffee.jpg";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/site/ProductCard";
import { SectionTitle } from "@/components/site/ui";
import { ReviewsSection } from "@/components/site/ReviewsSection";
import { useBranch } from "@/lib/branch";
import { DEFAULT_SETTINGS, branchProductsQuery, branchSettingsQuery, mergeBranchSettings, settingsQuery } from "@/lib/site";

export const Route = createFileRoute("/")({
  head: () => ({
    links: [{ rel: "preload", as: "image", href: heroImg, fetchPriority: "high" }],
    meta: [
      { title: "Cloud Café | كلاود كافيه – أم درمان" },
      { name: "description", content: "كلاود كافيه في شارع النيل بأم درمان — مساحة للاستمتاع بالمشروبات والأطعمة في أجواء مريحة. اطلب الآن أونلاين." },
      { property: "og:title", content: "Cloud Café | كلاود كافيه – أم درمان" },
      { property: "og:description", content: "لحظتك تبدأ هنا — مشروبات وأطعمة في أجواء مريحة على شارع النيل." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const { branch, branchId, display } = useBranch();
  const { data: baseSettings = DEFAULT_SETTINGS } = useQuery(settingsQuery);
  const { data: branchSettings } = useQuery(branchSettingsQuery(branchId));
  const s = mergeBranchSettings(baseSettings, branchSettings, branch);
  const { data: products = [] } = useQuery(branchProductsQuery(branchId));
  const popular = products.filter((p) => p.is_popular);

  // النسخة المحفوظة للفرع تُستعمل أولًا حتى لا تقفز النصوص والتقييم بعد فتح الصفحة
  const view = display ?? {
    name: s.name_ar,
    hero_title: s.hero_title,
    hero_description: s.hero_description,
    address: s.address,
    rating: Number(s.rating),
    reviews_count: Number(s.reviews_count),
    currency: s.currency,
    hero_image_url: branch?.hero_image_url ?? null,
  };

  const coverImg = view.hero_image_url || heroImg;
  const displayName = view.name;
  const displayAddress = view.address || s.address;

  return (
    <>
      <section className="relative overflow-hidden">
        <img
          src={coverImg}
          alt={displayName}
          width={1600}
          height={1104}
          fetchPriority="high"
          loading="eager"
          className="absolute inset-0 h-full w-full object-cover object-left"
        />
        <div className="absolute inset-0 bg-gradient-to-l from-background via-background/70 to-transparent" />
        <div className="container-site relative flex min-h-[78vh] items-center py-20">
          <div className="max-w-xl">
            <p className="font-latin text-2xl text-deep md:text-3xl">{s.name}</p>
            <p className="mb-6 text-sm font-semibold text-coffee">{displayName}</p>
            <h1 className="text-5xl leading-tight font-bold text-deep md:text-7xl">{view.hero_title}</h1>
            <p className="mt-6 text-lg leading-relaxed text-foreground/80">{view.hero_description}</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link to="/menu">استكشف القائمة</Link>
              </Button>
              <Button asChild size="lg" variant="coffee">
                <Link to="/menu">اطلب الآن</Link>
              </Button>
              <Button asChild size="lg" variant="glass">
                <Link to="/location"><MapPin /> موقعنا</Link>
              </Button>
            </div>
            <div className="mt-10 inline-flex items-center gap-3 rounded-full bg-card/80 px-4 py-2 text-sm shadow-soft backdrop-blur">
              <Star className="h-4 w-4 fill-warning text-warning" />
              <span className="font-bold">{Number(view.rating).toFixed(1)}</span>
              <span className="text-muted-foreground">من 5 · {view.reviews_count} تقييم على Google</span>
            </div>
          </div>
        </div>
      </section>

      <section className="container-site py-20">
        <SectionTitle eyebrow="عن كلاود" title="مساحة هادئة على ضفاف النيل" />
        <div className="grid gap-5 md:grid-cols-3">
          {[
            { icon: Coffee, t: "القهوة والمشروبات", d: "مشروبات تُحضَّر لتمنحك لحظة استراحة.", to: "/menu" as const },
            { icon: UtensilsCrossed, t: "الأطعمة والحلويات", d: "أطباق وحلويات ترافق مشروبك المفضل.", to: "/menu" as const },
            { icon: MapPin, t: "موقعنا", d: displayAddress || "شارع النيل، أم درمان.", to: "/location" as const },
          ].map(({ icon: Icon, t, d, to }) => (
            <Link key={t} to={to} className="group rounded-3xl border border-border bg-card p-7 shadow-soft transition hover:-translate-y-1 hover:shadow-float">
              <div className="mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-sky-soft text-deep transition group-hover:bg-sky">
                <Icon className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-semibold text-deep">{t}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{d}</p>
            </Link>
          ))}
        </div>
      </section>

      {popular.length > 0 && (
        <section className="container-site pb-20">
          <div className="flex items-end justify-between gap-4">
            <SectionTitle eyebrow="من القائمة" title="الأكثر طلباً" />
            <Link to="/menu" className="mb-8 text-sm font-semibold text-deep hover:underline">عرض الكل</Link>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {popular.map((p) => <ProductCard key={p.id} product={p} currency={view.currency} />)}
          </div>
        </section>
      )}

      <ReviewsSection />

      <section className="container-site">
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-deep px-8 py-14 text-deep-foreground md:px-14">
          <div className="absolute -top-16 -left-10 h-48 w-80 rounded-full bg-sky/30 blur-3xl" aria-hidden />
          <div className="relative grid items-center gap-8 md:grid-cols-[1fr_auto]">
            <div>
              <h2 className="text-3xl font-bold md:text-4xl">جاهز لطلبك القادم؟</h2>
              <p className="mt-3 text-deep-foreground/75">اختر من القائمة، أرسل طلبك، وتابع حالته خطوة بخطوة.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg" variant="sky"><Link to="/menu">اطلب الآن</Link></Button>
              <Button asChild size="lg" variant="glass"><Link to="/track">تتبع طلبك</Link></Button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
