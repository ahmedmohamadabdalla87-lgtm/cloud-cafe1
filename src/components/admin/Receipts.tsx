import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Check, Eye, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { StatusBadge } from "@/components/site/ui";
import { formatPrice, PAYMENT_STATUS_LABELS } from "@/lib/site";
import { AdminCard } from "./shared";
import { Input } from "@/components/ui/input";
import { BranchPicker } from "./BranchPicker";
import { normalizeTransactionReference } from "@/lib/receipt-identity";

type Row = {
  id: string; order_id: string; payer_name: string; phone: string; amount: number; payment_method: string;
  file_path: string; file_type: string; status: "unpaid" | "pending_review" | "confirmed" | "rejected";
  rejection_reason: string | null; created_at: string; orders: { order_number: string; total: number } | null;
  transaction_reference: string | null; file_sha256: string | null;
};

function useReceipts(filter: { orderId?: string; pendingOnly?: boolean; reference?: string; branchId?: string }) {
  return useQuery({
    queryKey: ["admin", "receipts", filter],
    enabled: Boolean(filter.orderId || filter.branchId),
    queryFn: async () => {
      let q = supabase.from("payment_receipts").select("*, orders!inner(order_number,total,branch_id)").order("created_at", { ascending: false }).limit(200);
      if (filter.branchId) q = filter.branchId === "legacy" ? q.is("orders.branch_id", null) : q.eq("orders.branch_id", filter.branchId);
      if (filter.orderId) q = q.eq("order_id", filter.orderId);
      if (filter.pendingOnly) q = q.eq("status", "pending_review");
      if (filter.reference) q = q.eq("transaction_reference", normalizeTransactionReference(filter.reference));
      const { data, error } = await q;
      if (error) throw error;
      return data as unknown as Row[];
    },
  });
}

export function AdminReceipts() {
  const [branchId, setBranchId] = useState("");
  const [pendingOnly, setPendingOnly] = useState(true);
  const [reference, setReference] = useState("");
  const { data = [], isLoading, isError } = useReceipts({ pendingOnly, reference, branchId });
  return (
    <AdminCard
      title="الإيصالات"
      action={<div className="flex flex-wrap gap-2"><Input aria-label="بحث برقم العملية" placeholder="بحث برقم العملية" value={reference} onChange={(e) => setReference(e.target.value)} className="w-56" /><Button variant="outline" size="sm" onClick={() => setPendingOnly(!pendingOnly)}>{pendingOnly ? "عرض الكل" : "قيد المراجعة فقط"}</Button></div>}
    >
      <BranchPicker value={branchId} onChange={setBranchId} includeLegacy />
      {isLoading ? <Loader2 className="mx-auto animate-spin text-sky" /> : isError ? <p className="text-destructive">تعذر تحميل الإيصالات</p> : <Rows rows={data} />}
    </AdminCard>
  );
}

export function ReceiptList({ orderId }: { orderId: string }) {
  const { data = [], isLoading, isError } = useReceipts({ orderId });
  if (isLoading) return <Loader2 className="animate-spin text-sky" />;
  if (isError) return <p className="text-destructive">تعذر تحميل الإيصالات</p>;
  return (
    <div>
      <h3 className="mb-2 text-sm font-bold text-deep">الإيصالات المرفوعة</h3>
      <Rows rows={data} />
    </div>
  );
}

function Rows({ rows }: { rows: Row[] }) {
  const qc = useQueryClient();
  const [rejecting, setRejecting] = useState<Row | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const { data: canReview = false } = useQuery({
    queryKey: ["admin", "can-review-payments"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return false;
      const { data, error } = await supabase.rpc("has_permission", { _uid: user.id, _perm: "payments" });
      if (error) throw error;
      return Boolean(data);
    },
  });

  if (rows.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">لا توجد إيصالات.</p>;

  async function view(r: Row) {
    const { data, error } = await supabase.storage.from("receipts").createSignedUrl(r.file_path, 120);
    if (error || !data) return toast.error("تعذر فتح الإيصال");
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  async function confirm(r: Row) {
    setBusy(true);
    const { error } = await supabase.rpc("review_receipt_atomic", { _receipt_id: r.id, _confirmed: true, _reason: "" });
    setBusy(false);
    if (error) return toast.error("تعذر تأكيد الدفع؛ لم يتم تغيير الطلب أو الإيصال");
    toast.success("تم تأكيد الدفع");
    qc.invalidateQueries({ queryKey: ["admin"] });
  }

  async function reject() {
    if (!rejecting) return;
    if (reason.trim().length < 3) return toast.error("يرجى كتابة سبب الرفض");
    setBusy(true);
    const { error } = await supabase.rpc("review_receipt_atomic", { _receipt_id: rejecting.id, _confirmed: false, _reason: reason.trim() });
    setBusy(false);
    if (error) return toast.error("تعذر رفض الإيصال؛ لم يتم تغيير الطلب أو الإيصال");
    toast.success("تم رفض الإيصال");
    setRejecting(null);
    setReason("");
    qc.invalidateQueries({ queryKey: ["admin"] });
  }

  return (
    <>
      <div className="space-y-3">
        {rows.map((r) => (
          <div key={r.id} className="grid gap-3 rounded-2xl border border-border p-4 md:grid-cols-[1fr_auto] md:items-center">
            <div className="space-y-1 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span dir="ltr" className="font-latin font-semibold text-deep">{r.orders?.order_number}</span>
                <StatusBadge tone={r.status === "confirmed" ? "success" : r.status === "rejected" ? "danger" : "warning"}>{PAYMENT_STATUS_LABELS[r.status]}</StatusBadge>
              </div>
              <p>{r.payer_name} · <span dir="ltr">{r.phone}</span> · {r.payment_method}</p>
              {r.transaction_reference && <p>رقم العملية: <b dir="ltr">{r.transaction_reference}</b></p>}
              {r.transaction_reference && r.file_sha256 ? (
                <p className="text-xs font-semibold text-success">رقم العملية والملف غير مكررين في الإيصالات المفحوصة — يلزم التحقق من التحويل البنكي</p>
              ) : <p className="text-xs font-semibold text-warning">إيصال قديم: لم يُفحص التكرار تلقائياً؛ راجع رقم العملية قبل التأكيد</p>}
              <p>
                المبلغ المحوّل: <b>{formatPrice(r.amount)}</b>
                {r.orders && <span className={Number(r.amount) < Number(r.orders.total) ? "text-destructive" : "text-muted-foreground"}> (قيمة الطلب {formatPrice(r.orders.total)})</span>}
              </p>
              <p className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString("ar-EG")}</p>
              {r.rejection_reason && <p className="text-xs text-destructive">سبب الرفض: {r.rejection_reason}</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => view(r)}><Eye /> عرض الإيصال</Button>
              {canReview && r.status === "pending_review" && (
                <>
                  <Button size="sm" disabled={busy} onClick={() => confirm(r)}><Check /> تأكيد الدفع</Button>
                  <Button size="sm" variant="destructive" disabled={busy} onClick={() => setRejecting(r)}><X /> رفض الإيصال</Button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
      <Dialog open={!!rejecting} onOpenChange={(o) => !o && setRejecting(null)}>
        <DialogContent dir="rtl">
          <DialogHeader><DialogTitle>رفض الإيصال</DialogTitle></DialogHeader>
          <Textarea placeholder="سبب الرفض (سيظهر للعميل)" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setRejecting(null)}>إلغاء</Button>
            <Button variant="destructive" disabled={busy} onClick={reject}>تأكيد الرفض</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
