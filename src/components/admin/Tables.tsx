import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import QRCode from "qrcode";
import { Copy, Download, Plus, Printer } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { AdminCard, F } from "./shared";
import { ConfirmDelete } from "./ConfirmDelete";

type T = { id: string; number: string; label: string | null; is_active: boolean };

const linkFor = (n: string) => `${window.location.origin}/menu?table=${encodeURIComponent(n)}`;

function QR({ t }: { t: T }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    QRCode.toDataURL(linkFor(t.number), { width: 600, margin: 2, color: { dark: "#0b2a4a", light: "#ffffff" } }).then(setSrc);
  }, [t.number]);
  const name = t.label || `طاولة ${t.number}`;

  function print() {
    const w = window.open("", "_blank", "width=500,height=700");
    if (!w) return;
    w.document.write(`<html dir="rtl"><head><title>${name}</title></head><body style="font-family:sans-serif;text-align:center;padding:30px">
      <h1 style="margin:0">Cloud Café</h1><h2>${name}</h2><img src="${src}" style="width:320px"/><p>امسح الرمز للطلب من طاولتك</p>
      <script>window.onload=()=>{window.print()}</script></body></html>`);
    w.document.close();
  }

  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-background p-4">
      {src && <img src={src} alt={`QR ${name}`} className="h-40 w-40" />}
      <p className="font-bold text-deep">{name}</p>
      <p className="w-full truncate text-center text-xs text-muted-foreground" dir="ltr">{linkFor(t.number)}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(linkFor(t.number)); toast.success("تم نسخ الرابط"); }}><Copy className="h-4 w-4" /> نسخ</Button>
        <Button size="sm" variant="outline" asChild><a href={src} download={`table-${t.number}.png`}><Download className="h-4 w-4" /> تنزيل</a></Button>
        <Button size="sm" variant="outline" onClick={print}><Printer className="h-4 w-4" /> طباعة</Button>
      </div>
    </div>
  );
}

export function AdminTables() {
  const qc = useQueryClient();
  const { data = [] } = useQuery({
    queryKey: ["cafe_tables"],
    queryFn: async () => {
      const { data, error } = await supabase.from("cafe_tables").select("*");
      if (error) throw error;
      return (data as T[]).sort((a, b) => a.number.localeCompare(b.number, "ar", { numeric: true }));
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["cafe_tables"] });
  const [num, setNum] = useState("");
  const [label, setLabel] = useState("");

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!num.trim()) return toast.error("أدخل رقم الطاولة");
    const { error } = await supabase.from("cafe_tables").insert({ number: num.trim(), label: label.trim() || null });
    if (error) return toast.error(error.code === "23505" ? "رقم الطاولة موجود مسبقاً" : "تعذّر الإضافة");
    setNum(""); setLabel(""); refresh(); toast.success("تمت إضافة الطاولة");
  }

  return (
    <div className="space-y-6">
      <AdminCard title="إضافة طاولة">
        <form onSubmit={add} className="grid gap-3 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
          <F label="رقم الطاولة *"><Input value={num} onChange={(e) => setNum(e.target.value)} placeholder="5" /></F>
          <F label="الاسم (اختياري)"><Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="التراس الخارجي" /></F>
          <Button type="submit"><Plus className="h-4 w-4" /> إضافة</Button>
        </form>
      </AdminCard>
      <AdminCard title={`الطاولات (${data.length})`}>
        {data.length === 0 ? <p className="text-sm text-muted-foreground">لا توجد طاولات بعد.</p> : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data.map((t) => (
              <div key={t.id} className="space-y-2">
                <QR t={t} />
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
