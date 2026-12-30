import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/site/ui";
import { useBranch } from "@/lib/branch";
import { DEFAULT_SETTINGS, branchSettingsQuery, mergeBranchSettings, settingsQuery } from "@/lib/site";

export const Route = createFileRoute("/location")({
  head: () => ({
    meta: [
      { title: "الموقع | Cloud Café – شارع النيل، أم درمان" },
      { name: "description", content: "موقع كلاود كافيه: MGXC+F9P، شارع النيل، أم درمان، السودان." },
      { property: "og:title", content: "موقع كلاود كافيه" },
      { property: "og:description", content: "MGXC+F9P — شارع النيل، أم درمان." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Location,
});

function Location() {
  const { branch, branchId } = useBranch();
  const { data: baseSettings = DEFAULT_SETTINGS } = useQuery(settingsQuery);
  const { data: branchSettings } = useQuery(branchSettingsQuery(branchId));
  const s = mergeBranchSettings(baseSettings, branchSettings, branch);
  const q = encodeURIComponent(`${s.plus_code || s.address}, Sudan`);
  return (
    <>
      <PageHero title="موقعنا" />
      <section className="container-site grid gap-8 py-12 lg:grid-cols-[360px_1fr]">
        <div className="h-fit space-y-5 rounded-3xl border border-border bg-card p-7 shadow-soft">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-sky-soft text-deep"><MapPin className="h-6 w-6" /></div>
          <p dir="ltr" className="text-right font-latin text-2xl font-semibold text-deep">{s.plus_code}</p>
          <p className="text-lg">{s.address}</p>
          {s.opening_hours && <p className="text-sm text-muted-foreground">ساعات العمل: {s.opening_hours}</p>}
          <Button asChild size="lg" className="w-full">
            <a href={s.maps_url} target="_blank" rel="noopener noreferrer"><ExternalLink /> فتح الموقع على Google Maps</a>
          </Button>
        </div>
        <div className="overflow-hidden rounded-3xl border border-border shadow-soft">
          <iframe
            title="خريطة موقع كلاود كافيه"
            src={`https://maps.google.com/maps?q=${q}&z=16&output=embed`}
            className="h-[420px] w-full md:h-[520px]"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      </section>
    </>
  );
}
