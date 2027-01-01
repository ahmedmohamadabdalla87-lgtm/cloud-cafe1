import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Search, MessageCircle, Bell, Star } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHero, StatusBadge } from "@/components/site/ui";
import { trackOrder } from "@/lib/orders.functions";
import {
  DEFAULT_SETTINGS,
  formatPrice,
  ORDER_STATUS_LABELS,
  ORDER_TYPE_LABELS,
  PAYMENT_STATUS_LABELS,
  settingsQuery,
  whatsappLink,
  type OrderStatus,
} from "@/lib/site";
import { cn } from "@/lib/utils";
import { servingLabel } from "@/lib/order-serving";

export const Route = createFileRoute("/track")({
  head: () => ({
    meta: [
      { title: "تتبع الطلب | Cloud Café" },
      { name: "description", content: "تحقق من حالة طلبك في كلاود كافيه برقم الطلب ورقم الهاتف." },
      { property: "og:title", content: "تتبع الطلب | Cloud Café" },
      { property: "og:description", content: "تحقق من حالة طلبك في كلاود كافيه برقم الطلب ورقم الهاتف." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Track,
});

type Result = Extract<Awaited<ReturnType<typeof trackOrder>>, { ok: true }>;
const STEPS: OrderStatus[] = ["awaiting_payment", "awaiting_verification", "payment_confirmed", "preparing", "ready", "completed"];

function Track() {
  const { data: s = DEFAULT_SETTINGS } = useQuery(settingsQuery);
  const track = useServerFn(trackOrder);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Result | null>(null);
  const phoneRef = useRef("");

  // حالة التقييم والمراجعة
  const [rating, setRating] = useState(5);
  const [reviewBody, setReviewBody] = useState("");
  const [reviewed, setReviewed] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);

  async function fetchStatus(order_number: string, phone: string, quiet = false) {
    if (!quiet) setBusy(true);
    phoneRef.current = phone;
    try {
      const token = localStorage.getItem(`cld-token-${order_number.trim().toUpperCase()}`) ?? "";
      if (!/^[a-f0-9]{48}$/.test(token)) {
        if (!quiet) toast.error("يمكن تتبع الطلب فقط من الجهاز الذي أُرسل منه");
        return;
      }
      const r = await track({ data: { order_number, phone, token } });
      if (!r.ok) {
        if (!quiet) {
          setRes(null);
          toast.error("رقم الطلب غير صحيح");
        }
        return;
      }

      // التحقق مما إذا كان الطلب قد تم تقييمه مسبقاً من هذا المتصفح
      if (typeof window !== "undefined") {
        const already = localStorage.getItem(`cld-reviewed-${r.order.order_number}`);
        if (already) setReviewed(true);
      }

      // تنبيه المتصفح عند جاهزية الطلب
      if (r.order.status === "ready" && res?.order?.status !== "ready") {
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification("طلبك جاهز! ☕", {
            body: `طلبك رقم #${r.order.order_number} في كلاود كافيه أصبح جاهزاً للاستلام الآن!`,
          });
        }
        toast.success("طلبك أصبح جاهزاً للاستلام الآن! صحة وعافية ☕");
      }

      setRes(r);
    } catch {
      if (!quiet) toast.error("رقم الطلب غير صحيح");
    } finally {
      if (!quiet) setBusy(false);
    }
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const order_number = String(f.get("order_number")).trim();
    const phone = String(f.get("phone")).trim();
    if (!/^CLD-\d+$/i.test(order_number)) return toast.error("رقم الطلب غير صحيح");
    await fetchStatus(order_number, phone);

    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
  }

  async function handleSendReview() {
    if (!o || !o.branch_id) return toast.error("هذا طلب قديم بلا فرع؛ لا يمكن ربط تقييمه بفرع تلقائياً");
    if (reviewed) {
      toast.info("تم إرسال تقييمك لهذا الطلب مسبقاً، شكراً لك!");
      return;
    }

    setSubmittingReview(true);
    try {
      const authorName = o.customer_name ? `${o.customer_name} (طلب #${o.order_number})` : `عميل كلاود (طلب #${o.order_number})`;
      const { error } = await supabase.from("reviews").insert({
        branch_id: o.branch_id,
        author: authorName,
        rating,
        body: reviewBody.trim() || "تجربة ممتازة وخدمة رائعة",
        is_visible: true,
      });

      if (error) {
        toast.error("تعذر إرسال التقييم حالياً، يرجى المحاولة لاحقاً");
        return;
      }

      if (typeof window !== "undefined") {
        localStorage.setItem(`cld-reviewed-${o.order_number}`, "true");
      }
      setReviewed(true);
      toast.success("شكراً لتقييمك! نسعد بخدمتك دائماً ☕");
    } catch {
      toast.error("حدث خطأ أثناء حفظ التقييم");
    } finally {
      setSubmittingReview(false);
    }
  }

  // تحديث تلقائي للحالة كل 20 ثانية أثناء فتح الصفحة
  useEffect(() => {
    if (!res?.order) return;
    const interval = setInterval(() => {
      if (phoneRef.current) fetchStatus(res.order.order_number, phoneRef.current, true);
    }, 20_000);
    return () => clearInterval(interval);
  }, [res?.order?.order_number]);

  const o = res?.order;
  const stepIdx = o ? STEPS.indexOf(o.status) : -1;

  const cafePhone = s.whatsapp || s.phone || "0912620934";
  const whatsappQuery = o
    ? whatsappLink(cafePhone, `مرحباً، أستفسر بخصوص طلبي رقم #${o.order_number} باسم ${o.customer_name}.`)
    : "";

  return (
    <>
      <PageHero title="تتبع طلبك">أدخل رقم الطلب ورقم الهاتف المستخدم عند الطلب.</PageHero>
      <section className="container-site grid gap-8 py-12 lg:grid-cols-[380px_1fr]">
        <form onSubmit={onSubmit} className="h-fit space-y-5 rounded-3xl border border-border bg-card p-6 shadow-soft">
          <div className="space-y-2">
            <Label>رقم الطلب</Label>
            <Input name="order_number" dir="ltr" className="h-12 font-latin" placeholder="CLD-...." required />
          </div>
          <div className="space-y-2">
            <Label>رقم الهاتف</Label>
            <Input name="phone" dir="ltr" inputMode="tel" className="h-12" required />
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Search />} عرض حالة الطلب
          </Button>
        </form>

        {o ? (
          <div className="space-y-6 rounded-3xl border border-border bg-card p-6 shadow-soft md:p-8 animate-rise">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm text-muted-foreground">طلب رقم</p>
                <p dir="ltr" className="font-latin text-2xl font-semibold text-deep">
                  {o.order_number}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <StatusBadge tone={o.status === "cancelled" ? "danger" : o.status === "completed" ? "success" : "info"}>
                  {ORDER_STATUS_LABELS[o.status]}
                </StatusBadge>
                <StatusBadge
                  tone={
                    o.payment_status === "confirmed"
                      ? "success"
                      : o.payment_status === "rejected"
                      ? "danger"
                      : "warning"
                  }
                >
                  الدفع: {PAYMENT_STATUS_LABELS[o.payment_status]}
                </StatusBadge>
              </div>
            </div>

            {o.status !== "cancelled" && (
              <ol className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {STEPS.map((st, i) => (
                  <li key={st} className="text-center">
                    <div className={cn("mx-auto h-2 rounded-full", i <= stepIdx ? "bg-sky" : "bg-muted")} />
                    <p
                      className={cn(
                        "mt-2 text-[11px] leading-tight",
                        i <= stepIdx ? "font-semibold text-deep" : "text-muted-foreground",
                      )}
                    >
                      {ORDER_STATUS_LABELS[st]}
                    </p>
                  </li>
                ))}
              </ol>
            )}

            {o.status === "ready" && (
              <div className="flex items-center gap-3 rounded-2xl bg-emerald-500/10 p-4 text-emerald-800 dark:text-emerald-300">
                <Bell className="h-6 w-6 shrink-0 animate-bounce text-emerald-600" />
                <div>
                  <p className="font-bold">طلبك جاهز للاستلام الآن!</p>
                  <p className="text-xs">تفضل بالاستلام من الكاونتر، أو سيصلك طلبك إلى طاولتك مباشرة.</p>
                </div>
              </div>
            )}

            {o.payment_status === "rejected" && (
              <div className="rounded-2xl bg-destructive/10 p-4 text-sm text-destructive">
                تم رفض الإيصال{o.rejection_reason ? `: ${o.rejection_reason}` : ""}. يرجى رفع إيصال صحيح.
                <Link to="/payment" search={{ order: o.order_number }} className="mr-2 font-semibold underline">
                  رفع إيصال جديد
                </Link>
              </div>
            )}
            {o.payment_status === "unpaid" && o.status !== "cancelled" && (
              <Button asChild variant="coffee">
                <Link to="/payment" search={{ order: o.order_number }}>
                  ادفع وارفع الإيصال
                </Link>
              </Button>
            )}

            <div className="grid gap-2 text-sm sm:grid-cols-2">
              <p>
                <span className="text-muted-foreground">الاسم: </span>
                {o.customer_name}
              </p>
              <p>
                <span className="text-muted-foreground">نوع الطلب: </span>
                {ORDER_TYPE_LABELS[o.order_type]}
              </p>
              <p>
                <span className="text-muted-foreground">التاريخ: </span>
                {new Date(o.created_at).toLocaleString("ar-EG")}
              </p>
            </div>

            <ul className="divide-y divide-border rounded-2xl border border-border">
              {res?.items.map((it, i) => (
                <li key={i} className="flex justify-between gap-3 px-4 py-3 text-sm">
                  <span>
                    {it.product_name} × {it.quantity}
                    <b className="text-coffee"> · {servingLabel(it.serving_type, o.order_type)}</b>
                  </span>
                  <span>{formatPrice(Number(it.unit_price) * it.quantity, s.currency)}</span>
                </li>
              ))}
              <li className="flex justify-between px-4 py-2.5 text-sm text-muted-foreground">
                <span>المجموع الفرعي</span>
                <span>{formatPrice(o.subtotal, s.currency)}</span>
              </li>
              {o.discount > 0 && (
                <li className="flex justify-between px-4 py-2.5 text-sm font-semibold text-emerald-600">
                  <span>الخصم {o.promo_code ? `(${o.promo_code})` : ""}</span>
                  <span>- {formatPrice(o.discount, s.currency)}</span>
                </li>
              )}
              <li className="flex justify-between border-t border-border px-4 py-3 font-bold text-deep">
                <span>الإجمالي</span>
                <span>{formatPrice(o.total, s.currency)}</span>
              </li>
            </ul>

            {/* قسم تقييم الطلب عند اكتماله أو استلامه */}
            {(o.status === "completed" || o.status === "ready") && (
              <div className="space-y-4 rounded-2xl border border-border bg-muted/30 p-5">
                <div>
                  <h3 className="font-bold text-deep dark:text-foreground">ما رأيك في تجربتك مع طلبك؟ ⭐</h3>
                  <p className="text-xs text-muted-foreground">تقييمك يساعدنا على تحسين جودة القهوة والخدمة دائماً.</p>
                </div>

                <div className="flex items-center gap-1.5" dir="ltr">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      disabled={reviewed || submittingReview}
                      onClick={() => setRating(star)}
                      aria-label={`${star} نجوم`}
                      className="p-1 transition hover:scale-125 disabled:cursor-default"
                    >
                      <Star
                        className={cn(
                          "h-7 w-7 transition-colors",
                          star <= rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-muted hover:text-amber-300",
                        )}
                      />
                    </button>
                  ))}
                  <span className="mr-3 text-xs font-semibold text-muted-foreground">
                    ({rating} من 5)
                  </span>
                </div>

                <Textarea
                  placeholder="اكتب ملاحظاتك أو رأيك هنا (اختياري)..."
                  value={reviewBody}
                  onChange={(e) => setReviewBody(e.target.value)}
                  maxLength={300}
                  disabled={reviewed || submittingReview}
                  className="min-h-[80px] text-sm"
                />

                <Button
                  onClick={handleSendReview}
                  disabled={reviewed || submittingReview}
                  className="w-full sm:w-auto"
                >
                  {submittingReview ? (
                    <>
                      <Loader2 className="ml-2 h-4 w-4 animate-spin" /> جاري الإرسال...
                    </>
                  ) : reviewed ? (
                    "تم إرسال تقييمك بنجاح ✓"
                  ) : (
                    "إرسال التقييم"
                  )}
                </Button>
              </div>
            )}

            {/* زر التواصل عبر واتساب للاستفسار عن الطلب */}
            <div className="pt-2">
              <a
                href={whatsappQuery}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
              >
                <MessageCircle className="h-5 w-5" />
                تواصل معنا عبر واتساب بخصوص هذا الطلب
              </a>
            </div>
          </div>
        ) : (
          <div className="grid place-items-center rounded-3xl border border-dashed border-border bg-card/50 p-10 text-center text-muted-foreground">
            ستظهر تفاصيل طلبك هنا.
          </div>
        )}
      </section>
    </>
  );
}
