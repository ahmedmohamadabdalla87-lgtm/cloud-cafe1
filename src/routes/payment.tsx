import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Copy, Landmark, Loader2, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmptyState, PageHero, SectionTitle } from "@/components/site/ui";
import { useBranch } from "@/lib/branch";
import { submitReceipt } from "@/lib/orders.functions";
import { branchBanksQuery, DEFAULT_SETTINGS, formatPrice, settingsQuery } from "@/lib/site";
import { cn } from "@/lib/utils";
import { normalizeTransactionReference, validTransactionReference } from "@/lib/receipt-identity";

export const Route = createFileRoute("/payment")({
  validateSearch: z.object({ order: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "الدفع ورفع الإيصال | Cloud Café" },
      { name: "description", content: "حسابات الدفع المعتمدة لكلاود كافيه ورفع إيصال التحويل." },
      { property: "og:title", content: "الدفع | Cloud Café" },
      { property: "og:description", content: "ادفع بالتحويل وارفع الإيصال للتأكيد." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PaymentPage,
});

const MAX = 5 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "application/pdf"];

function PaymentPage() {
  const { order } = Route.useSearch();
  const { branch, branchId } = useBranch();
  const { data: s = DEFAULT_SETTINGS } = useQuery(settingsQuery);
  const banks = useQuery(branchBanksQuery(branchId));
  const send = useServerFn(submitReceipt);
  const [bankId, setBankId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [prefill, setPrefill] = useState<{ n?: string; p?: string; name?: string; t?: number }>({});

  useEffect(() => {
    setBankId("");
  }, [branchId]);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("cloud-last-order");
      if (raw) {
        const v = JSON.parse(raw);
        if (!order || v.n === order) setPrefill(v);
      }
    } catch { /* ignore */ }
  }, [order]);

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("تم نسخ رقم الحساب");
    } catch {
      toast.error("تعذر النسخ");
    }
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (!validTransactionReference(normalizeTransactionReference(String(fd.get("transaction_reference") ?? ""))))
      return toast.error("يرجى إدخال رقم العملية كما يظهر في إشعار التحويل");
    if (!bankId) return toast.error("يرجى اختيار طريقة الدفع");
    if (!file) return toast.error("يرجى اختيار ملف الإيصال");
    if (!TYPES.includes(file.type)) return toast.error("نوع الملف غير مسموح. المسموح: JPG, PNG, PDF");
    if (file.size > MAX) return toast.error("حجم الملف يتجاوز 5 ميجابايت");
    if (!/^CLD-\d+$/i.test(String(fd.get("order_number")).trim())) return toast.error("رقم الطلب غير صحيح");
    const tok = localStorage.getItem(`cld-token-${String(fd.get("order_number")).trim().toUpperCase()}`);
    if (!tok) return toast.error("لا يمكن رفع الإيصال إلا من الجهاز الذي أُرسل منه الطلب");
    fd.set("token", tok);
    fd.set("bank_account_id", bankId);
    fd.set("file", file);
    setBusy(true);
    try {
      const res = await send({ data: fd });
      if (!res.ok) return toast.error(res.error);
      toast.success("تم رفع الإيصال بنجاح");
      setDone(true);
    } catch {
      toast.error("تعذر إرسال الإيصال، تحقق من البيانات وحاول مجدداً");
    } finally {
      setBusy(false);
    }
  }

  const orderNumber = order ?? prefill.n ?? "";

  return (
    <>
      <PageHero eyebrow={branch?.name ?? "الدفع الآمن"} title="الدفع ورفع الإيصال">
        {orderNumber ? (
          <>رقم طلبك: <strong dir="ltr" className="font-latin text-deep">{orderNumber}</strong>{prefill.t ? <> — المبلغ: <strong className="text-coffee">{formatPrice(prefill.t, s.currency)}</strong></> : null}</>
        ) : (
          "حوّل قيمة طلبك إلى أحد الحسابات أدناه ثم ارفع الإيصال للتأكيد."
        )}
      </PageHero>

      <section className="container-site py-12">
        <SectionTitle eyebrow="الخطوة 1" title="اختر حساب التحويل" />
        {banks.isLoading ? (
          <div className="flex justify-center py-10"><Loader2 className="animate-spin text-sky" /></div>
        ) : (banks.data ?? []).length === 0 ? (
          <EmptyState title="لم تتم إضافة حسابات الدفع لهذا الفرع بعد" icon={<Landmark className="h-6 w-6" />}>
            يرجى التواصل مع الفرع على <span dir="ltr">{branch?.phone || s.phone}</span> لمعرفة طريقة الدفع.
          </EmptyState>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {(banks.data ?? []).map((b) => (
              <button
                type="button"
                key={b.id}
                onClick={() => setBankId(b.id)}
                className={cn(
                  "rounded-3xl border-2 bg-card p-6 text-right shadow-soft transition",
                  bankId === b.id ? "border-sky ring-4 ring-sky/20" : "border-transparent hover:border-border",
                )}
              >
                <div className="flex items-center gap-3">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sky-soft text-deep"><Landmark className="h-5 w-5" /></div>
                  <h3 className="text-lg font-semibold text-deep">{b.bank_name}</h3>
                </div>
                <dl className="mt-4 space-y-2 text-sm">
                  {b.account_name && <div className="flex justify-between gap-2"><dt className="text-muted-foreground">اسم الحساب</dt><dd>{b.account_name}</dd></div>}
                  {b.account_number && (
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-muted-foreground">رقم الحساب</dt>
                      <dd className="flex items-center gap-2">
                        <span dir="ltr" className="font-mono font-semibold">{b.account_number}</span>
                      </dd>
                    </div>
                  )}
                  {b.mobile_money && <div className="flex justify-between gap-2"><dt className="text-muted-foreground">رقم المحفظة</dt><dd dir="ltr" className="font-mono">{b.mobile_money}</dd></div>}
                </dl>
                {b.instructions && <p className="mt-3 rounded-xl bg-muted p-3 text-xs text-muted-foreground">{b.instructions}</p>}
                {(b.account_number || b.mobile_money) && (
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => { e.stopPropagation(); copy(b.account_number || b.mobile_money); }}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); copy(b.account_number || b.mobile_money); } }}
                    className="mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-secondary px-4 text-sm font-semibold text-deep hover:bg-sky-soft"
                  >
                    <Copy className="h-4 w-4" /> نسخ رقم الحساب
                  </span>
                )}
              </button>
            ))}
          </div>
        )}

        <div className="mt-16">
          <SectionTitle eyebrow="الخطوة 2" title="ارفع إيصال التحويل" />
          {done ? (
            <div className="rounded-3xl border border-success/30 bg-success/10 p-10 text-center animate-rise">
              <CheckCircle2 className="mx-auto h-12 w-12 text-success" />
              <p className="mt-4 text-lg font-semibold text-deep">تم استلام الإيصال، وسيتم مراجعته من إدارة الفرع.</p>
              <Button asChild className="mt-6"><Link to="/track">تتبع حالة الطلب</Link></Button>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="grid gap-5 rounded-3xl border border-border bg-card p-6 shadow-soft md:grid-cols-2 md:p-8" noValidate>
              <div className="space-y-2"><Label>رقم الطلب</Label><Input name="order_number" defaultValue={orderNumber} key={orderNumber} dir="ltr" className="h-12 font-latin" placeholder="CLD-...." required /></div>
              <div className="space-y-2"><Label>الاسم</Label><Input name="payer_name" defaultValue={prefill.name} key={prefill.name} className="h-12" maxLength={80} required /></div>
              <div className="space-y-2"><Label>رقم الهاتف</Label><Input name="phone" defaultValue={prefill.p} key={prefill.p} dir="ltr" inputMode="tel" className="h-12" maxLength={20} required /></div>
              <div className="space-y-2"><Label>المبلغ المحوّل</Label><Input name="amount" defaultValue={prefill.t} key={String(prefill.t)} type="number" min="1" step="0.01" inputMode="decimal" className="h-12" required /></div>
              <div className="space-y-2 md:col-span-2"><Label htmlFor="transaction_reference">رقم العملية / إشعار التحويل</Label><Input id="transaction_reference" name="transaction_reference" dir="ltr" maxLength={100} className="h-12" required /></div>
              <div className="space-y-2 md:col-span-2">
                <Label>طريقة الدفع</Label>
                <p className="text-sm text-muted-foreground">
                  {bankId ? banks.data?.find((b) => b.id === bankId)?.bank_name : "اختر الحساب من الخطوة 1"}
                </p>
              </div>
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-sky/50 bg-sky-soft/40 p-8 text-center transition hover:bg-sky-soft md:col-span-2">
                <Upload className="h-8 w-8 text-sky" />
                <span className="font-semibold text-deep">{file ? file.name : "اضغط لاختيار ملف الإيصال"}</span>
                <span className="text-xs text-muted-foreground">JPG, JPEG, PNG, PDF — حتى 5 ميجابايت</span>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                  className="sr-only"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </label>
              <Button type="submit" size="lg" className="md:col-span-2" disabled={busy}>
                {busy && <Loader2 className="animate-spin" />} إرسال الإيصال للتأكيد
              </Button>
              <p className="text-center text-xs text-muted-foreground md:col-span-2">يُحفظ الإيصال بشكل خاص وآمن ولا يطّلع عليه إلا إدارة الكافيه.</p>
            </form>
          )}
        </div>
      </section>
    </>
  );
}
