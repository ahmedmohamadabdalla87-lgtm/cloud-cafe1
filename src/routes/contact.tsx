import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { MessageCircle, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/site/ui";
import { useBranch } from "@/lib/branch";
import { DEFAULT_SETTINGS, branchSettingsQuery, mergeBranchSettings, settingsQuery, telLink, whatsappLink } from "@/lib/site";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "تواصل معنا | Cloud Café – كلاود كافيه" },
      { name: "description", content: "تواصل مع كلاود كافيه في أم درمان: +249 91 262 0934." },
      { property: "og:title", content: "تواصل مع كلاود كافيه" },
      { property: "og:description", content: "اتصل بنا أو راسلنا عبر واتساب." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Contact,
});

function Contact() {
  const { branch, branchId } = useBranch();
  const { data: baseSettings = DEFAULT_SETTINGS } = useQuery(settingsQuery);
  const { data: branchSettings } = useQuery(branchSettingsQuery(branchId));
  const s = mergeBranchSettings(baseSettings, branchSettings, branch);
  const wa = s.whatsapp?.trim() || s.phone;
  const socials = [
    { k: "Instagram", v: s.instagram },
    { k: "Facebook", v: s.facebook },
    { k: "TikTok", v: s.tiktok },
  ].filter((x) => x.v);
  return (
    <>
      <PageHero title="تواصل معنا" />
      <section className="container-site py-12">
        <div className="mx-auto max-w-2xl rounded-[2rem] border border-border bg-card p-8 text-center shadow-float md:p-12">
          <p className="font-latin text-3xl text-deep">{s.name}</p>
          <p className="text-coffee">{s.name_ar}</p>
          <p dir="ltr" className="mt-8 font-latin text-3xl font-semibold tracking-wide text-deep md:text-4xl">{s.phone}</p>
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            <Button asChild size="lg"><a href={telLink(s.phone)}><Phone /> اتصال</a></Button>
            <Button asChild size="lg" variant="sky"><a href={whatsappLink(wa)} target="_blank" rel="noopener noreferrer"><MessageCircle /> واتساب</a></Button>
          </div>
          {socials.length > 0 && (
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              {socials.map((x) => (
                <a key={x.k} href={x.v} target="_blank" rel="noopener noreferrer" className="rounded-full border border-border px-4 py-2 text-sm hover:bg-secondary">{x.k}</a>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
