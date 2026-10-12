import { Link } from "@tanstack/react-router";
import { Heart, Menu, Moon, ShoppingBag, Sun, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useCart } from "@/lib/cart";
import { useFavorites } from "@/lib/favorites";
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
  const { count } = useCart();
  const { count: favCount } = useFavorites();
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

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-xl">
      <div className="container-site grid h-18 grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-3 lg:flex lg:justify-between">
        <Link to="/" className="min-w-0" onClick={() => setOpen(false)}>
          <Logo />
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="التنقل الرئيسي">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeOptions={{ exact: n.to === "/" }}
              className="rounded-full px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              activeProps={{ className: "bg-secondary text-secondary-foreground" }}
            >
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {/* زر التبديل الليلي/النهاري */}
          <button
            onClick={toggleTheme}
            aria-label={isDark ? "التحويل للوضع النهاري" : "التحويل للوضع الليلي"}
            className="grid h-11 w-11 place-items-center rounded-full border border-border bg-card text-foreground transition hover:bg-secondary cursor-pointer"
          >
            {isDark ? <Sun className="h-5 w-5 text-amber-400" /> : <Moon className="h-5 w-5 text-deep" />}
          </button>

          {/* زر المفضلة */}
          <Link
            to="/favorites"
            aria-label={`المفضلة (${favCount})`}
            className="relative grid h-11 w-11 place-items-center rounded-full border border-border bg-card transition hover:bg-secondary"
          >
            <Heart className="h-5 w-5 text-red-500" />
            {favCount > 0 && (
              <span className="absolute -top-1 -left-1 grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[11px] font-bold text-white">
                {favCount}
              </span>
            )}
          </Link>

          {/* زر السلة */}
          <Link
            to="/cart"
            aria-label={`السلة (${count})`}
            className="relative grid h-11 w-11 place-items-center rounded-full border border-border bg-card transition hover:bg-secondary"
          >
            <ShoppingBag className="h-5 w-5" />
            {count > 0 && (
              <span className="absolute -top-1 -left-1 grid h-5 min-w-5 place-items-center rounded-full bg-coffee px-1 text-[11px] font-bold text-deep-foreground">
                {count}
              </span>
            )}
          </Link>

          <Button asChild className="hidden sm:inline-flex">
            <Link to="/menu">اطلب الآن</Link>
          </Button>

          <button
            className="grid h-11 w-11 place-items-center rounded-full border border-border bg-card lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label="القائمة"
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <nav className="border-t border-border bg-background lg:hidden animate-rise" aria-label="قائمة الجوال">
          <div className="container-site grid gap-1 py-4">
            {NAV.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                onClick={() => setOpen(false)}
                activeOptions={{ exact: n.to === "/" }}
                className="rounded-xl px-4 py-3 text-base font-medium hover:bg-secondary"
                activeProps={{ className: "bg-secondary text-secondary-foreground" }}
              >
                {n.label}
              </Link>
            ))}
            <Button asChild size="lg" className="mt-2">
              <Link to="/menu" onClick={() => setOpen(false)}>اطلب الآن</Link>
            </Button>
          </div>
        </nav>
      )}
    </header>
  );
}
