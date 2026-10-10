import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { addStaff, updateStaff, deleteStaff } from "@/lib/staff.functions";
import { ConfirmDelete } from "./ConfirmDelete";
import { AdminCard } from "./shared";

export const PERM_LABELS: Record<string, string> = {
  orders: "الطلبات",
  payments: "المدفوعات والإيصالات",
  products: "المنتجات والتصنيفات",
  banks: "الحسابات البنكية",
  content: "المعرض والتقييمات",
  settings: "معلومات الكافيه",
  staff: "الموظفون",
  logs: "سجل النشاط",
};

type Perm = keyof typeof PERM_LABELS;

export const ROLES: Record<string, { label: string; perms: Perm[] }> = {
  administrator: {
    label: "مدير",
    perms: ["orders", "payments", "products", "banks", "content", "settings", "logs"],
  },
  product_manager: { label: "مدير المنتجات", perms: ["products"] },
  order_manager: { label: "مدير الطلبات", perms: ["orders"] },
  payment_manager: { label: "مدير المدفوعات", perms: ["payments", "orders"] },
  content_editor: { label: "محرر المحتوى", perms: ["content"] },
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
            className={`rounded-full border px-3 py-1 text-xs transition ${
              on ? "border-deep bg-deep text-deep-foreground" : "border-border hover:bg-muted"
            }`}
          >
            {l}
          </button>
        );
      })}
    </div>
  );
}

export function AdminStaff({ selfId }: { selfId: string }) {
  const qc = useQueryClient();
  const add = useServerFn(addStaff);
  const upd = useServerFn(updateStaff);
  const del = useServerFn(deleteStaff);

  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState("order_manager");
  const [perms, setPerms] = useState<Perm[]>(["orders"]);
  const [busy, setBusy] = useState(false);

  const { data = [], isLoading } = useQuery({
    queryKey: ["admin", "staff"],
    queryFn: async () => {
      const [s, p] = await Promise.all([
        supabase.from("staff").select("*").order("created_at"),
        supabase.from("staff_permissions").select("*"),
      ]);
      if (s.error) throw s.error;
      return (s.data ?? []).map((x) => ({
        ...x,
        perms: (p.data ?? []).filter((y) => y.user_id === x.user_id).map((y) => y.permission),
      }));
    },
  });

  async function submit() {
    setBusy(true);
    try {
      const r = await add({ data: { email, display_name: name, role, permissions: perms as any } });
      if (!r.ok) return toast.error(r.error);
      toast.success("تمت إضافة الموظف");
      setEmail("");
      setName("");
      qc.invalidateQueries({ queryKey: ["admin", "staff"] });
    } catch {
      toast.error("تعذر الإضافة");
    } finally {
      setBusy(false);
    }
  }

  async function save(user_id: string, is_active: boolean, r: string, p: string[]) {
    try {
      const res = await upd({ data: { user_id, is_active, role: r, permissions: p as any } });
      if (!res.ok) return toast.error(res.error);
      toast.success("تم الحفظ");
      qc.invalidateQueries({ queryKey: ["admin", "staff"] });
    } catch {
      toast.error("تعذر الحفظ");
    }
  }

  async function remove(user_id: string) {
    try {
      const res = await del({ data: { user_id } });
      if (!res.ok) return toast.error(res.error);
      toast.success("تم حذف الموظف بنجاح");
      qc.invalidateQueries({ queryKey: ["admin", "staff"] });
    } catch {
      toast.error("تعذر حذف الموظف");
    }
  }

  return (
    <div className="space-y-6">
      <AdminCard title="إضافة موظف">
        <p className="mb-4 text-sm text-muted-foreground">
          يجب أن يكون الموظف قد أنشأ حساباً بهذا البريد من صفحة الإدارة أولاً. المالك (حساب المدير الأول) يملك كل الصلاحيات دائماً.
        </p>
        <div className="grid gap-3 md:grid-cols-3">
          <Input
            placeholder="البريد الإلكتروني"
            dir="ltr"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            placeholder="الاسم (اختياري)"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Select
            value={role}
            onValueChange={(v) => {
              setRole(v);
              setPerms(ROLES[v]?.perms ?? []);
            }}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(ROLES).map(([k, v]) => (
                <SelectItem key={k} value={k}>
                  {v.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="mt-4">
          <PermPicker value={perms} onChange={setPerms} />
        </div>
        <Button className="mt-4" onClick={submit} disabled={busy || !email}>
          {busy && <Loader2 className="animate-spin" />} إضافة
        </Button>
      </AdminCard>

      <AdminCard title={`الموظفون (${data.length})`}>
        {isLoading ? (
          <Loader2 className="mx-auto animate-spin" />
        ) : data.length === 0 ? (
          <p className="py-6 text-center text-muted-foreground">لا يوجد موظفون بعد.</p>
        ) : (
          <div className="space-y-3">
            {data.map((s) => (
              <div key={s.user_id} className="space-y-3 rounded-2xl border border-border p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold">{s.display_name || s.email}</p>
                    <p className="text-xs text-muted-foreground" dir="ltr">
                      {s.email}
                    </p>
                  </div>
                  {s.user_id !== selfId && (
                    <div className="flex items-center gap-3">
                      <Select
                        value={s.role}
                        onValueChange={(v) => save(s.user_id, s.is_active, v, ROLES[v]?.perms ?? s.perms)}
                      >
                        <SelectTrigger className="w-40">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(ROLES).map(([k, v]) => (
                            <SelectItem key={k} value={k}>
                              {v.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>

                      <label className="flex items-center gap-2 text-sm">
                        مفعّل
                        <Switch
                          checked={s.is_active}
                          onCheckedChange={(v) => save(s.user_id, v, s.role, s.perms)}
                        />
                      </label>

                      {/* زر حذف الموظف مع نافذة تأكيد */}
                      <ConfirmDelete
                        label="حذف الموظف"
                        onConfirm={() => remove(s.user_id)}
                      />
                    </div>
                  )}
                </div>
                {s.user_id !== selfId && (
                  <PermPicker
                    value={s.perms as Perm[]}
                    onChange={(p) => save(s.user_id, s.is_active, s.role, p)}
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </AdminCard>
    </div>
  );
}
