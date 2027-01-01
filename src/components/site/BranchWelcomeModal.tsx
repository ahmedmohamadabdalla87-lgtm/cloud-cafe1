import { useEffect } from "react";
import { MapPin, Clock, Check, X } from "lucide-react";
import { useBranch } from "@/lib/branch";
import { useCart } from "@/lib/cart";
import { Logo } from "./Logo";
import { cn } from "@/lib/utils";

const DEFAULT_COLORS = {
  primary: "#74BEE8",
  deep: "#1E3A5F",
  accent: "#8A5A3B",
};

export function BranchThemeSync({ active }: { active: boolean }) {
  const { branch } = useBranch();

  useEffect(() => {
    const root = document.documentElement;
    const vars = [
      "--sky",
      "--sky-soft",
      "--deep",
      "--primary",
      "--coffee",
      "--coffee-soft",
      "--background",
      "--muted",
      "--secondary",
      "--accent",
      "--border",
      "--ring",
      "--gradient-sky",
      "--gradient-deep",
    ];
    const clear = () => vars.forEach((v) => root.style.removeProperty(v));

       if (!active) {
      clear();
      return;
    }
    if (!branch) return;


    const p = branch.theme_primary;
    const d = branch.theme_deep;
    const a = branch.theme_accent;
    const bg = branch.theme_bg;

    if (p) {
      root.style.setProperty("--sky", p);
      root.style.setProperty("--sky-soft", `color-mix(in srgb, ${p} 16%, white)`);
      root.style.setProperty("--secondary", `color-mix(in srgb, ${p} 16%, white)`);
      root.style.setProperty("--ring", p);
    } else {
      root.style.removeProperty("--sky");
      root.style.removeProperty("--sky-soft");
      root.style.removeProperty("--secondary");
      root.style.removeProperty("--ring");
    }

    if (d) {
      root.style.setProperty("--deep", d);
      root.style.setProperty("--primary", d);
      root.style.setProperty(
        "--gradient-deep",
        `linear-gradient(135deg, ${d} 0%, color-mix(in srgb, ${d} 78%, ${p || d}) 100%)`,
      );
    } else {
      root.style.removeProperty("--deep");
      root.style.removeProperty("--primary");
      root.style.removeProperty("--gradient-deep");
    }

    if (a) {
      root.style.setProperty("--coffee", a);
      root.style.setProperty("--coffee-soft", `color-mix(in srgb, ${a} 14%, white)`);
      root.style.setProperty("--accent", `color-mix(in srgb, ${a} 14%, white)`);
    } else {
      root.style.removeProperty("--coffee");
      root.style.removeProperty("--coffee-soft");
      root.style.removeProperty("--accent");
    }

    if (bg) {
      root.style.setProperty("--background", bg);
      root.style.setProperty("--muted", `color-mix(in srgb, ${bg} 92%, ${d || "#000000"})`);
      root.style.setProperty("--border", `color-mix(in srgb, ${bg} 85%, ${d || "#000000"})`);
      root.style.setProperty(
        "--gradient-sky",
        `linear-gradient(180deg, color-mix(in srgb, ${p || bg} 22%, ${bg}) 0%, ${bg} 100%)`,
      );
    } else if (p) {
      const tintedBg = `color-mix(in srgb, ${p} 8%, white)`;
      root.style.setProperty("--background", tintedBg);
      root.style.setProperty("--muted", `color-mix(in srgb, ${p} 12%, white)`);
      root.style.setProperty("--border", `color-mix(in srgb, ${p} 22%, white)`);
      root.style.setProperty(
        "--gradient-sky",
        `linear-gradient(180deg, color-mix(in srgb, ${p} 24%, white) 0%, ${tintedBg} 100%)`,
      );
    } else {
      root.style.removeProperty("--background");
      root.style.removeProperty("--muted");
      root.style.removeProperty("--border");
      root.style.removeProperty("--gradient-sky");
    }

    return clear;
  }, [active, branch]);

  return null;
}

export function BranchWelcomeModal() {
  const { branches, branchId, setBranchId, needsChoice, dismissChoice } = useBranch();
  const { items, clear } = useCart();

  if (!needsChoice || branches.length < 2) return null;

  function handleSelect(id: string) {
    if (id !== branchId && items.length > 0) {
      clear();
    }
    setBranchId(id);
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-foreground/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="اختر الفرع"
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl border border-border bg-card p-6 shadow-float space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <Logo />
            <h2 className="text-xl font-bold text-deep">اختر الفرع</h2>
            <p className="text-sm text-muted-foreground">
              اختر الفرع الأقرب إليك لعرض المنيو والأسعار وحالة الطلبات الخاصة به.
            </p>
          </div>
          <button
            type="button"
            onClick={dismissChoice}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground hover:text-foreground"
            aria-label="إغلاق والمتابعة على الفرع الرئيسي"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3">
          {branches.map((b) => {
            const p = b.theme_primary || DEFAULT_COLORS.primary;
            const d = b.theme_deep || DEFAULT_COLORS.deep;
            const a = b.theme_accent || DEFAULT_COLORS.accent;
            const selected = b.id === branchId;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => handleSelect(b.id)}
                className={cn(
                  "group relative w-full overflow-hidden rounded-2xl border bg-background p-4 text-right transition hover:shadow-md",
                  selected ? "border-deep ring-1 ring-deep/20" : "border-border hover:border-muted-foreground/40",
                )}
              >
                <span
                  className="absolute inset-y-0 right-0 w-1.5"
                  style={{ background: `linear-gradient(to bottom, ${d}, ${p}, ${a})` }}
                />
                <div className="flex items-start justify-between gap-3 pr-2">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold" style={{ color: d }}>
                        {b.name}
                      </span>
                      {b.is_main && (
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground">
                          الفرع الرئيسي
                        </span>
                      )}
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] font-medium",
                          b.orders_enabled
                            ? "bg-success/15 text-success"
                            : "bg-destructive/15 text-destructive",
                        )}
                      >
                        {b.orders_enabled ? "يستقبل الطلبات" : "الطلبات متوقفة"}
                      </span>
                    </div>

                    {b.address && (
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        {b.address}
                      </p>
                    )}
                    {b.opening_hours && (
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Clock className="h-3.5 w-3.5 shrink-0" />
                        {b.opening_hours}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                    <span className="h-3 w-3 rounded-full border border-border" style={{ backgroundColor: p }} />
                    <span className="h-3 w-3 rounded-full border border-border" style={{ backgroundColor: d }} />
                    <span className="h-3 w-3 rounded-full border border-border" style={{ backgroundColor: a }} />
                    {selected && <Check className="mr-1 h-4 w-4 text-deep" />}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={dismissChoice}
          className="w-full rounded-full py-2 text-xs font-medium text-muted-foreground transition hover:text-foreground"
        >
          المتابعة على الفرع الرئيسي حالياً
        </button>
      </div>
    </div>
  );
}
