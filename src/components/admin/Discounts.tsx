import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatPrice } from "@/lib/site";
import { AdminCard, F } from "./shared";
import { ConfirmDelete } from "./ConfirmDelete";
import { BranchPicker } from "./BranchPicker";

export function AdminDiscounts() {
  const qc = useQueryClient();
  const [branchId, setBranchId] = useState("");
  const [code, setCode] = useState("");
  const [kind, setKind] = useState<"percent" | "fixed">("percent");
  const [value, setValue] = useState("");
  const [expires, setExpires] = useState("");
  const [maxUses, setMaxUses] = useState("");
  const [busy, setBusy] = useState(false);

  const { data = [], isLoading } = useQuery({
    queryKey: ["admin", "promos", branchId],
    enabled: Boolean(branchId),
    queryFn: async () => {
      const { data, error } = await (supabase.from("promo_codes") as any)
        .select("*")
        .eq("branch_id", branchId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin", "promos"] });

  async function create() {
    if (!branchId) return toast.error("اختر الفرع أولاً");
    const v = Number(value);
    const c = code.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,30}$/.test(c)) return toast.error("الكود: أحرف إنجليزية وأرقام فقط (3-30)");
    if (!(v > 0) || (kind === "percent" && v > 90)) return toast.error("نسبة الخصم بين 1 و 90%");
    setBusy(true);
    const expiresAt = expires ? new Date(`${expires}T23:59:59`).toISOString() : null;
    const { error } = await (supabase.from("promo_codes") as any).insert({
      branch_id: branchId,
      code: c,
      kind,
      value: v,
      expires_at: expiresAt,
      max_uses: maxUses ? Number(maxUses) : null,
    });
    setBusy(false);
    if (error) return toast.error(error.code === "23505" ? "هذا الكود موجود مسبقاً" : "تعذر إنشاء الكود");
    toast.success("تم إنشاء الكود");
    setCode(""); setValue(""); setExpires(""); setMaxUses("");
    refresh();
  }

  return (
    <div className="space-y-6">
      <AdminCard title="إنشاء كود خصم">
        <BranchPicker value={branchId} onChange={setBranchId} />
        <div className="grid gap-3 md:grid-cols-5">
          <F label="الكود"><Input dir="ltr" placeholder="CLOUD10" value={code} onChange={(e) => setCode(e.target.value)} /></F>
          <F label="النوع">
            <Select value={kind} onValueChange={(v) => setKind(v as "percent" | "fixed")}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="percent">نسبة %</SelectItem>
                <SelectItem value="fixed">مبلغ ثابت</SelectItem>
              </SelectContent>
            </Select>
          </F>
          <F label={kind === "percent" ? "النسبة (حتى 90)" : "المبلغ"}><Input type="number" value={value} onChange={(e) => setValue(e.target.value)} /></F>
          <F label="ينتهي في (تاريخ الانتهاء)"><Input type="date" dir="ltr" className="text-left font-sans" value={expires} onChange={(e) => setExpires(e.target.value)} /></F>
          <F label="حد الاستخدام (اختياري)"><Input type="number" value={maxUses} onChange={(e) => setMaxUses(e.target.value)} /></F>
        </div>
        <Button className="mt-4" onClick={create} disabled={busy || !branchId}>
          {busy && <Loader2 className="animate-spin" />} إنشاء
        </Button>
      </AdminCard>

      <AdminCard title={`الأكواد (${data.length})`}>
        {isLoading ? (
          <Loader2 className="mx-auto animate-spin" />
        ) : data.length === 0 ? (
          <p className="py-6 text-center text-muted-foreground">لا توجد أكواد لهذا الفرع بعد.</p>
        ) : (
          <div className="space-y-2">
            {data.map((p) => {
              const expired = p.expires_at && new Date(p.expires_at) < new Date();
              return (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border p-4">
                  <div>
                    <p dir="ltr" className="text-right font-latin text-lg font-bold text-deep">{p.code}</p>
                    <p className="text-xs text-muted-foreground">
                      {p.kind === "percent" ? `${p.value}%` : formatPrice(p.value)} · استُخدم {p.uses}{p.max_uses ? ` / ${p.max_uses}` : ""} مرة
                      {p.expires_at && ` · ${expired ? "منتهي" : "ينتهي"} ${new Date(p.expires_at).toLocaleDateString("ar-EG")}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    مفعّل{" "}
                    <Switch
                      checked={p.is_active}
                      onCheckedChange={async (v) => {
                        await supabase.from("promo_codes").update({ is_active: v }).eq("id", p.id);
                        refresh();
                      }}
                    />
                    <ConfirmDelete
                      label="حذف الكود"
                      onConfirm={async () => {
                        await supabase.from("promo_codes").delete().eq("id", p.id);
                        refresh();
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </AdminCard>
    </div>
  );
}
