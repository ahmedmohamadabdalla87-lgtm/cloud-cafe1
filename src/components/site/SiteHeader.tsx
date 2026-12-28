import { Link } from "@tanstack/react-router";
import { Globe, Heart, MapPin, Menu, Moon, ShoppingBag, Sun, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useBranch } from "@/lib/branch";
import { useCart } from "@/lib/cart";
import { useFavorites } from "@/lib/favorites";
import { useLanguage } from "@/lib/language";
import { Button } from "@/components/ui/button";
import { Logo } from "./Logo";

export const NAV = [
  { to: "/", label: "الرئيسية" },
  { to: "/about", label: "عن كلاود" },
  { to: "/menu", label: "القائمة" },
  { to: "/favorites", label: "المفضلة" },
  { to: "/track", label: "الطلبات" },
  { to: "/payment", label: "الدفع" },
  { to: "/gallery", label: "معرض الصور" },
  { to: "/location", label: "الموقع" },
  { to: "/contact", label: "تواصل معنا" },
] as const;

export function SiteHeader() {
  const { count, clear } = useCart();
  const { count: favCount } = useFavorites();
  const { lang, toggleLang } = useLanguage();
  const { branches, branchId, setBranchId } = useBranch();
  const [open, setOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("cloud-theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const shouldDark = saved === "dark" || (!saved && prefersDark);
    setIsDark(shouldDark);
    document.documentElement.classList.toggle("dark", shouldDark);
  }, []);

  function toggleTheme() {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("cloud-theme", next ? "dark" : "light");
  }

  function handleBranchChange(nextId: string) {
    if (!nextId || nextId === branchId) return;
    if (count > 0) {
      const ok = window.confirm(
        lang === "ar"
          ? "تغيير الفرع سيقوم بتفريغ السلة الحالية لأن لكل فرع منيو وأسعاراً مستقلة. هل تريد المتابعة؟"
          : "Changing the branch will clear your current cart because each branch has its own menu and prices. Continue?",
      );
      if (!ok) return;
      clear();
    }
    setBranchId(nextId);
    const chosen = branches.find((b) => b.id === nextId);
    if (chosen) {
      toast.success(lang === "ar" ? `تم التبديل إلى ${chosen.name}` : `Switched to ${chosen.name}`);
    }
  }

  const navLinks: { to: string; label: string }[] = [
    { to: "/", label: lang === "ar" ? "الرئيسية" : "Home" },
    { to: "/about", label: lang === "ar" ? "عن كلاود" : "About" },
    { to: "/menu", label: lang === "ar" ? "القائمة" : "Menu" },
    { to: "/track", label: lang === "ar" ? "الطلبات" : "Orders" },
    { to: "/payment", label: lang === "ar" ? "الدفع" : "Payment" },
    { to: "/gallery", label: lang === "ar" ? "المعرض" : "Gallery" },
    { to: "/location", label: lang === "ar" ? "الموقع" : "Location" },
    { to: "/contact", label: lang === "ar" ? "تواصل" : "Contact" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-xl">
      {branches.length > 0 && (
        <div className="border-b border-border/50 bg-secondary/40">
          <div className="container-site flex h-9 items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-foreground/80">
              <MapPin className="h-3.5 w-3.5 text-sky shrink-0" />
              <span>{lang === "ar" ? "الفرع:" : "Branch:"}</span>
            </span>
            <select
              value={branchId ?? ""}
              onChange={(e) => handleBranchChange(e.target.value)}
              aria-label={lang === "ar" ? "اختر الفرع" : "Select branch"}
              className="h-7 rounded-full border border-border bg-card px-3 text-xs font-bold text-foreground outline-none focus:ring-2 focus:ring-sky/40 cursor-pointer"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                  {b.orders_enabled ? "" : lang === "ar" ? " (الطلبات متوقفة)" : " (Paused)"}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      <div className="container-site flex h-14 sm:h-15 items-center justify-between gap-1.5 sm:gap-2 py-2">
        <Link to="/" className="shrink-0" onClick={() => setOpen(false)}>
          <Logo />
        </Link>

        <nav className="hidden min-w-0 items-center gap-0.5 xl:gap-1 lg:flex" aria-label="التنقل الرئيسي">
          {navLinks.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeOptions={{ exact: n.to === "/" }}
              className="rounded-full px-2.5 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground hover:bg-secondary/60 xl:text-[13px]"
              activeProps={{ className: "bg-secondary text-secondary-foreground font-bold" }}
            >
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <button
            onClick={toggleLang}
            title={lang === "ar" ? "Switch to English" : "التحويل إلى العربية"}
            aria-label="تبديل اللغة"
            className="hidden sm:flex h-9 items-center gap-1 px-2.5 rounded-full border border-border bg-card text-foreground transition hover:bg-secondary cursor-pointer text-xs font-bold"
          >
            <Globe className="h-3.5 w-3.5 text-sky" />
            <span>{lang === "ar" ? "EN" : "عربي"}</span>
          </button>

          <button
            onClick={toggleTheme}
            aria-label={isDark ? "التحويل للوضع النهاري" : "التحويل للوضع الليلي"}
            className="grid h-8.5 w-8.5 sm:h-9 sm:w-9 place-items-center rounded-full border border-border bg-card text-foreground transition hover:bg-secondary cursor-pointer"
          >
            {isDark ? <Sun className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-amber-400" /> : <Moon className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-deep" />}
          </button>

          <Link
            to="/favorites"
            aria-label={lang === "ar" ? `المفضلة (${favCount})` : `Favorites (${favCount})`}
            className="relative grid h-8.5 w-8.5 sm:h-9 sm:w-9 place-items-center rounded-full border border-border bg-card transition hover:bg-secondary"
          >
            <Heart className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-red-500" />
            {favCount > 0 && (
              <span className="absolute -top-1 -left-1 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                {favCount}
              </span>
            )}
          </Link>

          <Link
            to="/cart"
            aria-label={lang === "ar" ? `السلة (${count})` : `Cart (${count})`}
            className="relative grid h-8.5 w-8.5 sm:h-9 sm:w-9 place-items-center rounded-full border border-border bg-card transition hover:bg-secondary"
          >
            <ShoppingBag className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            {count > 0 && (
              <span className="absolute -top-1 -left-1 grid h-4 min-w-4 place-items-center rounded-full bg-coffee px-1 text-[10px] font-bold text-deep-foreground">
                {count}
              </span>
            )}
          </Link>

          <Button asChild size="sm" className="hidden sm:inline-flex h-9 rounded-full px-3.5 text-xs">
            <Link to="/menu">{lang === "ar" ? "اطلب الآن" : "Order Now"}</Link>
          </Button>

          <button
            className="grid h-8.5 w-8.5 sm:h-9 sm:w-9 place-items-center rounded-full border border-border bg-card lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label="القائمة"
            aria-expanded={open}
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {open && (
        <nav className="border-t border-border bg-background lg:hidden animate-rise" aria-label="قائمة الجوال">
          <div className="container-site grid gap-1 py-3">
            <button
              onClick={() => {
                toggleLang();
                setOpen(false);
              }}
              className="flex items-center justify-between rounded-xl px-4 py-2.5 text-sm font-medium hover:bg-secondary text-foreground text-start cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-sky" />
                <span>{lang === "ar" ? "اللغة / Language" : "Language / اللغة"}</span>
              </span>
              <span className="rounded-md bg-secondary px-2.5 py-1 text-xs font-bold text-secondary-foreground border border-border">
                {lang === "ar" ? "English" : "العربية"}
              </span>
            </button>

            {NAV.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                onClick={() => setOpen(false)}
                activeOptions={{ exact: n.to === "/" }}
                className="rounded-xl px-4 py-2.5 text-sm font-medium hover:bg-secondary"
                activeProps={{ className: "bg-secondary text-secondary-foreground font-bold" }}
              >
                {n.label}
              </Link>
            ))}
            <Button asChild size="sm" className="mt-2 h-10 w-full rounded-xl">
              <Link to="/menu" onClick={() => setOpen(false)}>
                {lang === "ar" ? "اطلب الآن" : "Order Now"}
              </Link>
            </Button>
          </div>
        </nav>
      )}
    </header>
  );
}
