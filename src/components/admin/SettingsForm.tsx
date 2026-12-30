import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Loader2, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { BranchSettings, Settings } from "@/lib/site";
import { AdminCard, F, uploadMedia } from "./shared";
import { BranchPicker, useAdminBranch } from "./BranchPicker";
import logoAsset from "@/assets/cloud-logo.png";
import { useServerFn } from "@tanstack/react-start";
import { autoCleanup } from "@/lib/staff.functions";

type BranchKey = Exclude<keyof BranchSettings, "branch_id" | "updated_at">;
const BRANCH_GROUPS: {
  title: string;
  fields: { k: BranchKey; l: string; area?: boolean; ltr?: boolean; num?: boolean; placeholder?: string }[];
}[] = [
  {
    title: "نصوص الفرع",
    fields: [
      { k: "hero_title", l: "عنوان الواجهة" },
      { k: "hero_description", l: "وصف الواجهة", area: true },
      { k: "about_text", l: "نص «عن الفرع»", area: true },
      { k: "description", l: "وصف مختصر", area: true },
    ],
  },
  {
    title: "التواصل والموقع للفرع",
    fields: [
      { k: "whatsapp", l: "رقم واتساب الفرع (اتركه فارغاً لاستخدام هاتف الفرع)", ltr: true },
      { k: "plus_code", l: "رمز الموقع (Plus Code)", ltr: true },
      { k: "maps_url", l: "رابط Google Maps", ltr: true },
    ],
  },
  {
    title: "التقييم المعروض للفرع",
    fields: [
      { k: "rating", l: "التقييم من 5 (مثال: 4.5)", num: true },
      { k: "reviews_count", l: "عدد التقييمات", num: true },
    ],
  },
  {
    title: "روابط التواصل الاجتماعي للفرع",
    fields: [
      { k: "instagram", l: "Instagram", ltr: true },
      { k: "facebook", l: "Facebook", ltr: true },
      { k: "tiktok", l: "TikTok", ltr: true },
    ],
  },
  {
    title: "العملة",
    fields: [{ k: "currency", l: "رمز العملة (مثال: SDG)", ltr: true }],
  },
];

const emptyBranchForm = (branchId: string): BranchSettings => ({
  branch_id: branchId,
  hero_title: "",
  hero_description: "",
  about_text: "",
  description: "",
  plus_code: "",
  maps_url: "",
  instagram: "",
  facebook: "",
  tiktok: "",
  currency: "SDG",
  logo_url: null,
  rating: null,
  reviews_count: null,
  whatsapp: "",
});

export function AdminSettings() {
  const qc = useQueryClient();
  const cleanup = useServerFn(autoCleanup);
  const [branchId, setBranchId] = useState("");
  const { branches, isOwner } = useAdminBranch(branchId, setBranchId);
  const currentBranch = branches.find((b) => b.id === branchId);

  const [cleaning, setCleaning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [togglingOrders, setTogglingOrders] = useState(false);

  const { data: globalData } = useQuery({
    queryKey: ["admin", "settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("cafe_settings").select("*").eq("id", 1).single();
      if (error) throw error;
      return data as Settings;
    },
  });

  const { data: branchData, isLoading: loadingBranch } = useQuery({
    queryKey: ["admin", "branch-settings", branchId],
    enabled: !!branchId,
    queryFn: async () => {
      const { data, error } = await (supabase.from("branch_settings" as any) as any)
        .select("*")
        .eq("branch_id", branchId)
        .maybeSingle();
      if (error) throw error;
      return (data as BranchSettings | null) ?? emptyBranchForm(branchId);
    },
  });

  const [bs, setBs] = useState<BranchSettings | null>(null);
  const [globalOrdersEnabled, setGlobalOrdersEnabled] = useState<boolean>(true);

  useEffect(() => {
    if (globalData) setGlobalOrdersEnabled(globalData.orders_enabled);
  }, [globalData]);

  useEffect(() => {
    if (branchData) setBs(branchData);
    else if (branchId) setBs(emptyBranchForm(branchId));
  }, [branchData, branchId]);

  async function saveBranch() {
    if (!bs || !branchId) return;
    const rawRating = bs.rating === null || String(bs.rating).trim() === "" ? null : Number(bs.rating);
    if (rawRating !== null && (!(rawRating >= 0 && rawRating <= 5) || Number.isNaN(rawRating))) {
      return toast.error("التقييم يجب أن يكون بين 0 و 5");
    }
    const rawCount =
      bs.reviews_count === null || String(bs.reviews_count).trim() === ""
        ? null
        : Math.max(0, Math.round(Number(bs.reviews_count)));
    if (rawCount !== null && Number.isNaN(rawCount)) {
      return toast.error("عدد التقييمات غير صالح");
    }

    setBusy(true);
    const payload = {
      branch_id: branchId,
      hero_title: bs.hero_title ?? "",
      hero_description: bs.hero_description ?? "",
      about_text: bs.about_text ?? "",
      description: bs.description ?? "",
      plus_code: bs.plus_code ?? "",
      maps_url: bs.maps_url ?? "",
      instagram: bs.instagram ?? "",
      facebook: bs.facebook ?? "",
      tiktok: bs.tiktok ?? "",
      currency: bs.currency?.trim() || "SDG",
      logo_url: bs.logo_url || null,
      whatsapp: bs.whatsapp ?? "",
      rating: rawRating,
      reviews_count: rawCount,
      updated_at: new Date().toISOString(),
    };
    const { error } = await (supabase.from("branch_settings" as any) as any).upsert(payload, {
      onConflict: "branch_id",
    });
    setBusy(false);
    if (error) return toast.error("تعذر حفظ إعدادات الفرع");
    toast.success("تم حفظ إعدادات الفرع بنجاح");
    qc.invalidateQueries({ queryKey: ["branch-settings", branchId] });
    qc.invalidateQueries({ queryKey: ["admin", "branch-settings", branchId] });
  }

  async function toggleGlobalOrders(enabled: boolean) {
    if (togglingOrders) return;
    setTogglingOrders(true);
    try {
      const { data: updated, error } = await supabase
        .from("cafe_settings")
        .update({ orders_enabled: enabled })
        .eq("id", 1)
        .select("orders_enabled")
        .single();
      if (error || !updated) throw error ?? new Error("تعذر تغيير استقبال الطلبات");
      setGlobalOrdersEnabled(updated.orders_enabled);
      toast.success(enabled ? "تم تشغيل استقبال الطلبات العام" : "تم إيقاف استقبال الطلبات العام");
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
      <BranchPicker value={branchId} onChange={setBranchId} />

      <p className="rounded-2xl border border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
        هنا تعدّل نصوص الفرع وموقعه وتقييمه وروابطه بشكل مستقل عن بقية الفروع. لتعديل الاسم، العنوان، رقم الهاتف، ساعات العمل، الألوان أو صورة الغلاف استخدم قسم <strong>الفروع</strong>.
      </p>

      {isOwner && (
        <AdminCard title="استقبال الطلبات (إيقاف/تشغيل عام لكل الكافيه)">
          <div className="flex items-center justify-between gap-4">
            <label htmlFor="orders-enabled" className="text-sm font-semibold">
              {globalOrdersEnabled ? "استقبال الطلبات العام مفعّل" : "استقبال الطلبات العام متوقف"}
            </label>
            <div className="flex shrink-0 items-center gap-3">
              {togglingOrders && <Loader2 className="h-4 w-4 animate-spin text-sky" />}
              <Switch
                id="orders-enabled"
                aria-label="استقبال الطلبات"
                checked={globalOrdersEnabled}
                disabled={togglingOrders}
                onCheckedChange={toggleGlobalOrders}
              />
            </div>
          </div>
        </AdminCard>
      )}

      {!branchId || loadingBranch || !bs ? (
        <Loader2 className="mx-auto animate-spin text-sky" />
      ) : (
        <>
          <AdminCard title={`شعار ${currentBranch?.name ?? "الفرع"}`}>
            <div className="flex flex-wrap items-center gap-4">
              <img
                src={bs.logo_url || logoAsset}
                alt=""
                className="h-20 w-20 rounded-full border border-border bg-cloud object-contain"
              />
              <label className="cursor-pointer rounded-full border border-border px-4 py-2 text-sm hover:bg-secondary">
                رفع شعار للفرع
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const url = await uploadMedia(file, "logo");
                      setBs({ ...bs, logo_url: url });
                      toast.success("تم رفع الشعار، اضغط حفظ إعدادات الفرع");
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : "تعذر رفع الشعار");
                    }
                  }}
                />
              </label>
              {bs.logo_url && (
                <Button variant="outline" onClick={() => setBs({ ...bs, logo_url: null })}>
                  استعادة الشعار الافتراضي
                </Button>
              )}
            </div>
          </AdminCard>

          {BRANCH_GROUPS.map((g) => (
            <AdminCard key={g.title} title={g.title}>
              <div className="grid gap-4 md:grid-cols-2">
                {g.fields.map((f) => (
                  <div key={f.k} className={f.area ? "md:col-span-2" : ""}>
                    <F label={f.l}>
                      {f.area ? (
                        <Textarea
                          rows={4}
                          value={String(bs[f.k] ?? "")}
                          onChange={(e) => setBs({ ...bs, [f.k]: e.target.value })}
                        />
                      ) : (
                        <Input
                          dir={f.ltr ? "ltr" : undefined}
                          type={f.num ? "number" : "text"}
                          step={f.k === "rating" ? "0.1" : undefined}
                          placeholder={f.placeholder}
                          value={bs[f.k] === null || bs[f.k] === undefined ? "" : String(bs[f.k])}
                          onChange={(e) => setBs({ ...bs, [f.k]: e.target.value })}
                        />
                      )}
                    </F>
                  </div>
                ))}
              </div>
            </AdminCard>
          ))}

          <div className="sticky bottom-4 flex justify-end">
            <Button size="lg" onClick={saveBranch} disabled={busy} className="shadow-float">
              {busy ? <Loader2 className="animate-spin" /> : <Save />} حفظ إعدادات {currentBranch?.name ?? "الفرع"}
            </Button>
          </div>
        </>
      )}

      {isOwner && (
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
      )}
    </div>
  );
}
