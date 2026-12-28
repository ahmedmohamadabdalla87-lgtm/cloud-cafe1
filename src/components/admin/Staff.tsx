
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, useEffect } from "react";
import { Loader2, Copy, Check, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
import {
  addStaff,
  updateStaff,
  deleteStaff,
  deleteMyAccount,
  getStaffInviteCode,
  updateStaffInviteCode,
} from "@/lib/staff.functions";
import { listBranches } from "@/lib/branches.functions";
import { ConfirmDelete } from "./ConfirmDelete";
import { AdminCard } from "./shared";

export const PERM_LABELS: Record<string, string> = {
  orders: "الطلبات",
  kitchen: "المطبخ والتحضير",
  payments: "المدفوعات والإيصالات",
  products: "المنتجات والتصنيفات",
  discounts: "الخصومات والكوبونات",
  banks: "الحسابات البنكية",
  content: "المعرض والتقييمات",
  settings: "معلومات الكافيه",
  staff: "الموظفون والصلاحيات",
  logs: "سجل النشاط",
};

type Perm = keyof typeof PERM_LABELS;

export const ROLES: Record<string, { label: string; perms: Perm[] }> = {
  branch_manager: {
    label: "مدير فرع",
    perms: ["orders", "kitchen", "payments", "staff"],
  },
  administrator: {
    label: "مدير عام",
    perms: ["orders", "kitchen", "payments", "products", "discounts", "banks", "content", "settings", "logs"],
  },
  kitchen_staff: {
    label: "طاقم المطبخ",
    perms: ["kitchen"],
  },
  order_manager: {
    label: "مدير الطلبات",
    perms: ["orders", "kitchen"],
  },
  product_manager: {
    label: "مدير المنتجات والخصومات",
    perms: ["products", "discounts"],
  },
  payment_manager: {
    label: "مدير المدفوعات",
    perms: ["payments", "orders"],
  },
  content_editor: {
    label: "محرر المحتوى",
    perms: ["content"],
  },
};

function PermPicker({ value, onChange }: { value: Perm[]; onChange: (v: Perm[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {Object.entries(PERM_LABELS).map(([k, l]) => {
        const on = value.includes(k);
        return (
          <button
            type="button"
            key={k}
            onClick={() => onChange(on ? value.filter((x) => x !== k) : [...value, k])}
            className={`rounded-full border px-3 py-1 text-xs transition font-medium ${
              on ? "border-deep bg-deep text-deep-foreground shadow-sm" : "border-border hover:bg-muted text-muted-foreground"
            }`}
          >
            {l}
          </button>
        );
      })}
    </div>
  );
}

export function AdminStaff({ selfId, isOwner = false }: { selfId: string; isOwner?: boolean }) {
  const qc = useQueryClient();
  const add = useServerFn(addStaff);
  const upd = useServerFn(updateStaff);
  const del = useServerFn(deleteStaff);
  const delMyAccount = useServerFn(deleteMyAccount);
  const getCode = useServerFn(getStaffInviteCode);
  const setCode = useServerFn(updateStaffInviteCode);
  const fetchBranches = useServerFn(listBranches);

  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [role, setRole] = useState("order_manager");
  const [branchId, setBranchId] = useState<string>("");
  const [perms, setPerms] = useState<Perm[]>(["orders", "kitchen"]);
  const [busy, setBusy] = useState(false);

  const [currentCode, setCurrentCode] = useState("");
  const [newCodeInput, setNewCodeInput] = useState("");
  const [codeBusy, setCodeBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const roleOptions = Object.entries(ROLES).filter(([k]) => isOwner || k !== "branch_manager");

  const { data: branchInfo } = useQuery({
    queryKey: ["admin", "branches"],
    queryFn: () => fetchBranches(),
  });
  const branches = (branchInfo?.branches ?? []) as { id: string; name: string; code: string; is_main: boolean }[];

  useEffect(() => {
    if (!branchId && branches.length > 0) {
      const def = branches.find((b) => b.is_main) ?? branches[0];
      if (def) setBranchId(def.id);
    }
  }, [branches, branchId]);

  useEffect(() => {
    if (!branchId) return;
    setCurrentCode("");
    setNewCodeInput("");
    getCode({ data: { branch_id: branchId } }).then((res) => {
      if (res?.ok) {
        setCurrentCode(res.code ?? "");
        setNewCodeInput(res.code ?? "");
      }
    }).catch(() => {});
  }, [branchId]);

  const { data = [], isLoading } = useQuery({
    queryKey: ["admin", "staff"],
    queryFn: async () => {
      const [s, p] = await Promise.all([
        supabase.from("staff").select("*").order("created_at"),
        supabase.from("staff_permissions").select("*"),
      ]);
      if (s.error) throw s.error;
      return (s.data ?? []).map((x: any) => ({
        ...x,
        perms: (p.data ?? []).filter((y) => y.user_id === x.user_id).map((y) => y.permission),
      }));
    },
  });

  const branchName = (id: string | null) => branches.find((b) => b.id === id)?.name ?? "غير محدد";

  async function handleSaveInviteCode() {
    if (!branchId) return toast.error("اختر الفرع أولاً");
    if (!newCodeInput.trim()) return toast.error("يرجى إدخال كود صحيح");
    setCodeBusy(true);
    try {
      const res = await setCode({ data: { branch_id: branchId, code: newCodeInput.trim() } });
      if (!res.ok) return toast.error(res.error || "تعذر حفظ الكود الجديد");
      setCurrentCode(res.code);
      toast.success(`تم تحديث كود انضمام الفرع إلى: ${res.code}`);
    } catch {
      toast.error("حدث خطأ أثناء حفظ كود الانضمام");
    } finally {
      setCodeBusy(false);
    }
  }

  function handleCopyCode() {
    navigator.clipboard.writeText(currentCode);
    setCopied(true);
    toast.success("تم نسخ كود الانضمام إلى الحافظة!");
    setTimeout(() => setCopied(false), 2000);
  }

  async function submit() {
    setBusy(true);
    try {
      const r = await add({
        data: {
          email,
          display_name: name,
          role,
          branch_id: branchId || null,
          job_title: jobTitle.trim() || null,
          permissions: perms as any,
        },
      });
      if (!r.ok) return toast.error(r.error);
      toast.success("تمت إضافة الموظف");
      setEmail("");
      setName("");
      setJobTitle("");
      qc.invalidateQueries({ queryKey: ["admin", "staff"] });
    } catch {
      toast.error("تعذر الإضافة");
    } finally {
      setBusy(false);
    }
  }

  async function save(
    user_id: string,
    is_active: boolean,
    r: string,
    p: string[],
    nextBranchId?: string | null,
    nextJobTitle?: string | null,
  ) {
    try {
      const res = await upd({
        data: {
          user_id,
          is_active,
          role: r,
          permissions: p as any,
          ...(isOwner && nextBranchId !== undefined ? { branch_id: nextBranchId } : {}),
          ...(nextJobTitle !== undefined ? { job_title: nextJobTitle } : {}),
        },
      });
      if (!res.ok) return toast.error(res.error);
      toast.success("تم حفظ التعديلات");
      qc.invalidateQueries({ queryKey: ["admin", "staff"] });
    } catch {
      toast.error("تعذر الحفظ");
    }
  }

  async function remove(user_id: string) {
    try {
      const res = await del({ data: { user_id } });
      if (!res.ok) return toast.error(res.error || "تعذر حذف الموظف");
      toast.success("تم حذف الموظف وحسابه نهائياً");
      qc.invalidateQueries({ queryKey: ["admin", "staff"] });
    } catch {
      toast.error("تعذر حذف الموظف");
    }
  }

  async function handleSelfDelete() {
    try {
      const res = await delMyAccount({});
      if (!res.ok) return toast.error(res.error || "تعذر حذف الحساب");
      toast.success("تم حذف حسابك نهائياً من النظام");
      await supabase.auth.signOut();
      window.location.href = "/admin";
    } catch {
      toast.error("حدث خطأ أثناء محاولة حذف الحساب");
    }
  }

  return (
    <div className="space-y-6">
      <AdminCard title="كود انضمام الموظفين (خاص بكل فرع)">
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground leading-relaxed">
            لكل فرع رمز تفعيل خاص به. عند إدخال الموظف الجديد للرمز أثناء إنشاء حسابه، يُربط تلقائياً بالفرع صاحب هذا الرمز.
          </p>
          {isOwner && branches.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground">اختر الفرع:</span>
              <Select value={branchId} onValueChange={setBranchId}>
                <SelectTrigger className="w-60 max-w-full bg-card">
                  <SelectValue placeholder="اختر الفرع" />
                </SelectTrigger>
                <SelectContent>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>{b.name} ({b.code})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-muted/40 p-4">
            <div>
              <span className="text-xs text-muted-foreground block mb-1">
                الكود الفعّال لـ {branchName(branchId)}:
              </span>
              <div className="flex items-center gap-2">
                <span className="font-latin text-xl font-bold tracking-widest text-deep bg-card px-4 py-1.5 rounded-xl border border-border shadow-sm">
                  {currentCode || "لم يُعيّن رمز لهذا الفرع؛ التسجيل فيه متوقف"}
                </span>
                <Button variant="outline" size="sm" onClick={handleCopyCode} disabled={!currentCode} className="h-9 gap-1.5">
                  {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                  {copied ? "تم النسخ" : "نسخ الكود"}
                </Button>
              </div>
            </div>
          </div>
          <div className="pt-2">
            <label className="text-xs font-semibold text-muted-foreground block mb-1.5">تغيير كود هذا الفرع إلى كود جديد:</label>
            <div className="flex flex-wrap items-center gap-2 max-w-md">
              <Input
                placeholder="مثال: KRT2026"
                value={newCodeInput}
                onChange={(e) => setNewCodeInput(e.target.value.toUpperCase())}
                className="h-11 font-latin text-base font-bold tracking-wider uppercase flex-1"
                dir="ltr"
              />
              <Button
                onClick={handleSaveInviteCode}
                disabled={codeBusy || !branchId || !newCodeInput.trim() || newCodeInput.trim() === currentCode}
                className="h-11 gap-1.5"
              >
                {codeBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                حفظ كود الفرع
              </Button>
            </div>
          </div>
        </div>
      </AdminCard>

      <AdminCard title="إضافة موظف يدوياً">
        <p className="mb-4 text-sm text-muted-foreground">
          يجب أن يكون الموظف قد أنشأ حساباً بهذا البريد من صفحة الإدارة أولاً. المالك يملك كل الصلاحيات على جميع الفروع دائماً.
        </p>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          <Input placeholder="البريد الإلكتروني" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input placeholder="الاسم (اختياري)" value={name} onChange={(e) => setName(e.target.value)} />
          <Input placeholder="المسمى الوظيفي (اختياري)" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
          <Select
            value={role}
            onValueChange={(v) => {
              setRole(v);
              setPerms(ROLES[v]?.perms ?? []);
            }}
          >
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {roleOptions.map(([k, v]) => (
                <SelectItem key={k} value={k}>{v.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {isOwner && branches.length > 0 && (
            <Select value={branchId} onValueChange={setBranchId}>
              <SelectTrigger><SelectValue placeholder="اختر الفرع" /></SelectTrigger>
              <SelectContent>
                {branches.map((b) => (
                  <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
        <div className="mt-4">
          <label className="mb-2 block text-xs font-semibold text-muted-foreground">الصلاحيات الممنوحة:</label>
          <PermPicker value={perms} onChange={setPerms} />
        </div>
        <Button className="mt-4" onClick={submit} disabled={busy || !email}>
          {busy && <Loader2 className="animate-spin ml-2" />} إضافة موظف
        </Button>
      </AdminCard>

      <AdminCard title={`الموظفون (${data.length})`}>
        {isLoading ? (
          <div className="py-8 flex justify-center"><Loader2 className="animate-spin text-muted-foreground" /></div>
        ) : data.length === 0 ? (
          <p className="py-6 text-center text-muted-foreground">لا يوجد موظفون مسجلون بعد.</p>
        ) : (
          <div className="space-y-3">
            {data.map((s: any) => {
              const isSelf = s.user_id === selfId;
              return (
                <div key={s.user_id} className="space-y-3 rounded-2xl border border-border p-4 bg-card">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold">{s.display_name || s.email}</p>
                        {isSelf && <Badge variant="secondary" className="text-xs">حسابك الحالي</Badge>}
                        <Badge variant="outline" className="text-xs">{branchName(s.branch_id)}</Badge>
                        {s.job_title && <Badge variant="outline" className="text-xs">{s.job_title}</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground" dir="ltr">{s.email}</p>
                    </div>

                    {isSelf ? (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="outline" size="sm" className="text-destructive border-destructive/30 hover:bg-destructive/10 h-9 text-xs gap-1.5 font-medium">
                            <Trash2 className="h-4 w-4" /> حذف حسابي نهائياً
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent dir="rtl">
                          <AlertDialogHeader>
                            <AlertDialogTitle>تأكيد حذف حسابك نهائياً</AlertDialogTitle>
                            <AlertDialogDescription>
                              تحذير: سيتم حذف حسابك وصلاحياتك نهائياً من لوحة الإدارة ونظام المصادقة.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter className="gap-2">
                            <AlertDialogCancel>إلغاء</AlertDialogCancel>
                            <AlertDialogAction onClick={handleSelfDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                              نعم، احذف حسابي
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    ) : (
                      <div className="flex flex-wrap items-center gap-3">
                        {isOwner && branches.length > 0 && (
                          <Select
                            value={s.branch_id ?? ""}
                            onValueChange={(v) => save(s.user_id, s.is_active, s.role, s.perms, v, s.job_title)}
                          >
                            <SelectTrigger className="w-40"><SelectValue placeholder="الفرع" /></SelectTrigger>
                            <SelectContent>
                              {branches.map((b) => (
                                <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                        <Select
                          value={s.role}
                          onValueChange={(v) => save(s.user_id, s.is_active, v, ROLES[v]?.perms ?? s.perms, s.branch_id, s.job_title)}
                        >
                          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {roleOptions.map(([k, v]) => (
                              <SelectItem key={k} value={k}>{v.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                          مفعّل
                          <Switch checked={s.is_active} onCheckedChange={(v) => save(s.user_id, v, s.role, s.perms, s.branch_id, s.job_title)} />
                        </label>
                        <ConfirmDelete label="حذف الموظف نهائياً" onConfirm={() => remove(s.user_id)} />
                      </div>
                    )}
                  </div>

                  {!isSelf && (
                    <div className="pt-2 border-t border-border/50">
                      <PermPicker value={s.perms as Perm[]} onChange={(p) => save(s.user_id, s.is_active, s.role, p, s.branch_id, s.job_title)} />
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
