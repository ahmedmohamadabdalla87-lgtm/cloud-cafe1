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

type Row = {
  id: string; order_id: string; payer_name: string; phone: string; amount: number; payment_method: string;
  file_path: string; file_type: string; status: "unpaid" | "pending_review" | "confirmed" | "rejected";
  rejection_reason: string | null; created_at: string; orders: { order_number: string; total: number } | null;
};

function useReceipts(filter: { orderId?: string; pendingOnly?: boolean }) {
  return useQuery({
    queryKey: ["admin", "receipts", filter],
    queryFn: async () => {
      let q = supabase.from("payment_receipts").select("*, orders(order_number,total)").order("created_at", { ascending: false }).limit(200);
      if (filter.orderId) q = q.eq("order_id", filter.orderId);
      if (filter.pendingOnly) q = q.eq("status", "pending_review");
      const { data, error } = await q;
      if (error) throw error;
      return data as unknown as Row[];
    },
  });
}

export function AdminReceipts() {
  const [pendingOnly, setPendingOnly] = useState(true);
  const { data = [], isLoading } = useReceipts({ pendingOnly });
  return (
    <AdminCard
      title="الإيصالات"
      action={<Button variant="outline" size="sm" onClick={() => setPendingOnly(!pendingOnly)}>{pendingOnly ? "عرض الكل" : "قيد المراجعة فقط"}</Button>}
    >
      {isLoading ? <Loader2 className="mx-auto animate-spin text-sky" /> : <Rows rows={data} />}
    </AdminCard>
  );
}

export function ReceiptList({ orderId }: { orderId: string }) {
  const { data = [], isLoading } = useReceipts({ orderId });
  if (isLoading) return <Loader2 className="animate-spin text-sky" />;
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

  if (rows.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">لا توجد إيصالات.</p>;

  async function view(r: Row) {
    const { data, error } = await supabase.storage.from("receipts").createSignedUrl(r.file_path, 120);
    if (error || !data) return toast.error("تعذر فتح الإيصال");
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  async function confirm(r: Row) {
    setBusy(true);
    const a = await supabase.from("payment_receipts").update({ status: "confirmed", reviewed_at: new Date().toISOString(), rejection_reason: null }).eq("id", r.id);
    const b = await supabase.from("orders").update({ payment_status: "confirmed", status: "payment_confirmed", rejection_reason: null }).eq("id", r.order_id);
    setBusy(false);
    if (a.error || b.error) return toast.error("تعذر تأكيد الدفع");
    toast.success("تم تأكيد الدفع");
    qc.invalidateQueries({ queryKey: ["admin"] });
  }

  async function reject() {
    if (!rejecting) return;
    if (reason.trim().length < 3) return toast.error("يرجى كتابة سبب الرفض");
    setBusy(true);
    const a = await supabase.from("payment_receipts").update({ status: "rejected", rejection_reason: reason.trim(), reviewed_at: new Date().toISOString() }).eq("id", rejecting.id);
    const b = await supabase.from("orders").update({ payment_status: "rejected", status: "awaiting_payment", rejection_reason: reason.trim() }).eq("id", rejecting.order_id);
    setBusy(false);
    if (a.error || b.error) return toast.error("تعذر رفض الإيصال");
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
              <p>
                المبلغ المحوّل: <b>{formatPrice(r.amount)}</b>
                {r.orders && <span className={Number(r.amount) < Number(r.orders.total) ? "text-destructive" : "text-muted-foreground"}> (قيمة الطلب {formatPrice(r.orders.total)})</span>}
              </p>
              <p className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString("ar-EG")}</p>
              {r.rejection_reason && <p className="text-xs text-destructive">سبب الرفض: {r.rejection_reason}</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => view(r)}><Eye /> عرض الإيصال</Button>
              {r.status === "pending_review" && (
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
