import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Copy, Download, Loader2, Printer, QrCode, X } from "lucide-react";
import { toast } from "sonner";
import logoAsset from "@/assets/cloud-logo.png";
import { Button } from "@/components/ui/button";

export interface BranchQRTarget {
  id: string;
  name: string;
  code: string;
  theme_primary?: string | null;
  theme_deep?: string | null;
}

type QRDestination = "menu" | "home";

const QR_SIZE = 640;

function branchLinkFor(code: string, target: QRDestination) {
  const path = target === "menu" ? "/menu" : "/";
  return `${window.location.origin}${path}?branch=${encodeURIComponent(code)}`;
}

function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function BranchQRModal({
  branch,
  onClose,
}: {
  branch: BranchQRTarget;
  onClose: () => void;
}) {
  const [target, setTarget] = useState<QRDestination>("menu");
  const [src, setSrc] = useState("");
  const [loading, setLoading] = useState(true);

  const url = branchLinkFor(branch.code, target);
  const darkColor = branch.theme_deep || "#1E3A5F";
  const accentColor = branch.theme_primary || "#3b7bbf";

  useEffect(() => {
    let alive = true;
    setLoading(true);
    (async () => {
      try {
        const logo = new Image();
        logo.src = logoAsset;
        try {
          await logo.decode();
        } catch {
          /* draw QR without logo */
        }

        const qr = document.createElement("canvas");
        qr.width = QR_SIZE;
        qr.height = QR_SIZE;
        await QRCode.toCanvas(qr, url, {
          width: QR_SIZE,
          margin: 2,
          errorCorrectionLevel: "H",
          color: { dark: darkColor, light: "#ffffff" },
        });

        const ctx = qr.getContext("2d")!;
        const box = QR_SIZE * 0.25;
        const pad = QR_SIZE * 0.028;
        ctx.save();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect((QR_SIZE - box) / 2, (QR_SIZE - box) / 2, box, box, pad * 2);
        } else {
          ctx.rect((QR_SIZE - box) / 2, (QR_SIZE - box) / 2, box, box);
        }
        ctx.fill();
        ctx.restore();

        const size = box - pad * 2;
        if (logo.width) {
          ctx.drawImage(logo, (QR_SIZE - size) / 2, (QR_SIZE - size) / 2, size, size);
        }

        const TEXT_H = 220;
        const card = document.createElement("canvas");
        card.width = QR_SIZE;
        card.height = QR_SIZE + TEXT_H;
        const c2 = card.getContext("2d")!;
        c2.fillStyle = "#ffffff";
        c2.fillRect(0, 0, card.width, card.height);
        c2.drawImage(qr, 0, 0);

        c2.fillStyle = darkColor;
        c2.textAlign = "center";
        c2.font = "bold 50px sans-serif";
        c2.fillText("Cloud Café · كلاود كافيه", QR_SIZE / 2, QR_SIZE + 68);

        c2.font = "bold 44px sans-serif";
        c2.fillStyle = accentColor;
        c2.fillText(branch.name, QR_SIZE / 2, QR_SIZE + 132);

        c2.font = "600 28px sans-serif";
        c2.fillStyle = "#64748b";
        c2.fillText(
          target === "menu" ? "امسح الرمز لتصفح المنيو والطلب" : "امسح الرمز لزيارة صفحة الفرع",
          QR_SIZE / 2,
          QR_SIZE + 184,
        );

        if (alive) setSrc(card.toDataURL("image/png"));
      } catch {
        if (alive) toast.error("تعذر إنشاء رمز QR للفرع");
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [branch.name, darkColor, accentColor, target, url]);

  function handleCopy() {
    navigator.clipboard.writeText(url);
    toast.success("تم نسخ رابط الفرع");
  }

  function handlePrint() {
    if (!src) return;
    const w = window.open("", "_blank", "width=500,height=700");
    if (!w) return toast.error("يرجى السماح بالنوافذ المنبثقة للطباعة");
    const safeName = escapeHtml(branch.name);
    const caption =
      target === "menu" ? "امسح الرمز لفتح منيو الفرع والطلب" : "امسح الرمز لفتح صفحة الفرع";
    w.document.write(
      `<html dir="rtl"><head><title>QR - ${safeName}</title><style>@page{size:A4;margin:0}html,body{margin:0;height:100%}body{box-sizing:border-box;padding:12mm;font-family:sans-serif;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center}</style></head><body><img src="${src}" style="width:155mm;max-height:235mm;object-fit:contain"/><p style="font-size:20pt;margin-top:8mm;color:${darkColor}">${caption}</p><script>window.onload=()=>{window.print()}</script></body></html>`,
    );
    w.document.close();
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-foreground/50 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md space-y-4 rounded-3xl border border-border bg-card p-6 shadow-float"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <div
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-primary-foreground"
              style={{ backgroundColor: darkColor }}
            >
              <QrCode className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-bold text-deep">رمز QR لفرع {branch.name}</h3>
              <p className="text-xs text-muted-foreground font-latin" dir="ltr">
                {branch.code}
              </p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="إغلاق">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted/60 p-1">
          <Button
            type="button"
            size="sm"
            variant={target === "menu" ? "default" : "ghost"}
            onClick={() => setTarget("menu")}
          >
            رابط المنيو والطلب
          </Button>
          <Button
            type="button"
            size="sm"
            variant={target === "home" ? "default" : "ghost"}
            onClick={() => setTarget("home")}
          >
            الصفحة الرئيسية
          </Button>
        </div>

        <div className="flex min-h-[260px] flex-col items-center justify-center gap-2 rounded-2xl border border-border bg-background p-4">
          {loading ? (
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          ) : src ? (
            <img src={src} alt={`QR ${branch.name}`} className="w-56 rounded-xl" />
          ) : null}
          <p className="w-full truncate text-center text-xs text-muted-foreground" dir="ltr">
            {url}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <Button type="button" size="sm" variant="outline" onClick={handleCopy} className="gap-1.5">
            <Copy className="h-4 w-4" /> نسخ
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            asChild
            disabled={!src}
            className="gap-1.5"
          >
            <a
              href={src}
              download={`branch-${branch.code}-${target}.png`}
            >
              <Download className="h-4 w-4" /> تنزيل
            </a>
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={handlePrint} disabled={!src} className="gap-1.5">
            <Printer className="h-4 w-4" /> طباعة
          </Button>
        </div>
      </div>
    </div>
  );
}
