import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Ban, CheckCircle2, Eye, EyeOff, ImagePlus, Loader2, Pencil, Plus, Star, StarOff, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ImagePlaceholder } from "@/components/site/ui";
import { formatPrice, type Category, type Product } from "@/lib/site";
import { AdminCard, F, uploadMedia } from "./shared";
import { ConfirmDelete } from "./ConfirmDelete";
import { BranchPicker } from "./BranchPicker";

function useAdminCategories(branchId: string) {
  return useQuery({
    queryKey: ["admin", "categories", branchId],
    enabled: !!branchId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("categories")
        .select("*")
        .eq("branch_id", branchId)
        .order("sort_order");
      if (error) throw error;
      return data;
    },
  });
}

export function AdminProducts() {
  const qc = useQueryClient();
  const [branchId, setBranchId] = useState("");
  const cats = useAdminCategories(branchId);
  const { data = [], isLoading } = useQuery({
    queryKey: ["admin", "products", branchId],
    enabled: !!branchId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("branch_id", branchId)
        .order("sort_order")
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });
  const [editing, setEditing] = useState<Partial<Product> | null>(null);
  const [q, setQ] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [bulkUpdating, setBulkUpdating] = useState(false);

  const opts = useQuery({
    queryKey: ["admin", "options", branchId],
    enabled: !!branchId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("product_options")
        .select("*")
        .eq("branch_id", branchId)
        .order("sort_order");
      if (error) throw error;
      return data;
    },
  });
  const needle = q.trim().toLowerCase();
  const shown = needle ? data.filter((p) => `${p.name} ${p.description}`.toLowerCase().includes(needle)) : data;

  const existingIds = new Set(data.map((p) => p.id));
  const validSelectedIds = selectedIds.filter((id) => existingIds.has(id));
  const selectedSet = new Set(validSelectedIds);
  const allShownSelected = shown.length > 0 && shown.every((p) => selectedSet.has(p.id));
  const someShownSelected = shown.some((p) => selectedSet.has(p.id));

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin"] });
    qc.invalidateQueries({ queryKey: ["products"] });
    qc.invalidateQueries({ queryKey: ["options"] });
  };

  function toggleSelect(id: string, checked: boolean) {
    setSelectedIds((prev) => {
      if (checked) return prev.includes(id) ? prev : [...prev, id];
      return prev.filter((x) => x !== id);
    });
  }

  function toggleSelectAll(checked: boolean) {
    const shownIds = shown.map((p) => p.id);
    setSelectedIds((prev) => {
      if (checked) return Array.from(new Set([...prev, ...shownIds]));
      const drop = new Set(shownIds);
      return prev.filter((id) => !drop.has(id));
    });
  }

  async function toggle(p: Product, field: "is_active" | "is_popular" | "is_available", v: boolean) {
    const { error } = await supabase.from("products").update({ [field]: v } as { is_active?: boolean }).eq("id", p.id);
    if (error) return toast.error("تعذر التحديث");
    refresh();
  }

  async function del(id: string) {
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) return toast.error("تعذر الحذف");
    setSelectedIds((prev) => prev.filter((x) => x !== id));
    toast.success("تم حذف المنتج");
    refresh();
  }

  async function bulkDelete() {
    if (!branchId || validSelectedIds.length === 0) return;
    setBulkDeleting(true);
    const { error } = await supabase
      .from("products")
      .delete()
      .eq("branch_id", branchId)
      .in("id", validSelectedIds);
    setBulkDeleting(false);
    if (error) return toast.error("تعذر حذف المنتجات المحددة");
    const count = validSelectedIds.length;
    setSelectedIds([]);
    toast.success(`تم حذف ${count} ${count === 1 ? "منتج" : count === 2 ? "منتجين" : "منتجات"}`);
    refresh();
  }
    async function bulkUpdate(
    field: "is_active" | "is_available" | "is_popular",
    value: boolean,
    label: string,
  ) {
    if (!branchId || validSelectedIds.length === 0) return;
    setBulkUpdating(true);
    const { error } = await supabase
      .from("products")
      .update({ [field]: value } as { is_active?: boolean })
      .eq("branch_id", branchId)
      .in("id", validSelectedIds);
    setBulkUpdating(false);
    if (error) return toast.error("تعذر تحديث المنتجات المحددة");
    const count = validSelectedIds.length;
    toast.success(`${label}: ${count} ${count === 1 ? "منتج" : count === 2 ? "منتجين" : "منتجات"}`);
    refresh();
  }

  return (
    <AdminCard
      title={`المنتجات (${data.length})`}
      action={
        <Button disabled={!branchId} onClick={() => setEditing({ is_active: true, is_available: true, is_popular: false })}>
          <Plus /> إضافة منتج
        </Button>
      }
    >
      <BranchPicker
        value={branchId}
        onChange={(id) => {
          setBranchId(id);
          setEditing(null);
          setSelectedIds([]);
        }}
      />
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث عن منتج..." className="mb-4 h-11" />

      {branchId && !isLoading && shown.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-muted/40 px-4 py-2.5">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-deep">
            <Checkbox
              checked={allShownSelected ? true : someShownSelected ? "indeterminate" : false}
              onCheckedChange={(v) => toggleSelectAll(v === true)}
              aria-label="تحديد جميع المنتجات الظاهرة"
            />
            <span>تحديد الكل ({shown.length})</span>
          </label>

                    {validSelectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-deep">
                تم تحديد {validSelectedIds.length}
              </span>

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs"
                disabled={bulkDeleting || bulkUpdating}
                onClick={() => bulkUpdate("is_active", true, "تم إظهار")}
              >
                <Eye className="h-3.5 w-3.5" />
                إظهار
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs"
                disabled={bulkDeleting || bulkUpdating}
                onClick={() => bulkUpdate("is_active", false, "تم إخفاء")}
              >
                <EyeOff className="h-3.5 w-3.5" />
                إخفاء
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs"
                disabled={bulkDeleting || bulkUpdating}
                onClick={() => bulkUpdate("is_available", true, "تم تعيين متوفر")}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                متوفر
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs"
                disabled={bulkDeleting || bulkUpdating}
                onClick={() => bulkUpdate("is_available", false, "تم تعيين غير متوفر")}
              >
                <Ban className="h-3.5 w-3.5" />
                غير متوفر
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs"
                disabled={bulkDeleting || bulkUpdating}
                onClick={() => bulkUpdate("is_popular", true, "تم تمييز")}
              >
                <Star className="h-3.5 w-3.5" />
                مميزة
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs"
                disabled={bulkDeleting || bulkUpdating}
                onClick={() => bulkUpdate("is_popular", false, "تم إلغاء تمييز")}
              >
                <StarOff className="h-3.5 w-3.5" />
                إلغاء التمييز
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="gap-1.5 text-xs"
                onClick={() => setSelectedIds([])}
                disabled={bulkDeleting || bulkUpdating}
              >
                <X className="h-3.5 w-3.5" />
                إلغاء التحديد
              </Button>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    className="gap-1.5"
                    disabled={bulkDeleting || bulkUpdating}
                  >
                    {bulkDeleting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    حذف المحدّد ({validSelectedIds.length})
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent dir="rtl">
                  <AlertDialogHeader>
                    <AlertDialogTitle>تأكيد حذف المنتجات المحددة</AlertDialogTitle>
                    <AlertDialogDescription>
                      سيتم حذف {validSelectedIds.length}{" "}
                      {validSelectedIds.length === 1 ? "منتج" : validSelectedIds.length === 2 ? "منتجين" : "منتجات"} نهائياً من هذا الفرع فقط. لا يمكن التراجع عن هذا الإجراء.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter className="gap-2">
                    <AlertDialogCancel>إلغاء</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={bulkDelete}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                      حذف المحدّد
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          )}
        </div>
      )}


      {!branchId || isLoading ? (
        <Loader2 className="mx-auto animate-spin text-sky" />
      ) : data.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">لم تتم إضافة منتجات لهذا الفرع بعد. أضف أول منتج بالاسم والسعر الحقيقيين.</p>
      ) : shown.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">لا توجد منتجات مطابقة لبحثك</p>
      ) : (
        <div className="grid gap-3">
          {shown.map((p) => {
            const po = (opts.data ?? []).filter((o) => o.product_id === p.id);
            const isSelected = selectedSet.has(p.id);
            return (
              <div
                key={p.id}
                className={`grid gap-3 rounded-2xl border p-3 transition md:grid-cols-[auto_64px_1fr_auto] md:items-center ${
                  isSelected ? "border-sky bg-sky/5" : "border-border"
                }`}
              >
                <div className="flex items-center gap-3 md:contents">
                  <Checkbox
                    checked={isSelected}
                    onCheckedChange={(v) => toggleSelect(p.id, v === true)}
                    aria-label={`تحديد ${p.name}`}
                  />
                  {p.image_url ? <img src={p.image_url} alt="" className="h-16 w-16 rounded-xl object-cover" /> : <ImagePlaceholder label="" className="h-16 w-16" />}
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-deep">
                    {p.name}{" "}
                    <span className="text-sm font-normal text-coffee">
                      · {po.length ? po.map((o) => `${o.name} ${formatPrice(o.price)}`).join(" / ") : formatPrice(p.price)}
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground">{cats.data?.find((c) => c.id === p.category_id)?.name ?? "بدون تصنيف"}</p>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <label className="flex items-center gap-1.5"><Switch checked={p.is_active} onCheckedChange={(v) => toggle(p, "is_active", v)} /> ظاهر</label>
                  <label className="flex items-center gap-1.5"><Switch checked={p.is_available} onCheckedChange={(v) => toggle(p, "is_available", v)} /> متوفر</label>
                  <label className="flex items-center gap-1.5"><Switch checked={p.is_popular} onCheckedChange={(v) => toggle(p, "is_popular", v)} /> مميز</label>
                  <Button size="icon" variant="ghost" onClick={() => setEditing(p)} aria-label="تعديل"><Pencil /></Button>
                  <ConfirmDelete onConfirm={() => del(p.id)} />
                </div>
              </div>
            );
          })}
        </div>
      )}
      {editing && branchId && (
        <ProductDialog
          branchId={branchId}
          initial={editing}
          initialOptions={(opts.data ?? []).filter((o) => o.product_id === editing.id).map((o) => ({ id: o.id, name: o.name, price: String(o.price) }))}
          categories={cats.data ?? []}
          onClose={() => setEditing(null)}
          onSaved={refresh}
        />
      )}
    </AdminCard>
  );
}

type OptRow = { id?: string; name: string; price: string };

function ProductDialog({
  branchId,
  initial,
  initialOptions,
  categories,
  onClose,
  onSaved,
}: {
  branchId: string;
  initial: Partial<Product>;
  initialOptions: OptRow[];
  categories: Category[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [p, setP] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [hasSizes, setHasSizes] = useState(initialOptions.length > 0);
  const [options, setOptions] = useState<OptRow[]>(initialOptions.length ? initialOptions : [{ name: "", price: "" }]);

  async function onImage(file?: File) {
    if (!file) return;
    setBusy(true);
    try {
      setP((x) => ({ ...x, image_url: null }));
      const url = await uploadMedia(file, "products");
      setP((x) => ({ ...x, image_url: url }));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "تعذر رفع الصورة");
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!p.name?.trim()) return toast.error("اسم المنتج مطلوب");
    let price = Number(p.price);
    const clean = options.map((o) => ({ ...o, name: o.name.trim(), n: Number(o.price) }));
    if (hasSizes) {
      if (clean.length === 0 || clean.some((o) => !o.name || o.price === "" || !Number.isFinite(o.n) || o.n < 0))
        return toast.error("أدخل اسم وسعر صحيح لكل حجم");
      price = Math.min(...clean.map((o) => o.n));
    } else if (!Number.isFinite(price) || price < 0 || String(p.price ?? "") === "") {
      return toast.error("السعر غير صحيح");
    }
    setBusy(true);
    const baseRow = {
      name: p.name.trim(),
      description: p.description?.trim() ?? "",
      price,
      category_id: p.category_id ?? null,
      image_url: p.image_url ?? null,
      is_active: p.is_active ?? true,
      is_available: p.is_available ?? true,
      is_popular: p.is_popular ?? false,
      sort_order: Number(p.sort_order ?? 0),
    };
    const res = p.id
      ? await supabase.from("products").update(baseRow).eq("id", p.id).select("id").single()
      : await supabase.from("products").insert({ ...baseRow, branch_id: branchId }).select("id").single();
    if (res.error || !res.data) {
      setBusy(false);
      return toast.error("تعذر الحفظ");
    }
    const pid = res.data.id;
    const keep = hasSizes ? clean.filter((o) => o.id).map((o) => o.id!) : [];
    const removed = initialOptions.filter((o) => o.id && !keep.includes(o.id)).map((o) => o.id!);
    if (removed.length) await supabase.from("product_options").delete().in("id", removed);
    if (hasSizes) {
      for (const [i, o] of clean.entries()) {
        const r = { product_id: pid, name: o.name, price: o.n, sort_order: i };
        const { error } = o.id
          ? await supabase.from("product_options").update(r).eq("id", o.id)
          : await supabase.from("product_options").insert({ ...r, branch_id: branchId });
        if (error) {
          setBusy(false);
          return toast.error("تعذر حفظ الأحجام");
        }
      }
    }
    setBusy(false);
    toast.success("تم حفظ المنتج");
    onSaved();
    onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{p.id ? "تعديل منتج" : "إضافة منتج"}</DialogTitle></DialogHeader>
        <div className="grid gap-4">
          <F label="اسم المنتج"><Input value={p.name ?? ""} onChange={(e) => setP({ ...p, name: e.target.value })} maxLength={100} /></F>
          <F label="الوصف بالعربية"><Textarea value={p.description ?? ""} onChange={(e) => setP({ ...p, description: e.target.value })} maxLength={500} /></F>
          <label className="flex items-center gap-2 text-sm"><Switch checked={hasSizes} onCheckedChange={setHasSizes} /> للمنتج أحجام أو خيارات بأسعار مختلفة</label>
          {hasSizes ? (
            <div className="space-y-2 rounded-2xl border border-border p-3">
              {options.map((o, i) => (
                <div key={i} className="flex gap-2">
                  <Input placeholder="الحجم (مثلاً: صغير)" value={o.name} maxLength={40} onChange={(e) => setOptions(options.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} />
                  <Input placeholder="السعر" type="number" min="0" step="0.01" className="w-32" value={o.price} onChange={(e) => setOptions(options.map((x, j) => j === i ? { ...x, price: e.target.value } : x))} />
                  <Button size="icon" variant="ghost" aria-label="حذف الحجم" onClick={() => setOptions(options.filter((_, j) => j !== i))}><Trash2 /></Button>
                </div>
              ))}
              <Button size="sm" variant="outline" onClick={() => setOptions([...options, { name: "", price: "" }])}><Plus /> إضافة حجم</Button>
            </div>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            {!hasSizes && <F label="السعر"><Input type="number" min="0" step="0.01" value={p.price ?? ""} onChange={(e) => setP({ ...p, price: e.target.value as unknown as number })} /></F>}
            <F label="الترتيب"><Input type="number" value={p.sort_order ?? 0} onChange={(e) => setP({ ...p, sort_order: Number(e.target.value) })} /></F>
          </div>
          <F label="التصنيف">
            <Select value={p.category_id ?? "none"} onValueChange={(v) => setP({ ...p, category_id: v === "none" ? null : v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">بدون تصنيف</SelectItem>
                {categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </F>
          <F label="صورة المنتج">
            <div className="flex items-center gap-3">
              {p.image_url ? <img src={p.image_url} alt="" className="h-16 w-16 rounded-xl object-cover" /> : <ImagePlaceholder label="" className="h-16 w-16" />}
              <Input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => onImage(e.target.files?.[0])} />
            </div>
          </F>
          <div className="flex flex-wrap gap-5 text-sm">
            <label className="flex items-center gap-2"><Switch checked={p.is_active ?? true} onCheckedChange={(v) => setP({ ...p, is_active: v })} /> ظاهر في القائمة</label>
            <label className="flex items-center gap-2"><Switch checked={p.is_available ?? true} onCheckedChange={(v) => setP({ ...p, is_available: v })} /> متوفر</label>
            <label className="flex items-center gap-2"><Switch checked={p.is_popular ?? false} onCheckedChange={(v) => setP({ ...p, is_popular: v })} /> مميز</label>
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>إلغاء</Button>
          <Button onClick={save} disabled={busy}>{busy && <Loader2 className="animate-spin" />} حفظ</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AdminCategories() {
  const qc = useQueryClient();
  const [branchId, setBranchId] = useState("");
  const { data = [], isLoading } = useAdminCategories(branchId);
  const [name, setName] = useState("");
  const [nameEn, setNameEn] = useState("");
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin"] });
    qc.invalidateQueries({ queryKey: ["categories"] });
  };

  async function add() {
    if (!branchId || !name.trim()) return;
    const { error } = await supabase.from("categories").insert({
      name: name.trim(),
      name_en: nameEn.trim() || null,
      sort_order: data.length + 1,
      branch_id: branchId,
    });
    if (error) return toast.error("تعذر الإضافة");
    setName("");
    setNameEn("");
    toast.success("تمت إضافة التصنيف");
    refresh();
  }
  async function update(c: Category, patch: Partial<Category>) {
    const { error } = await supabase.from("categories").update(patch).eq("id", c.id);
    if (error) return toast.error("تعذر التحديث");
    refresh();
  }
  async function onImage(c: Category, file?: File) {
    if (!file) return;
    try {
      const url = await uploadMedia(file, "categories");
      await update(c, { image_url: url });
      toast.success("تم رفع صورة التصنيف");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "تعذر رفع الصورة");
    }
  }
  async function del(id: string) {
    const { error } = await supabase.from("categories").delete().eq("id", id);
    if (error) return toast.error("تعذر الحذف");
    refresh();
  }

  return (
    <AdminCard title="التصنيفات">
      <BranchPicker value={branchId} onChange={setBranchId} />
      <div className="mb-5 flex flex-wrap gap-2">
        <Input placeholder="الاسم بالعربية" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
        <Input placeholder="الاسم بالإنجليزية (اختياري)" value={nameEn} onChange={(e) => setNameEn(e.target.value)} maxLength={60} className="font-latin" dir="ltr" />
        <Button disabled={!branchId} onClick={add}><Plus /> إضافة</Button>
      </div>
      {!branchId || isLoading ? (
        <Loader2 className="mx-auto animate-spin text-sky" />
      ) : data.length === 0 ? (
        <p className="py-8 text-center text-muted-foreground">لا توجد تصنيفات لهذا الفرع بعد.</p>
      ) : (
        <div className="space-y-2">
          {data.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-border p-3">
              {c.image_url ? <img src={c.image_url} alt="" className="h-14 w-14 rounded-xl object-cover" /> : <ImagePlaceholder label="" className="h-14 w-14" />}
              <div className="flex flex-col gap-1">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-sky/40 px-3 py-1.5 text-xs font-semibold text-sky transition hover:bg-sky/10">
                  <ImagePlus className="h-3.5 w-3.5" />
                  {c.image_url ? "تغيير الأيقونة" : "إضافة صورة أيقونية"}
                  <Input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { onImage(c, e.target.files?.[0]); e.target.value = ""; }} />
                </label>
                {c.image_url && (
                  <button type="button" onClick={() => update(c, { image_url: null })} className="text-xs text-muted-foreground underline-offset-2 hover:text-destructive hover:underline">
                    إزالة الصورة
                  </button>
                )}
              </div>
              <Input defaultValue={c.name} className="max-w-xs flex-1" placeholder="الاسم بالعربية" onBlur={(e) => e.target.value.trim() && e.target.value !== c.name && update(c, { name: e.target.value.trim() })} />
              <Input defaultValue={c.name_en ?? ""} className="max-w-xs flex-1 font-latin" dir="ltr" placeholder="English name" onBlur={(e) => { const v = e.target.value.trim(); if (v !== (c.name_en ?? "")) update(c, { name_en: v || null }); }} />
              <Input type="number" defaultValue={c.sort_order} className="w-20" onBlur={(e) => Number(e.target.value) !== c.sort_order && update(c, { sort_order: Number(e.target.value) })} />
              <label className="flex items-center gap-2 text-sm"><Switch checked={c.is_active} onCheckedChange={(v) => update(c, { is_active: v })} /> مفعّل</label>
              <ConfirmDelete onConfirm={() => del(c.id)} />
            </div>
          ))}
        </div>
      )}
    </AdminCard>
  );
}

export { Trash2 };
