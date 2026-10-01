import { useQuery } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { DEFAULT_SETTINGS, reviewsQuery, settingsQuery } from "@/lib/site";
import { SectionTitle } from "./ui";

export function ReviewsSection() {
  const { data: s = DEFAULT_SETTINGS } = useQuery(settingsQuery);
  const { data: reviews = [] } = useQuery(reviewsQuery);
  const rating = Number(s.rating);
  return (
    <section className="bg-sky-soft/50 py-20">
      <div className="container-site grid gap-10 lg:grid-cols-[320px_1fr]">
        <div>
          <SectionTitle eyebrow="التقييمات" title="آراء الزوار" />
          <div className="rounded-3xl bg-card p-7 shadow-soft">
            <p className="font-latin text-6xl font-semibold text-deep">{rating.toFixed(1)}</p>
            <div className="mt-2 flex gap-1" aria-label={`${rating} من 5`}>
              {[1, 2, 3, 4, 5].map((i) => (
                <Star key={i} className={`h-5 w-5 ${i <= Math.round(rating) ? "fill-warning text-warning" : "text-border"}`} />
              ))}
            </div>
            <p className="mt-3 text-sm text-muted-foreground">من 5 · بناءً على {s.reviews_count} تقييم على Google Maps</p>
            <a href={s.maps_url} target="_blank" rel="noopener noreferrer" className="mt-5 inline-block text-sm font-semibold text-deep hover:underline">
              عرض التقييمات على Google
            </a>
          </div>
        </div>
        <div className="grid content-start gap-5 sm:grid-cols-2">
          {reviews.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-sky/50 bg-card/60 p-8 text-center text-muted-foreground sm:col-span-2">
              ستُعرض هنا آراء الزوار قريباً.
            </div>
          ) : (
            reviews.slice(0, 6).map((r) => (
              <figure key={r.id} className="rounded-3xl bg-card p-6 shadow-soft">
                <div className="flex gap-0.5">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Star key={i} className={`h-4 w-4 ${i <= r.rating ? "fill-warning text-warning" : "text-border"}`} />
                  ))}
                </div>
                <blockquote className="mt-3 text-sm leading-relaxed">{r.body}</blockquote>
                <figcaption className="mt-4 text-sm font-semibold text-deep">{r.author}</figcaption>
              </figure>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
