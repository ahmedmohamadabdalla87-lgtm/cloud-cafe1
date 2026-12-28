import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import QRCode from "qrcode";
import { Copy, Download, Plus, Printer } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import logoAsset from "@/assets/cloud-logo.png";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { AdminCard, F } from "./shared";
import { ConfirmDelete } from "./ConfirmDelete";
import { BranchPicker, useAdminBranch } from "./BranchPicker";

type T = { id: string; number: string; label: string | null; is_active: boolean };

const linkFor = (n: string, branchCode?: string) =>
  `${window.location.origin}/menu?table=${encodeURIComponent(n)}${branchCode ? `&branch=${encodeURIComponent(branchCode)}` : ""}`;

const QR_SIZE = 640;

function QR({ t, branchCode }: { t: T; branchCode?: string }) {
  const [src, setSrc] = useState("");
  const url = linkFor(t.number, branchCode);

  useEffect(() => {
    let alive = true;
    (async () => {
      const logo = new Image();
      logo.src = logoAsset;
      try { await logo.decode(); } catch { /* draw QR without logo */ }
      const qr = document.createElement("canvas");
      qr.width = QR_SIZE;
      qr.height = QR_SIZE;
      await QRCode.toCanvas(qr, url, {
        width: QR_SIZE, margin: 2, errorCorrectionLevel: "H",
        color: { dark: "#0b2a4a", light: "#ffffff" },
      });
      const ctx = qr.getContext("2d")!;
      const box = QR_SIZE * 0.26;
      const pad = QR_SIZE * 0.028;
      ctx.save();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect((QR_SIZE - box) / 2, (QR_SIZE - box) / 2, box, box, pad * 2);
      else ctx.rect((QR_SIZE - box) / 2, (QR_SIZE - box) / 2, box, box);
      ctx.fill();
      ctx.restore();
      const size = box - pad * 2;
      if (logo.width) ctx.drawImage(logo, (QR_SIZE - size) / 2, (QR_SIZE - size) / 2, size, size);
      const TEXT_H = 190;
      const card = document.createElement("canvas");
      card.width = QR_SIZE;
      card.height = QR_SIZE + TEXT_H;
      const c2 = card.getContext("2d")!;
      c2.fillStyle = "#ffffff";
      c2.fillRect(0, 0, card.width, card.height);
      c2.drawImage(qr, 0, 0);
      c2.fillStyle = "#0b2a4a";
      c2.textAlign = "center";
      c2.font = "bold 54px sans-serif";
      c2.fillText("Cloud Café · كلاود كافيه", QR_SIZE / 2, QR_SIZE + 74);
      c2.font = "600 42px sans-serif";
      c2.fillStyle = "#3b7bbf";
      c2.fillText(t.label || `طاولة ${t.number}`, QR_SIZE / 2, QR_SIZE + 140);
      if (alive) setSrc(card.toDataURL("image/png"));
    })();
    return () => { alive = false; };
  }, [t.number, t.label, url]);
  const name = t.label || `طاولة ${t.number}`;

  function print() {
    const w = window.open("", "_blank", "width=500,height=700");
    if (!w) return;
    w.document.write(`<html dir="rtl"><head><title>${name}</title><style>@page{size:A4;margin:0}html,body{margin:0;height:100%}body{box-sizing:border-box;padding:12mm}</style></head><body style="font-family:sans-serif;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%">
      <img src="${src}" style="width:150mm;max-height:240mm;object-fit:contain"/><p style="font-size:22pt;margin-top:8mm">امسح الرمز للطلب من طاولتك</p>
      <script>window.onload=()=>{window.print()}</script></body></html>`);
    w.document.close();
  }

  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-background p-4">
      {src && <img src={src} alt={`QR ${name}`} className="w-40 rounded-xl" />}
      <p className="font-bold text-deep">{name}</p>
      <p className="w-full truncate text-center text-xs text-muted-foreground" dir="ltr">{url}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(url); toast.success("تم نسخ الرابط"); }}><Copy className="h-4 w-4" /> نسخ</Button>
        <Button size="sm" variant="outline" asChild><a href={src} download={`table-${t.number}.png`}><Download className="h-4 w-4" /> تنزيل</a></Button>
        <Button size="sm" variant="outline" onClick={print}><Printer className="h-4 w-4" /> طباعة</Button>
      </div>
    </div>
  );
}

export function AdminTables() {
  const qc = useQueryClient();
  const [branchId, setBranchId] = useState("");
  const { branches } = useAdminBranch(branchId, setBranchId);
  const currentBranch = branches.find((b) => b.id === branchId);

  const { data = [] } = useQuery({
    queryKey: ["cafe_tables", branchId],
    enabled: !!branchId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cafe_tables")
        .select("*")
        .eq("branch_id", branchId);
      if (error) throw error;
      return (data as T[]).sort((a, b) => a.number.localeCompare(b.number, "ar", { numeric: true }));
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["cafe_tables"] });
  const [num, setNum] = useState("");
  const [label, setLabel] = useState("");

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!branchId || !num.trim()) return toast.error("أدخل رقم الطاولة");
    const { error } = await supabase.from("cafe_tables").insert({
      number: num.trim(),
      label: label.trim() || null,
      branch_id: branchId,
    });
    if (error) return toast.error(error.code === "23505" ? "رقم الطاولة موجود مسبقاً" : "تعذّر الإضافة");
    setNum("");
    setLabel("");
    refresh();
    toast.success("تمت إضافة الطاولة");
  }

  return (
    <div className="space-y-6">
      <AdminCard title="إضافة طاولة">
        <BranchPicker value={branchId} onChange={setBranchId} />
        <form onSubmit={add} className="grid gap-3 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
          <F label="رقم الطاولة *"><Input value={num} onChange={(e) => setNum(e.target.value)} placeholder="5" /></F>
          <F label="الاسم (اختياري)"><Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="التراس الخارجي" /></F>
          <Button type="submit" disabled={!branchId}><Plus className="h-4 w-4" /> إضافة</Button>
        </form>
      </AdminCard>
      <AdminCard title={`الطاولات (${data.length})`}>
        {data.length === 0 ? <p className="text-sm text-muted-foreground">لا توجد طاولات لهذا الفرع بعد.</p> : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data.map((t) => (
              <div key={t.id} className="space-y-2">
                <QR t={t} branchCode={currentBranch?.code} />
                <div className="flex items-center justify-between px-2">
                  <label className="flex items-center gap-2 text-sm">
                    <Switch checked={t.is_active} onCheckedChange={async (v) => { await supabase.from("cafe_tables").update({ is_active: v }).eq("id", t.id); refresh(); }} />
                    {t.is_active ? "مفعّلة" : "موقوفة"}
                  </label>
                  <ConfirmDelete onConfirm={async () => { await supabase.from("cafe_tables").delete().eq("id", t.id); refresh(); }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </AdminCard>
    </div>
  );
}
