import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import {
  Building2,
  Loader2,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Clock,
  Check,
  X,
  Copy,
  Palette,
  RotateCcw,
  Trash2,
  ImagePlus,
  QrCode,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  listBranches,
  createBranch,
  updateBranch,
  toggleBranchActive,
  toggleBranchOrders,
  copyMenuFromMain,
  assignBranchManager,
  getBranchDeleteInfo,
  deleteBranch,
} from "@/lib/branches.functions";
import { AdminCard, F, uploadMedia } from "./shared";
import { BranchQRModal } from "./BranchQRModal";

const DEFAULT_COLORS = {
  primary: "#74BEE8",
  deep: "#1E3A5F",
  accent: "#8A5A3B",
  bg: "#F4FAFE",
};

interface BranchRow {
  id: string;
  name: string;
  code: string;
  address: string;
  phone: string;
  whatsapp: string;
  opening_hours: string;
  manager_user_id: string | null;
  is_main: boolean;
  is_active: boolean;
  orders_enabled?: boolean;
  theme_primary?: string | null;
  theme_deep?: string | null;
  theme_accent?: string | null;
  theme_bg?: string | null;
  hero_image_url?: string | null;
}

type ThemeForm = {
  theme_primary: string | null;
  theme_deep: string | null;
  theme_accent: string | null;
  theme_bg: string | null;
  hero_image_url: string | null;
};

function BranchColorEditor({
  value,
  onChange,
  previewName,
}: {
  value: ThemeForm;
  onChange: (next: ThemeForm) => void;
  previewName: string;
}) {
  const [uploading, setUploading] = useState(false);
  const hasCustomColors = Boolean(
    value.theme_primary || value.theme_deep || value.theme_accent || value.theme_bg,
  );
  const p = value.theme_primary || DEFAULT_COLORS.primary;
  const d = value.theme_deep || DEFAULT_COLORS.deep;
  const a = value.theme_accent || DEFAULT_COLORS.accent;
  const bg = value.theme_bg || DEFAULT_COLORS.bg;

  async function handleHeroUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadMedia(file, "branches");
      onChange({ ...value, hero_image_url: url });
      toast.success("تم رفع صورة غلاف الفرع");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذر رفع الصورة");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-4 rounded-2xl border border-border/70 bg-muted/30 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-deep">
          <Palette className="h-4 w-4 text-sky" />
          ألوان وهوية الفرع (اختياري)
        </div>
        {hasCustomColors && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() =>
              onChange({
                ...value,
                theme_primary: null,
                theme_deep: null,
                theme_accent: null,
                theme_bg: null,
              })
            }
            className="gap-1.5 text-xs"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            استعادة ألوان كلاود الافتراضية
          </Button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs">
          <span>اللون الأساسي</span>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] text-muted-foreground" dir="ltr">
              {value.theme_primary ?? "افتراضي"}
            </span>
            <input
              type="color"
              value={p}
              onChange={(e) => onChange({ ...value, theme_primary: e.target.value.toUpperCase() })}
              className="h-7 w-9 cursor-pointer rounded border border-border bg-transparent p-0"
              aria-label="اللون الأساسي للفرع"
            />
          </div>
        </label>

        <label className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs">
          <span>اللون الداكن</span>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] text-muted-foreground" dir="ltr">
              {value.theme_deep ?? "افتراضي"}
            </span>
            <input
              type="color"
              value={d}
              onChange={(e) => onChange({ ...value, theme_deep: e.target.value.toUpperCase() })}
              className="h-7 w-9 cursor-pointer rounded border border-border bg-transparent p-0"
              aria-label="اللون الداكن للفرع"
            />
          </div>
        </label>

        <label className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs">
          <span>لون اللمسة</span>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] text-muted-foreground" dir="ltr">
              {value.theme_accent ?? "افتراضي"}
            </span>
            <input
              type="color"
              value={a}
              onChange={(e) => onChange({ ...value, theme_accent: e.target.value.toUpperCase() })}
              className="h-7 w-9 cursor-pointer rounded border border-border bg-transparent p-0"
              aria-label="لون اللمسة للفرع"
            />
          </div>
        </label>

        <label className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs">
          <span>لون الخلفية</span>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] text-muted-foreground" dir="ltr">
              {value.theme_bg ?? "افتراضي"}
            </span>
            <input
              type="color"
              value={bg}
              onChange={(e) => onChange({ ...value, theme_bg: e.target.value.toUpperCase() })}
              className="h-7 w-9 cursor-pointer rounded border border-border bg-transparent p-0"
              aria-label="لون خلفية الفرع"
            />
          </div>
        </label>
      </div>

      <div className="space-y-2 rounded-xl border border-border bg-card p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-deep">
            <ImagePlus className="h-4 w-4 text-sky" />
            صورة غلاف الصفحة الرئيسية للفرع (اختياري)
          </div>
          <div className="flex items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted">
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ImagePlus className="h-3.5 w-3.5" />
              )}
              {value.hero_image_url ? "تغيير الصورة" : "رفع صورة"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleHeroUpload}
                disabled={uploading}
                className="hidden"
              />
            </label>
            {value.hero_image_url && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onChange({ ...value, hero_image_url: null })}
                className="gap-1 text-xs text-destructive hover:text-destructive"
              >
                <X className="h-3.5 w-3.5" />
                إزالة
              </Button>
            )}
          </div>
        </div>
        {value.hero_image_url ? (
          <img
            src={value.hero_image_url}
            alt={`غلاف ${previewName || "الفرع"}`}
            className="h-28 w-full rounded-lg border border-border object-cover"
          />
        ) : (
          <p className="text-[11px] text-muted-foreground">
            تُستخدم صورة الغلاف الرئيسية الافتراضية لـ Cloud Café عند عدم رفع صورة مخصصة.
          </p>
        )}
      </div>

      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border px-3 py-2.5"
        style={{ backgroundColor: bg }}
      >
        <div className="flex items-center gap-2">
          <span className="h-4 w-4 rounded-full border border-border" style={{ backgroundColor: p }} />
          <span className="h-4 w-4 rounded-full border border-border" style={{ backgroundColor: d }} />
          <span className="h-4 w-4 rounded-full border border-border" style={{ backgroundColor: a }} />
          <span className="h-4 w-4 rounded-full border border-border" style={{ backgroundColor: bg }} />
          <span className="text-xs font-semibold" style={{ color: d }}>
            معاينة: {previewName || "اسم الفرع"}
          </span>
        </div>
        <span
          className="rounded-full px-3 py-1 text-[11px] font-medium text-primary-foreground"
          style={{ backgroundColor: d }}
        >
          زر تجريبي
        </span>
      </div>
    </div>
  );
}

export function AdminBranches() {
  const qc = useQueryClient();
  const fetchBranches = useServerFn(listBranches);
  const addBranch = useServerFn(createBranch);
  const saveBranch = useServerFn(updateBranch);
  const setActive = useServerFn(toggleBranchActive);
  const setOrders = useServerFn(toggleBranchOrders);
  const copyMenu = useServerFn(copyMenuFromMain);
  const setManager = useServerFn(assignBranchManager);
  const fetchDeleteInfo = useServerFn(getBranchDeleteInfo);
  const removeBranch = useServerFn(deleteBranch);

  const [newForm, setNewForm] = useState({
    name: "",
    code: "",
    address: "",
    phone: "",
    whatsapp: "",
    opening_hours: "",
    copy_menu: true,
    theme_primary: null as string | null,
    theme_deep: null as string | null,
    theme_accent: null as string | null,
    theme_bg: null as string | null,
    hero_image_url: null as string | null,
  });
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    address: "",
    phone: "",
    whatsapp: "",
    opening_hours: "",
    theme_primary: null as string | null,
    theme_deep: null as string | null,
    theme_accent: null as string | null,
    theme_bg: null as string | null,
    hero_image_url: null as string | null,
  });
  const [savingId, setSavingId] = useState<string | null>(null);
  const [copyingId, setCopyingId] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<BranchRow | null>(null);
  const [deleteInfo, setDeleteInfo] = useState<{ orders: number; staff: number; products: number } | null>(null);
  const [loadingDeleteInfo, setLoadingDeleteInfo] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [qrTarget, setQrTarget] = useState<BranchRow | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "branches"],
    queryFn: () => fetchBranches(),
  });

  const isOwner = data?.isOwner ?? false;
  const isBranchManager = data?.isBranchManager ?? false;
  const branches: BranchRow[] = (data?.branches ?? []) as BranchRow[];

  const { data: staffList = [] } = useQuery({
    queryKey: ["admin", "staff-for-branches"],
    enabled: isOwner,
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("staff")
        .select("user_id, display_name, email, branch_id, is_active")
        .eq("is_active", true)
        .order("created_at");
      if (error) throw error;
      return rows ?? [];
    },
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newForm.name.trim() || !newForm.code.trim()) {
      return toast.error("يرجى إدخال اسم الفرع ورمزه");
    }
    setCreating(true);
    try {
      const res = await addBranch({ data: newForm });
      if (!res.ok) return toast.error(res.error);
      toast.success(newForm.copy_menu ? "تم إضافة الفرع ونسخ المنيو من الفرع الرئيسي" : "تم إضافة الفرع بنجاح");
      setNewForm({
        name: "",
        code: "",
        address: "",
        phone: "",
        whatsapp: "",
        opening_hours: "",
        copy_menu: true,
        theme_primary: null,
        theme_deep: null,
        theme_accent: null,
        theme_bg: null,
        hero_image_url: null,
      });
      qc.invalidateQueries({ queryKey: ["admin", "branches"] });
      qc.invalidateQueries({ queryKey: ["public", "branches"] });
    } catch {
      toast.error("تعذر إنشاء الفرع");
    } finally {
      setCreating(false);
    }
  }

  async function handleCopyMenu(branchId: string) {
    setCopyingId(branchId);
    try {
      const res = await copyMenu({ data: { branch_id: branchId } });
      if (!res.ok) return toast.error(res.error);
      toast.success(`تم نسخ المنيو بنجاح (${res.result?.categories ?? 0} تصنيف، ${res.result?.products ?? 0} منتج، ${res.result?.options ?? 0} خيار)`);
    } catch {
      toast.error("تعذر نسخ المنيو");
    } finally {
      setCopyingId(null);
    }
  }

  function startEdit(b: BranchRow) {
    setEditingId(b.id);
    setEditForm({
      name: b.name,
      address: b.address,
      phone: b.phone,
      whatsapp: b.whatsapp,
      opening_hours: b.opening_hours,
      theme_primary: b.theme_primary ?? null,
      theme_deep: b.theme_deep ?? null,
      theme_accent: b.theme_accent ?? null,
      theme_bg: b.theme_bg ?? null,
      hero_image_url: b.hero_image_url ?? null,
    });
  }

  async function handleSaveEdit(id: string) {
    setSavingId(id);
    try {
      const res = await saveBranch({ data: { id, ...editForm } });
      if (!res.ok) return toast.error(res.error);
      toast.success("تم حفظ بيانات وهوية الفرع");
      setEditingId(null);
      qc.invalidateQueries({ queryKey: ["admin", "branches"] });
      qc.invalidateQueries({ queryKey: ["public", "branches"] });
    } catch {
      toast.error("تعذر حفظ التعديلات");
    } finally {
      setSavingId(null);
    }
  }

  async function handleToggle(b: BranchRow, next: boolean) {
    try {
      const res = await setActive({ data: { id: b.id, is_active: next } });
      if (!res.ok) return toast.error(res.error);
      toast.success(next ? "تم تفعيل الفرع" : "تم إيقاف الفرع");
      qc.invalidateQueries({ queryKey: ["admin", "branches"] });
      qc.invalidateQueries({ queryKey: ["public", "branches"] });
    } catch {
      toast.error("تعذر تغيير حالة الفرع");
    }
  }

  async function handleToggleOrders(b: BranchRow, next: boolean) {
    try {
      const res = await setOrders({ data: { id: b.id, orders_enabled: next } });
      if (!res.ok) return toast.error(res.error);
      toast.success(next ? `تم فتح استقبال الطلبات لفرع ${b.name}` : `تم إيقاف استقبال الطلبات لفرع ${b.name}`);
      qc.invalidateQueries({ queryKey: ["admin", "branches"] });
      qc.invalidateQueries({ queryKey: ["public", "branches"] });
    } catch {
      toast.error("تعذر تغيير حالة الطلبات");
    }
  }

  async function handleAssignManager(branchId: string, val: string) {
    try {
      const manager_user_id = val === "__none__" ? null : val;
      const res = await setManager({ data: { branch_id: branchId, manager_user_id } });
      if (!res.ok) return toast.error(res.error);
      toast.success(manager_user_id ? "تم تعيين مدير الفرع" : "تم إزالة مدير الفرع");
      qc.invalidateQueries({ queryKey: ["admin", "branches"] });
      qc.invalidateQueries({ queryKey: ["admin", "staff"] });
      qc.invalidateQueries({ queryKey: ["admin", "staff-for-branches"] });
    } catch {
      toast.error("تعذر تعيين مدير الفرع");
    }
  }

  async function openDeleteModal(b: BranchRow) {
    setDeleteTarget(b);
    setDeleteInfo(null);
    setLoadingDeleteInfo(true);
    try {
      const res = await fetchDeleteInfo({ data: { id: b.id } });
      if (!res.ok) {
        toast.error(res.error);
        setDeleteTarget(null);
        return;
      }
      setDeleteInfo({ orders: res.orders, staff: res.staff, products: res.products });
    } catch {
      toast.error("تعذر فحص ارتباطات الفرع");
      setDeleteTarget(null);
    } finally {
      setLoadingDeleteInfo(false);
    }
  }

  async function confirmDeleteBranch() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await removeBranch({ data: { id: deleteTarget.id } });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`تم حذف فرع ${deleteTarget.name}`);
      setDeleteTarget(null);
      setDeleteInfo(null);
      qc.invalidateQueries({ queryKey: ["admin", "branches"] });
      qc.invalidateQueries({ queryKey: ["public", "branches"] });
    } catch {
      toast.error("تعذر حذف الفرع");
    } finally {
      setDeleting(false);
    }
  }

  const canConfirmDelete = Boolean(deleteInfo && deleteInfo.orders === 0 && deleteInfo.staff === 0);

  return (
    <div className="space-y-6">
      {isOwner && (
        <AdminCard title="إضافة فرع جديد">
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              <F label="اسم الفرع">
                <Input
                  placeholder="مثال: فرع الخرطوم"
                  value={newForm.name}
                  onChange={(e) => setNewForm((f) => ({ ...f, name: e.target.value }))}
                  required
                />
              </F>
              <F label="رمز الفرع (إنجليزي بدون مسافات)">
                <Input
                  placeholder="مثال: KRT01"
                  dir="ltr"
                  value={newForm.code}
                  onChange={(e) => setNewForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                  required
                />
              </F>
              <F label="رقم الهاتف">
                <Input
                  placeholder="+249 ..."
                  dir="ltr"
                  value={newForm.phone}
                  onChange={(e) => setNewForm((f) => ({ ...f, phone: e.target.value }))}
                />
              </F>
              <F label="رقم واتساب">
                <Input
                  placeholder="+249 ..."
                  dir="ltr"
                  value={newForm.whatsapp}
                  onChange={(e) => setNewForm((f) => ({ ...f, whatsapp: e.target.value }))}
                />
              </F>
              <F label="ساعات العمل">
                <Input
                  placeholder="10:00 ص - 10:00 م"
                  value={newForm.opening_hours}
                  onChange={(e) => setNewForm((f) => ({ ...f, opening_hours: e.target.value }))}
                />
              </F>
              <F label="العنوان">
                <Input
                  placeholder="العنوان الكامل للفرع"
                  value={newForm.address}
                  onChange={(e) => setNewForm((f) => ({ ...f, address: e.target.value }))}
                />
              </F>
            </div>

            <BranchColorEditor
              value={{
                theme_primary: newForm.theme_primary,
                theme_deep: newForm.theme_deep,
                theme_accent: newForm.theme_accent,
                theme_bg: newForm.theme_bg,
                hero_image_url: newForm.hero_image_url,
              }}
              onChange={(next) => setNewForm((f) => ({ ...f, ...next }))}
              previewName={newForm.name}
            />

            <label className="flex items-center gap-3 text-sm font-medium cursor-pointer select-none">
              <Switch
                checked={newForm.copy_menu}
                onCheckedChange={(v) => setNewForm((f) => ({ ...f, copy_menu: v }))}
              />
              <span>نسخ المنيو (التصنيفات والمنتجات والأسعار) من الفرع الرئيسي تلقائياً</span>
            </label>
            <Button type="submit" disabled={creating} className="gap-2">
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              إضافة الفرع
            </Button>
          </form>
        </AdminCard>
      )}

      <AdminCard title={isOwner ? `الفروع (${branches.length})` : "بيانات فرعك"}>
        {isLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="animate-spin text-muted-foreground" />
          </div>
        ) : branches.length === 0 ? (
          <p className="py-6 text-center text-muted-foreground">لا توجد فروع مسجلة.</p>
        ) : (
          <div className="space-y-4">
            {branches.map((b) => {
              const isEditing = editingId === b.id;
              const canEdit = isOwner || isBranchManager;
              const ordersOn = b.orders_enabled !== false;
              const p = b.theme_primary || DEFAULT_COLORS.primary;
              const d = b.theme_deep || DEFAULT_COLORS.deep;
              const a = b.theme_accent || DEFAULT_COLORS.accent;
              const bg = b.theme_bg || DEFAULT_COLORS.bg;
              const hasCustomTheme = Boolean(b.theme_primary || b.theme_deep || b.theme_accent || b.theme_bg);
              return (
                <div key={b.id} className="rounded-2xl border border-border bg-card p-4 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-primary-foreground"
                        style={{ backgroundColor: d }}
                      >
                        <Building2 className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-deep">{b.name}</h3>
                          <Badge variant="outline" className="font-latin text-xs" dir="ltr">
                            {b.code}
                          </Badge>
                          {b.is_main && <Badge className="text-xs">الفرع الرئيسي</Badge>}
                          <Badge variant={b.is_active ? "secondary" : "destructive"} className="text-xs">
                            {b.is_active ? "مفعّل" : "موقوف"}
                          </Badge>
                          <Badge variant={ordersOn ? "outline" : "destructive"} className="text-xs">
                            {ordersOn ? "يستقبل الطلبات" : "الطلبات متوقفة"}
                          </Badge>
                          <span className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground">
                            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: p }} />
                            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: d }} />
                            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: a }} />
                            <span className="h-2.5 w-2.5 rounded-full border border-border" style={{ backgroundColor: bg }} />
                            {hasCustomTheme ? "ألوان مخصصة" : "الألوان الافتراضية"}
                            {b.hero_image_url ? " • غلاف مخصص" : ""}
                          </span>
                        </div>
                        <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                          {b.address && (
                            <p className="flex items-center gap-1.5">
                              <MapPin className="h-3.5 w-3.5 shrink-0" /> {b.address}
                            </p>
                          )}
                          {b.phone && (
                            <p className="flex items-center gap-1.5" dir="ltr">
                              <Phone className="h-3.5 w-3.5 shrink-0" /> {b.phone}
                            </p>
                          )}
                          {b.opening_hours && (
                            <p className="flex items-center gap-1.5">
                              <Clock className="h-3.5 w-3.5 shrink-0" /> {b.opening_hours}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      {canEdit && (
                        <label className="flex items-center gap-2 text-xs cursor-pointer select-none">
                          استقبال الطلبات
                          <Switch checked={ordersOn} onCheckedChange={(v) => handleToggleOrders(b, v)} />
                        </label>
                      )}
                      {isOwner && !b.is_main && (
                        <label className="flex items-center gap-2 text-xs cursor-pointer select-none">
                          مفعّل
                          <Switch checked={b.is_active} onCheckedChange={(v) => handleToggle(b, v)} />
                        </label>
                      )}
                      {isOwner && !b.is_main && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={copyingId === b.id}
                          onClick={() => handleCopyMenu(b.id)}
                          className="gap-1.5"
                        >
                          {copyingId === b.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Copy className="h-3.5 w-3.5" />}
                          نسخ المنيو
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setQrTarget(b)}
                        className="gap-1.5"
                      >
                        <QrCode className="h-3.5 w-3.5" /> QR الفرع
                      </Button>
                      {canEdit && !isEditing && (
                        <Button variant="outline" size="sm" onClick={() => startEdit(b)} className="gap-1.5">
                          <Pencil className="h-3.5 w-3.5" /> تعديل
                        </Button>
                      )}
                      {isOwner && !b.is_main && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openDeleteModal(b)}
                          className="gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> حذف الفرع
                        </Button>
                      )}
                    </div>
                  </div>

                  {isOwner && (
                    <div className="pt-3 border-t border-border/50 flex flex-wrap items-center gap-3">
                      <span className="text-xs font-medium text-muted-foreground">مدير الفرع:</span>
                      <Select
                        value={b.manager_user_id ?? "__none__"}
                        onValueChange={(v) => handleAssignManager(b.id, v)}
                      >
                        <SelectTrigger className="w-60 max-w-full">
                          <SelectValue placeholder="اختر مدير الفرع" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">بدون مدير معيّن</SelectItem>
                          {staffList.map((st) => (
                            <SelectItem key={st.user_id} value={st.user_id}>
                              {st.display_name || st.email}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {isEditing && (
                    <div className="pt-3 border-t border-border/50 space-y-4">
                      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                        <F label="اسم الفرع">
                          <Input value={editForm.name} onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))} />
                        </F>
                        <F label="رقم الهاتف">
                          <Input dir="ltr" value={editForm.phone} onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))} />
                        </F>
                        <F label="رقم واتساب">
                          <Input dir="ltr" value={editForm.whatsapp} onChange={(e) => setEditForm((f) => ({ ...f, whatsapp: e.target.value }))} />
                        </F>
                        <F label="ساعات العمل">
                          <Input value={editForm.opening_hours} onChange={(e) => setEditForm((f) => ({ ...f, opening_hours: e.target.value }))} />
                        </F>
                        <F label="العنوان">
                          <Input value={editForm.address} onChange={(e) => setEditForm((f) => ({ ...f, address: e.target.value }))} />
                        </F>
                      </div>

                      <BranchColorEditor
                        value={{
                          theme_primary: editForm.theme_primary,
                          theme_deep: editForm.theme_deep,
                          theme_accent: editForm.theme_accent,
                          theme_bg: editForm.theme_bg,
                          hero_image_url: editForm.hero_image_url,
                        }}
                        onChange={(next) => setEditForm((f) => ({ ...f, ...next }))}
                        previewName={editForm.name}
                      />

                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => handleSaveEdit(b.id)} disabled={savingId === b.id} className="gap-1.5">
                          {savingId === b.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                          حفظ
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setEditingId(null)} className="gap-1.5">
                          <X className="h-3.5 w-3.5" /> إلغاء
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </AdminCard>

      {deleteTarget && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-foreground/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-4 rounded-3xl border border-border bg-card p-6 shadow-float">
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-deep">تأكيد حذف الفرع</h3>
              <p className="text-sm text-muted-foreground">
                هل أنت متأكد من حذف <span className="font-semibold text-foreground">{deleteTarget.name}</span>؟
              </p>
            </div>

            {loadingDeleteInfo ? (
              <div className="flex items-center justify-center gap-2 py-4 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                جاري فحص بيانات الفرع...
              </div>
            ) : deleteInfo ? (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2 rounded-2xl bg-muted/50 p-3 text-center text-xs">
                  <div>
                    <p className="text-base font-bold text-deep">{deleteInfo.orders}</p>
                    <p className="text-muted-foreground">طلبات</p>
                  </div>
                  <div>
                    <p className="text-base font-bold text-deep">{deleteInfo.staff}</p>
                    <p className="text-muted-foreground">موظفون</p>
                  </div>
                  <div>
                    <p className="text-base font-bold text-deep">{deleteInfo.products}</p>
                    <p className="text-muted-foreground">منتجات</p>
                  </div>
                </div>

                {canConfirmDelete ? (
                  <p className="text-xs leading-relaxed text-destructive">
                    سيُحذف الفرع نهائياً مع منتجاته وتصنيفاته وطاولاته وإعداداته ولا يمكن التراجع عن ذلك.
                  </p>
                ) : (
                  <p className="rounded-xl bg-destructive/10 p-3 text-xs leading-relaxed text-destructive">
                    لا يمكن حذف هذا الفرع لأن لديه طلبات أو موظفين مرتبطين به. لحماية البيانات، يمكنك إيقاف الفرع بدلاً من حذفه أو نقل الموظفين أولاً.
                  </p>
                )}
              </div>
            ) : null}

            <div className="flex gap-2 pt-1">
              <Button
                variant="destructive"
                className="flex-1 gap-1.5"
                disabled={!canConfirmDelete || deleting || loadingDeleteInfo}
                onClick={confirmDeleteBranch}
              >
                {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                حذف نهائي
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteInfo(null);
                }}
                disabled={deleting}
              >
                إلغاء
              </Button>
            </div>
          </div>
        </div>
      )}

      {qrTarget && <BranchQRModal branch={qrTarget} onClose={() => setQrTarget(null)} />}
    </div>
  );
}
