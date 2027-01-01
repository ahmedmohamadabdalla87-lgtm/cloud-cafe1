import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Loader2, Plus, Save } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import type { BankAccount } from "@/lib/site";
import { AdminCard, F } from "./shared";
import { ConfirmDelete } from "./ConfirmDelete";
import { BranchPicker, useAdminBranch } from "./BranchPicker";

export function AdminBanks() {
  const qc = useQueryClient();
  const [branchId, setBranchId] = useState("");
  const { isOwner } = useAdminBranch(branchId, setBranchId);
  const { data = [], isLoading } = useQuery({
    queryKey: ["admin", "banks", branchId],
    enabled: Boolean(branchId),
    queryFn: async () => {
      const { data, error } = await (supabase.from("bank_accounts") as any)
        .select("*")
        .eq("branch_id", branchId)
        .order("sort_order")
        .order("created_at");
      if (error) throw error;
      return (data ?? []) as BankAccount[];
    },
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin", "banks"] });
    qc.invalidateQueries({ queryKey: ["banks"] });
  };

  async function add() {
    if (!branchId) return toast.error("اختر الفرع أولاً");
    const { error } = await (supabase.from("bank_accounts") as any).insert({
      branch_id: branchId,
      bank_name: "حساب جديد",
      is_active: false,
      sort_order: data.length + 1,
    });
    if (error) return toast.error("تعذر الإضافة");
    refresh();
  }

  return (
    <AdminCard title="الحسابات البنكية وطرق الدفع" action={isOwner && <Button onClick={add} disabled={!branchId}><Plus /> إضافة حساب</Button>}>
      <BranchPicker value={branchId} onChange={setBranchId} />
      {!isOwner && <p className="mb-4 text-sm text-muted-foreground">تعديل الحسابات البنكية متاح للمالك فقط.</p>}
      <p className="mb-4 text-sm text-muted-foreground">يظهر لعملاء هذا الفرع فقط الحسابات المفعّلة. الحساب الجديد يبدأ غير مفعّل حتى تكمل بياناته.</p>
      {isLoading ? (
        <Loader2 className="mx-auto animate-spin text-sky" />
      ) : data.length === 0 ? (
        <p className="py-8 text-center text-muted-foreground">لم تتم إضافة أي حساب لهذا الفرع بعد.</p>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {data.map((b) => <BankForm key={b.id} bank={b} onChange={refresh} canEdit={isOwner} />)}
        </div>
      )}
    </AdminCard>
  );
}

function BankForm({ bank, onChange, canEdit }: { bank: BankAccount; onChange: () => void; canEdit: boolean }) {
  const [b, setB] = useState(bank);
  const [busy, setBusy] = useState(false);
  async function save() {
    if (!b.bank_name.trim()) return toast.error("اسم البنك مطلوب");
    setBusy(true);
    const { error } = await supabase.from("bank_accounts").update({
      bank_name: b.bank_name.trim(),
      account_name: b.account_name.trim(),
      account_number: b.account_number.trim(),
      mobile_money: b.mobile_money.trim(),
      instructions: b.instructions.trim(),
      is_active: b.is_active,
      sort_order: b.sort_order,
    }).eq("id", b.id);
    setBusy(false);
    if (error) return toast.error("تعذر الحفظ");
    toast.success("تم حفظ الحساب");
    onChange();
  }
  async function del() {
    const { error } = await supabase.from("bank_accounts").delete().eq("id", b.id);
    if (error) return toast.error("تعذر الحذف");
    onChange();
  }
  return (
    <fieldset disabled={!canEdit} className="grid gap-3 rounded-2xl border border-border p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <F label="اسم البنك / طريقة الدفع"><Input value={b.bank_name} onChange={(e) => setB({ ...b, bank_name: e.target.value })} /></F>
        <F label="اسم صاحب الحساب"><Input value={b.account_name} onChange={(e) => setB({ ...b, account_name: e.target.value })} /></F>
        <F label="رقم الحساب"><Input dir="ltr" value={b.account_number} onChange={(e) => setB({ ...b, account_number: e.target.value })} /></F>
        <F label="رقم المحفظة (إن وجد)"><Input dir="ltr" value={b.mobile_money} onChange={(e) => setB({ ...b, mobile_money: e.target.value })} /></F>
      </div>
      <F label="تعليمات الدفع"><Textarea rows={2} value={b.instructions} onChange={(e) => setB({ ...b, instructions: e.target.value })} /></F>
      <div className="flex items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm"><Switch checked={b.is_active} onCheckedChange={(v) => setB({ ...b, is_active: v })} /> مفعّل للعملاء</label>
        <div className="flex gap-2">
          <ConfirmDelete onConfirm={del} />
          <Button size="sm" onClick={save} disabled={busy}><Save /> حفظ</Button>
        </div>
      </div>
    </fieldset>
  );
}
