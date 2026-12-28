import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Building2, Loader2, MapPin, Pencil, Phone, Plus, Clock, Check, X, Copy } from "lucide-react";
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
} from "@/lib/branches.functions";
import { AdminCard, F } from "./shared";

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

  const [newForm, setNewForm] = useState({
    name: "",
    code: "",
    address: "",
    phone: "",
    whatsapp: "",
    opening_hours: "",
    copy_menu: true,
  });
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    address: "",
    phone: "",
    whatsapp: "",
    opening_hours: "",
  });
  const [savingId, setSavingId] = useState<string | null>(null);
  const [copyingId, setCopyingId] = useState<string | null>(null);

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
      setNewForm({ name: "", code: "", address: "", phone: "", whatsapp: "", opening_hours: "", copy_menu: true });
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
      toast.success(`تم نسخ المنيو بنجاح (${res.result?.categories ?? 0} تصنيف، ${res.result?.products ?? 0} منتج)`);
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
    });
  }

  async function handleSaveEdit(id: string) {
    setSavingId(id);
    try {
      const res = await saveBranch({ data: { id, ...editForm } });
      if (!res.ok) return toast.error(res.error);
      toast.success("تم حفظ بيانات الفرع");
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
              return (
                <div key={b.id} className="rounded-2xl border border-border bg-card p-4 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-muted text-deep">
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
                      {canEdit && !isEditing && (
                        <Button variant="outline" size="sm" onClick={() => startEdit(b)} className="gap-1.5">
                          <Pencil className="h-3.5 w-3.5" /> تعديل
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
                    <div className="pt-3 border-t border-border/50 space-y-3">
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
    </div>
  );
}
