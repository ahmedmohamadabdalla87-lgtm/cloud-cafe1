import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Loader2, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { Settings } from "@/lib/site";
import { AdminCard, F, uploadMedia } from "./shared";
import logoAsset from "@/assets/cloud-logo.png";
import { useServerFn } from "@tanstack/react-start";
import { autoCleanup } from "@/lib/staff.functions";

type Key = keyof Settings;
const GROUPS: { title: string; fields: { k: Key; l: string; area?: boolean; ltr?: boolean; num?: boolean }[] }[] = [
  { title: "الهوية", fields: [{ k: "name", l: "اسم الكافيه (إنجليزي)", ltr: true }, { k: "name_ar", l: "الاسم بالعربية" }] },
  {
    title: "نصوص الموقع",
    fields: [
      { k: "hero_title", l: "عنوان الواجهة" },
      { k: "hero_description", l: "وصف الواجهة", area: true },
      { k: "about_text", l: "نص «عن كلاود»", area: true },
      { k: "description", l: "وصف مختصر", area: true },
      { k: "opening_hours", l: "ساعات العمل" },
    ],
  },
  {
    title: "التواصل والموقع",
    fields: [
      { k: "phone", l: "رقم الهاتف", ltr: true },
      { k: "whatsapp", l: "رقم واتساب (اتركه فارغاً لاستخدام رقم الهاتف)", ltr: true },
      { k: "address", l: "العنوان" },
      { k: "plus_code", l: "رمز الموقع (Plus Code)", ltr: true },
      { k: "maps_url", l: "رابط Google Maps", ltr: true },
    ],
  },
  { title: "التقييم المعروض", fields: [{ k: "rating", l: "التقييم من 5", num: true }, { k: "reviews_count", l: "عدد التقييمات", num: true }] },
  {
    title: "روابط التواصل الاجتماعي",
    fields: [{ k: "instagram", l: "Instagram", ltr: true }, { k: "facebook", l: "Facebook", ltr: true }, { k: "tiktok", l: "TikTok", ltr: true }],
  },
  { title: "العملة", fields: [{ k: "currency", l: "رمز العملة (مثال: SDG)", ltr: true }] },
];

export function AdminSettings() {
  const qc = useQueryClient();
  const cleanup = useServerFn(autoCleanup);
  const [cleaning, setCleaning] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("cafe_settings").select("*").eq("id", 1).single();
      if (error) throw error;
      return data;
    },
  });
  const [s, setS] = useState<Settings | null>(null);
  const [busy, setBusy] = useState(false);
  const [togglingOrders, setTogglingOrders] = useState(false);
  useEffect(() => { if (data) setS(data); }, [data]);

  if (isLoading || !s) return <Loader2 className="mx-auto animate-spin text-sky" />;

  async function save() {
    if (!s) return;
    const rating = Number(s.rating);
    if (!(rating >= 0 && rating <= 5)) return toast.error("التقييم يجب أن يكون بين 0 و 5");
    setBusy(true);
    const { id: _id, updated_at: _u, orders_enabled: _orders, ...rest } = s;
    const { error } = await supabase.from("cafe_settings").update({ ...rest, rating, reviews_count: Number(s.reviews_count) }).eq("id", 1);
    setBusy(false);
    if (error) return toast.error("تعذر حفظ الإعدادات");
    toast.success("تم حفظ الإعدادات");
    qc.invalidateQueries({ queryKey: ["settings"] });
    qc.invalidateQueries({ queryKey: ["admin", "settings"] });
  }

  async function toggleOrders(enabled: boolean) {
    if (!s || togglingOrders) return;
    setTogglingOrders(true);
    try {
      const { data: updated, error } = await supabase.from("cafe_settings")
        .update({ orders_enabled: enabled }).eq("id", 1).select("orders_enabled").single();
      if (error || !updated) throw error ?? new Error("تعذر تغيير استقبال الطلبات");
      setS((current) => current ? { ...current, orders_enabled: updated.orders_enabled } : current);
      toast.success(enabled ? "تم تشغيل استقبال الطلبات" : "تم إيقاف استقبال الطلبات الجديدة");
      qc.invalidateQueries({ queryKey: ["settings"] });
      qc.invalidateQueries({ queryKey: ["admin", "settings"] });
    } catch {
      toast.error("تعذر تغيير استقبال الطلبات، حاول مرة أخرى");
    } finally {
      setTogglingOrders(false);
    }
  }

  async function handleCleanup() {
    if (!confirm("هل تريد تنظيف الطلبات والإيصالات المكتملة أو الملغاة التي مر عليها أكثر من 30 يوماً؟")) return;
    setCleaning(true);
    try {
      const res = await cleanup();
      toast.success(`تم التنظيف بنجاح: تم حذف ${res.removed} طلبات قديمة مع ملفاتها`);
      qc.invalidateQueries({ queryKey: ["admin", "orders"] });
    } catch {
      toast.error("تعذر تنفيذ التنظيف");
    } finally {
      setCleaning(false);
    }
  }

  return (
    <div className="space-y-6">
      <AdminCard title="استقبال الطلبات">
        <div className="flex items-center justify-between gap-4">
          <label htmlFor="orders-enabled" className="text-sm font-semibold">
            {s.orders_enabled ? "استقبال الطلبات مفعّل" : "استقبال الطلبات متوقف"}
          </label>
          <div className="flex shrink-0 items-center gap-3">
            {togglingOrders && <Loader2 className="h-4 w-4 animate-spin text-sky" />}
            <Switch id="orders-enabled" aria-label="استقبال الطلبات" checked={s.orders_enabled}
              disabled={togglingOrders} onCheckedChange={toggleOrders} />
          </div>
        </div>
      </AdminCard>
      <AdminCard title="شعار الكافيه">
        <div className="flex flex-wrap items-center gap-4">
          <img src={s.logo_url || logoAsset} alt="" className="h-20 w-20 rounded-full border border-border bg-cloud object-contain" />
          <label className="cursor-pointer rounded-full border border-border px-4 py-2 text-sm hover:bg-secondary">
            رفع شعار جديد
            <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={async (e) => {
              const file = e.target.files?.[0]; if (!file) return;
              try { const url = await uploadMedia(file, "logo"); setS({ ...s, logo_url: url }); toast.success("تم رفع الشعار، اضغط حفظ الإعدادات"); }
              catch (err) { toast.error(err instanceof Error ? err.message : "تعذر رفع الشعار"); }
            }} />
          </label>
          {s.logo_url && <Button variant="outline" onClick={() => setS({ ...s, logo_url: null })}>استعادة الشعار الافتراضي</Button>}
        </div>
      </AdminCard>

      {GROUPS.map((g) => (
        <AdminCard key={g.title} title={g.title}>
          <div className="grid gap-4 md:grid-cols-2">
            {g.fields.map((f) => (
              <div key={f.k} className={f.area ? "md:col-span-2" : ""}>
                <F label={f.l}>
                  {f.area ? (
                    <Textarea rows={4} value={String(s[f.k] ?? "")} onChange={(e) => setS({ ...s, [f.k]: e.target.value })} />
                  ) : (
                    <Input
                      dir={f.ltr ? "ltr" : undefined}
                      type={f.num ? "number" : "text"}
                      step={f.k === "rating" ? "0.1" : undefined}
                      value={String(s[f.k] ?? "")}
                      onChange={(e) => setS({ ...s, [f.k]: e.target.value })}
                    />
                  )}
                </F>
              </div>
            ))}
          </div>
        </AdminCard>
      ))}

      {/* صيانة وتنظيف البيانات القديمة */}
      <AdminCard title="صيانة وتخزين البيانات">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold">تنظيف الطلبات القديمة</p>
            <p className="text-xs text-muted-foreground">
              حذف الطلبات المكتملة والملغاة مع إيصالات التحويل التابعة لها التي مر عليها أكثر من 30 يوماً لتوفير مساحة التخزين.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={handleCleanup}
            disabled={cleaning}
            className="shrink-0 gap-2 text-destructive hover:bg-destructive/10"
          >
            {cleaning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            بدء التنظيف الآن
          </Button>
        </div>
      </AdminCard>

      <div className="sticky bottom-4 flex justify-end">
        <Button size="lg" onClick={save} disabled={busy} className="shadow-float">
          {busy ? <Loader2 className="animate-spin" /> : <Save />} حفظ الإعدادات
        </Button>
      </div>
    </div>
  );
}
