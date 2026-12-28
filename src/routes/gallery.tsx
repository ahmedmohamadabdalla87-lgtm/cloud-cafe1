import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ImagePlaceholder, PageHero } from "@/components/site/ui";
import { useBranch } from "@/lib/branch";
import { branchGalleryQuery } from "@/lib/site";

export const Route = createFileRoute("/gallery")({
  head: () => ({
    meta: [
      { title: "معرض الصور | Cloud Café" },
      { name: "description", content: "صور من كلاود كافيه في شارع النيل بأم درمان." },
      { property: "og:title", content: "معرض صور كلاود كافيه" },
      { property: "og:description", content: "لقطات من أجواء كلاود كافيه." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Gallery,
});

function Gallery() {
  const { branch, branchId } = useBranch();
  const { data = [], isLoading } = useQuery(branchGalleryQuery(branchId));
  return (
    <>
      <PageHero eyebrow={branch?.name ?? "Cloud Café"} title="معرض الصور">لقطات من أجواء كلاود.</PageHero>
      <section className="container-site py-12">
        {!isLoading && data.length === 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <ImagePlaceholder
                key={i}
                label={i === 0 ? "ستتم إضافة صور هذا الفرع قريباً" : ""}
                className={i === 0 ? "aspect-square sm:row-span-2 sm:aspect-auto" : "aspect-[4/3]"}
              />
            ))}
          </div>
        ) : (
          <div className="columns-1 gap-5 sm:columns-2 lg:columns-3">
            {data.map((g) => (
              <figure key={g.id} className="mb-5 break-inside-avoid overflow-hidden rounded-3xl bg-card shadow-soft">
                <img src={g.image_url} alt={g.caption || "صورة من كلاود كافيه"} loading="lazy" className="w-full object-cover" />
                {g.caption && <figcaption className="p-4 text-sm text-muted-foreground">{g.caption}</figcaption>}
              </figure>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
