import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  BarChart3, Image, Landmark, Loader2, LogOut, MessageSquareQuote, Receipt, Settings, ShoppingCart, Tags, UtensilsCrossed, Menu as MenuIcon, X, Users, History, ChefHat, Percent, TrendingUp, WifiOff, RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/site/Logo";
import { cn } from "@/lib/utils";
import { AdminOverview } from "@/components/admin/Overview";
import { AdminAnalytics } from "@/components/admin/Analytics";
import { AdminOrders } from "@/components/admin/Orders";
import { AdminReceipts } from "@/components/admin/Receipts";
import { AdminProducts, AdminCategories } from "@/components/admin/Menu";
import { AdminBanks } from "@/components/admin/Banks";
import { AdminGallery } from "@/components/admin/Gallery";
import { AdminReviews } from "@/components/admin/Reviews";
import { AdminSettings } from "@/components/admin/SettingsForm";
import { AdminStaff } from "@/components/admin/Staff";
import { AdminLogs } from "@/components/admin/Logs";
import { AdminKitchen } from "@/components/admin/Kitchen";
import { AdminDiscounts } from "@/components/admin/Discounts";
import { registerStaffWithInviteCode } from "@/lib/staff.functions";
import { useOnline } from "@/hooks/use-online";

export const Route = createFileRoute("/admin")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "مركز الإدارة | Cloud Café" },
      { name: "description", content: "لوحة إدارة كلاود كافيه." },
      { property: "og:title", content: "مركز الإدارة | Cloud Café" },
      { property: "og:description", content: "لوحة إدارة كلاود كافيه." },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminPage,
});

const TABS = [
  { id: "overview", label: "نظرة عامة", icon: BarChart3, perm: null },
  { id: "analytics", label: "التقارير والمبيعات", icon: TrendingUp, perm: "orders" },
  { id: "orders", label: "الطلبات", icon: ShoppingCart, perm: "orders" },
  { id: "receipts", label: "الإيصالات والمدفوعات", icon: Receipt, perm: "payments" },
  { id: "products", label: "المنتجات", icon: UtensilsCrossed, perm: "products" },
  { id: "kitchen", label: "المطبخ", icon: ChefHat, perm: "kitchen" },
  { id: "categories", label: "التصنيفات", icon: Tags, perm: "products" },
  { id: "discounts", label: "الخصومات والكوبونات", icon: Percent, perm: "discounts" },
  { id: "banks", label: "الحسابات البنكية", icon: Landmark, perm: "banks" },
  { id: "gallery", label: "معرض الصور", icon: Image, perm: "content" },
  { id: "reviews", label: "التقييمات", icon: MessageSquareQuote, perm: "content" },
  { id: "settings", label: "معلومات الكافيه والإعدادات", icon: Settings, perm: "settings" },
  { id: "staff", label: "الموظفون والصلاحيات", icon: Users, perm: "staff" },
  { id: "logs", label: "سجل النشاط", icon: History, perm: "logs" },
] as const;

type Tab = (typeof TABS)[number]["id"];

function AdminPage() {
  const isOnline = useOnline();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [perms, setPerms] = useState<string[]>([]);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setIsAdmin(null); return; }
    setIsAdmin(null);
    (async () => {
      const uid = session.user.id;
      const { data: owner } = await supabase.rpc("claim_first_admin");
      if (owner) { setPerms(["*"]); setIsAdmin(true); return; }
      const { data: staff } = await supabase.rpc("is_staff", { _uid: uid });
      if (!staff) { setIsAdmin(false); return; }
      const { data: p } = await supabase.from("staff_permissions").select("permission").eq("user_id", uid);
      setPerms((p ?? []).map((x: { permission: string }) => x.permission));
      setIsAdmin(true);
    })();
  }, [session]);

  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [menuOpen, setMenuOpen] = useState(false);
  const qc = useQueryClient();

  if (!isOnline) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center bg-background">
        <div className="rounded-full bg-destructive/10 p-5 text-destructive mb-4 shadow-sm">
          <WifiOff className="h-10 w-10 animate-bounce" />
        </div>
        <h1 className="font-display text-2xl font-bold">لا يوجد اتصال بالإنترنت</h1>
        <p className="mt-2 max-w-md text-sm text-muted-foreground leading-relaxed">
          لوحة الإدارة والمطبخ تتطلب اتصالاً مباشراً بالإنترنت لاستقبال الطلبات الفورية وتحديث الحالات.
        </p>
        <Button
          onClick={() => window.location.reload()}
          className="mt-6 flex items-center gap-2"
        >
          <RefreshCw className="h-4 w-4" />
          إعادة المحاولة
        </Button>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!session) {
    return <AdminAuth />;
  }

  if (isAdmin === null) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (isAdmin === false) {
    return (
      <div className="container-site py-20 text-center">
        <h1 className="font-display text-2xl">غير مصرح لك بالوصول</h1>
        <p className="mt-2 text-muted-foreground">هذا الحساب ليس لديه صلاحيات موظف أو مدير.</p>
        <Button onClick={() => supabase.auth.signOut()} className="mt-6">تسجيل الخروج</Button>
      </div>
    );
  }

  const hasPerm = (p: string | null) => !p || perms.includes("*") || perms.includes(p);
  const visibleTabs = TABS.filter((t) => hasPerm(t.perm));

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button className="md:hidden" onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X className="h-6 w-6" /> : <MenuIcon className="h-6 w-6" />}
          </button>
          <Logo />
          <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">لوحة الإدارة</span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
            <Link to="/">زيارة الموقع</Link>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              await supabase.auth.signOut();
              qc.clear();
            }}
          >
            <LogOut className="h-4 w-4 ml-1" /> خروج
          </Button>
        </div>
      </header>

      <div className="flex">
        <aside
          className={cn(
            "fixed inset-y-16 right-0 z-30 w-64 border-l border-border bg-card p-4 transition-transform md:static md:translate-x-0 md:min-h-[calc(100vh-60px)]",
            menuOpen ? "translate-x-0" : "translate-x-full"
          )}
        >
          <nav className="space-y-1">
            {visibleTabs.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => {
                    setActiveTab(t.id);
                    setMenuOpen(false);
                  }}
                  className={cn(
                    "w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                    active ? "bg-primary text-primary-foreground font-bold shadow-sm" : "hover:bg-muted text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {t.label}
                </button>
              );
            })}
          </nav>
        </aside>

        <main className="flex-1 p-4 md:p-8 max-w-7xl mx-auto w-full">
          {activeTab === "overview" && <AdminOverview onNavigate={(t) => setActiveTab(t as Tab)} />}
          {activeTab === "analytics" && <AdminAnalytics />}
          {activeTab === "orders" && <AdminOrders />}
          {activeTab === "receipts" && <AdminReceipts />}
          {activeTab === "products" && <AdminProducts />}
          {activeTab === "kitchen" && <AdminKitchen />}
          {activeTab === "categories" && <AdminCategories />}
          {activeTab === "discounts" && <AdminDiscounts />}
          {activeTab === "banks" && <AdminBanks />}
          {activeTab === "gallery" && <AdminGallery />}
          {activeTab === "reviews" && <AdminReviews />}
          {activeTab === "settings" && <AdminSettings />}
          {activeTab === "staff" && <AdminStaff currentUserId={session.user.id} />}
          {activeTab === "logs" && <AdminLogs />}
        </main>
      </div>
    </div>
  );
}

function AdminAuth() {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);

    try {
      if (isRegister) {
        if (!inviteCode.trim()) {
          toast.error("يرجى إدخال كود الانضمام المعتمد");
          return;
        }

        const res = await registerStaffWithInviteCode({
          data: { email, password, inviteCode },
        });

        if (!res.ok) {
          toast.error(res.error);
          return;
        }

        toast.success("تم إنشاء الحساب وتفعيله بنجاح");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("تم تسجيل الدخول بنجاح");
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "حدث خطأ أثناء المصادقة");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4 bg-muted/20">
      <div className="card-site w-full max-w-md p-8 shadow-lg">
        <div className="text-center mb-6">
          <Logo className="mx-auto" />
          <h1 className="font-display text-2xl font-bold mt-4">
            {isRegister ? "تسجيل حساب موظف جديد" : "تسجيل الدخول للإدارة"}
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            {isRegister ? "أدخل بياناتك مع كود الدعوة المعتمد" : "أدخل بريدك الإلكتروني وكلمة المرور"}
          </p>
        </div>

        <form onSubmit={handleAuth} className="space-y-4">
          <div>
            <Label htmlFor="email">البريد الإلكتروني</Label>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@example.com"
              dir="ltr"
              className="mt-1 text-right"
            />
          </div>

          <div>
            <Label htmlFor="password">كلمة المرور</Label>
            <Input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              dir="ltr"
              className="mt-1"
            />
          </div>

          {isRegister && (
            <div>
              <Label htmlFor="invite">كود الانضمام (Invite Code)</Label>
              <Input
                id="invite"
                type="text"
                required
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder="CLOUD10"
                className="mt-1 font-mono uppercase"
              />
            </div>
          )}

          <Button type="submit" className="w-full mt-2" disabled={busy}>
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : isRegister ? (
              "إنشاء حساب والانضمام"
            ) : (
              "تسجيل الدخول"
            )}
          </Button>
        </form>

        <div className="mt-6 text-center text-xs">
          <button
            type="button"
            onClick={() => setIsRegister(!isRegister)}
            className="text-primary hover:underline font-medium"
          >
            {isRegister ? "لديك حساب بالفعل؟ تسجيل الدخول" : "موظف جديد؟ التسجيل بكود الانضمام"}
          </button>
        </div>
      </div>
    </div>
  );
}
