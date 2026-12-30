import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Coffee, MapPin, UtensilsCrossed } from "lucide-react";
import { PageHero } from "@/components/site/ui";
import { Button } from "@/components/ui/button";
import { useBranch } from "@/lib/branch";
import { DEFAULT_SETTINGS, branchSettingsQuery, mergeBranchSettings, settingsQuery } from "@/lib/site";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "عن كلاود | Cloud Café – أم درمان" },
      { name: "description", content: "تعرّف على كلاود كافيه في شارع النيل بأم درمان." },
      { property: "og:title", content: "عن كلاود كافيه" },
      { property: "og:description", content: "مساحة للاستمتاع بالمشروبات والأطعمة في أجواء مريحة بأم درمان." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: About,
});

function About() {
  const { branch, branchId } = useBranch();
  const { data: baseSettings = DEFAULT_SETTINGS } = useQuery(settingsQuery);
  const { data: branchSettings } = useQuery(branchSettingsQuery(branchId));
  const s = mergeBranchSettings(baseSettings, branchSettings, branch);
  const text = s.about_text || s.description;
  return (
    <>
      <PageHero eyebrow="Cloud Café" title={branch && !branch.is_main ? `عن ${branch.name}` : "عن كلاود"} />
      <section className="container-site grid gap-10 py-12 lg:grid-cols-2">
        <div className="space-y-5 text-lg leading-loose text-foreground/85">
          {text.split("\n").filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}
          {s.opening_hours && (
            <p className="rounded-2xl bg-sky-soft/60 p-5 text-base"><strong className="text-deep">ساعات العمل: </strong>{s.opening_hours}</p>
          )}
          <div className="flex flex-wrap gap-3 pt-4">
            <Button asChild size="lg"><Link to="/menu">استكشف القائمة</Link></Button>
            <Button asChild size="lg" variant="outline"><Link to="/contact">تواصل معنا</Link></Button>
          </div>
        </div>
        <div className="grid gap-4">
          {[
            { icon: Coffee, t: "القهوة والمشروبات" },
            { icon: UtensilsCrossed, t: "الأطعمة والحلويات" },
            { icon: MapPin, t: "موقعنا", d: `${s.plus_code} — ${s.address}` },
          ].map(({ icon: Icon, t, d }) => (
            <div key={t} className="flex items-center gap-4 rounded-3xl border border-border bg-card p-6 shadow-soft">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-sky-soft text-deep"><Icon className="h-6 w-6" /></div>
              <div className="min-w-0">
                <h2 className="text-lg font-semibold text-deep">{t}</h2>
                {d && <p className="text-sm text-muted-foreground">{d}</p>}
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
