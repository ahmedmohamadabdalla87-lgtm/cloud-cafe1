import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  BarChart3, Image, Landmark, Loader2, LogOut, MessageSquareQuote, Receipt, Settings, ShoppingCart, Tags, UtensilsCrossed, Menu as MenuIcon, X, Users, History, ChefHat, Percent, TrendingUp, QrCode,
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
import { AdminTables } from "@/components/admin/Tables";
import { registerStaffWithInviteCode } from "@/lib/staff.functions";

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
  { id: "tables", label: "الطاولات و QR", icon: QrCode, perm: "settings" },
  { id: "banks", label: "الحسابات البنكية", icon: Landmark, perm: "banks" },
  { id: "gallery", label: "معرض الصور", icon: Image, perm: "content" },
  { id: "reviews", label: "التقييمات", icon: MessageSquareQuote, perm: "content" },
  { id: "settings", label: "معلومات الكافيه والإعدادات", icon: Settings, perm: "settings" },
  { id: "staff", label: "الموظفون والصلاحيات", icon: Users, perm: "staff" },
  { id: "logs", label: "سجل النشاط", icon: History, perm: "logs" },
] as const;

type Tab = (typeof TABS)[number]["id"];

function AdminPage() {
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
  }, [session?.user.id]);

  if (!ready || (session && isAdmin === null))
    return <div className="grid min-h-screen place-items-center"><Loader2 className="h-8 w-8 animate-spin text-sky" /></div>;
  if (!session) return <Login />;
  if (!isAdmin)
    return (
      <div className="grid min-h-screen place-items-center bg-gradient-sky p-6 text-center">
        <div className="max-w-sm rounded-3xl bg-card p-8 shadow-float">
          <h1 className="text-2xl font-bold text-deep">غير مصرح</h1>
          <p className="mt-2 text-sm text-muted-foreground">هذا الحساب لا يملك صلاحيات الإدارة.</p>
          <Button className="mt-6" onClick={() => supabase.auth.signOut()}>تسجيل الخروج</Button>
        </div>
      </div>
    );
  return <Dashboard email={session.user.email ?? ""} userId={session.user.id} perms={perms} />;
}

{function Login() {
  const [mode, setMode] = useState<"in" | "up" | "forgot" | "reset">("in");
  const [busy, setBusy] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteCode, setInviteCode] = useState("");
  const [pendingUser, setPendingUser] = useState<{ email: string; password: string; name: string } | null>(null);
  
  // حالات نسيت كلمة المرور
  const [forgotEmail, setForgotEmail] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email")).trim();
    const password = String(f.get("password") || "");
    const name = String(f.get("name") || "").trim();

    if (mode === "in") {
      if (password.length < 8) return toast.error("كلمة المرور يجب أن تكون 8 أحرف على الأقل");
      setBusy(true);
      try {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) toast.error("بيانات الدخول غير صحيحة");
      } finally {
        setBusy(false);
      }
    } else if (mode === "up") {
      if (password.length < 8) return toast.error("كلمة المرور يجب أن تكون 8 أحرف على الأقل");
      setPendingUser({ email, password, name });
      setInviteCode("");
      setShowInviteModal(true);
    }
  }

  // إرسال رمز استعادة كلمة المرور
  async function handleSendResetCode(e: React.FormEvent) {
    e.preventDefault();
    if (!forgotEmail.trim()) return toast.error("يرجى إدخال البريد الإلكتروني المسجل");
    
    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(forgotEmail.trim());
      if (error) {
        toast.error("تعذر إرسال رمز التحقق، تأكد من صحة البريد");
      } else {
        toast.success("تم إرسال رمز التحقق إلى بريدك الإلكتروني بنجاح (صالح 10 دقائق)");
        setMode("reset");
      }
    } catch {
      toast.error("حدث خطأ أثناء إرسال الرمز");
    } finally {
      setBusy(false);
    }
  }

  // التحقق من الرمز وتعيين كلمة المرور الجديدة
  async function handleVerifyAndResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetCode.trim()) return toast.error("يرجى إدخال رمز التحقق المكون من 6 أرقام");
    if (newPassword.length < 8) return toast.error("كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل");

    setBusy(true);
    try {
      const { error: verifyErr } = await supabase.auth.verifyOtp({
        email: forgotEmail.trim(),
        token: resetCode.trim(),
        type: "recovery",
      });

      if (verifyErr) {
        return toast.error("رمز التحقق غير صحيح أو انتهت صلاحيته");
      }

      const { error: updateErr } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateErr) {
        return toast.error("تعذر تحديث كلمة المرور");
      }

      toast.success("تم تغيير كلمة المرور بنجاح! يمكنك الآن تسجيل الدخول.");
      setMode("in");
      setForgotEmail("");
      setResetCode("");
      setNewPassword("");
    } catch {
      toast.error("حدث خطأ أثناء استعادة كلمة المرور");
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!pendingUser) return;
    if (!inviteCode.trim()) return toast.error("يرجى إدخال رمز التفعيل");

    setBusy(true);
    try {
      const res = await registerStaffWithInviteCode({
        data: {
          email: pendingUser.email,
          password: pendingUser.password,
          display_name: pendingUser.name,
          code: inviteCode.trim(),
        },
      });

      if (!res.ok) {
        return toast.error(res.error);
      }

      toast.success("تم تفعيل حسابك بنجاح! جاري تسجيل الدخول...");
      setShowInviteModal(false);

      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: pendingUser.email,
        password: pendingUser.password,
      });

      if (signInErr) {
        toast.error("تم التفعيل. يرجى تسجيل الدخول بكلمة المرور التي اخترتها.");
        setMode("in");
      }
    } catch {
      toast.error("حدث خطأ أثناء تفعيل الحساب");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-gradient-sky p-6">
      <div className="w-full max-w-sm space-y-5 rounded-3xl bg-card p-8 shadow-float">
        <Link to="/"><Logo /></Link>
        <div>
          <h1 className="text-2xl font-bold text-deep">مركز الإدارة</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {mode === "in" && "سجّل الدخول للمتابعة"}
            {mode === "up" && "إنشاء حساب موظف جديد"}
            {mode === "forgot" && "استعادة كلمة المرور"}
            {mode === "reset" && "أدخل رمز التحقق وكلمة المرور الجديدة"}
          </p>
        </div>

        {/* نموذج تسجيل الدخول أو موظف جديد */}
        {(mode === "in" || mode === "up") && (
          <form onSubmit={submit} className="space-y-4">
            {mode === "up" && (
              <div className="space-y-2">
                <Label>الاسم (اختياري)</Label>
                <Input name="name" placeholder="اسم الموظف" className="h-12" />
              </div>
            )}

            <div className="space-y-2">
              <Label>البريد الإلكتروني</Label>
              <Input name="email" type="email" dir="ltr" required className="h-12" autoComplete="email" />
            </div>

            <div className="space-y-2">
              <Label>كلمة المرور</Label>
              <Input
                name="password"
                type="password"
                dir="ltr"
                required
                minLength={8}
                className="h-12"
                autoComplete={mode === "in" ? "current-password" : "new-password"}
              />
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy && <Loader2 className="animate-spin ml-2" />}
              {mode === "in" ? "دخول" : "متابعة تفعيل الحساب"}
            </Button>
          </form>
        )}

        {/* نموذج طلب رمز الاستعادة */}
        {mode === "forgot" && (
          <form onSubmit={handleSendResetCode} className="space-y-4">
            <div className="space-y-2">
              <Label>البريد الإلكتروني المسجل</Label>
              <Input
                type="email"
                dir="ltr"
                required
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                placeholder="name@cloudcafe.com"
                className="h-12"
              />
            </div>
            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy && <Loader2 className="animate-spin ml-2" />}
              إرسال رمز التحقق
            </Button>
          </form>
        )}

        {/* نموذج إدخال رمز التحقق وكلمة المرور الجديدة */}
        {mode === "reset" && (
          <form onSubmit={handleVerifyAndResetPassword} className="space-y-4">
            <div className="space-y-2">
              <Label>رمز التحقق (6 أرقام)</Label>
              <Input
                type="text"
                dir="ltr"
                required
                maxLength={6}
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value.trim())}
                placeholder="123456"
                className="h-12 text-center text-lg font-bold tracking-widest"
              />
            </div>
            <div className="space-y-2">
              <Label>كلمة المرور الجديدة</Label>
              <Input
                type="password"
                dir="ltr"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="h-12"
              />
            </div>
            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy && <Loader2 className="animate-spin ml-2" />}
              تأكيد وتغيير كلمة المرور
            </Button>
          </form>
        )}

        {/* روابط التنقل في الأسفل */}
        <div className="pt-2 border-t border-border/50 space-y-2 text-center text-sm">
          {mode === "in" ? (
            <>
              <button
                type="button"
                className="block w-full text-muted-foreground hover:text-deep transition-colors cursor-pointer"
                onClick={() => setMode("forgot")}
              >
                نسيت كلمة المرور؟
              </button>
              <button
                type="button"
                className="block w-full text-deep font-medium underline cursor-pointer"
                onClick={() => setMode("up")}
              >
                موظف جديد؟ انضم عبر رمز التفعيل
              </button>
            </>
          ) : (
            <button
              type="button"
              className="text-deep font-medium underline cursor-pointer"
              onClick={() => setMode("in")}
            >
              العودة لتسجيل الدخول
            </button>
          )}
        </div>
      </div>

      {/* نافذة إدخال رمز تفعيل الموظفين */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-3xl bg-card p-6 shadow-2xl border border-border space-y-4">
            <div className="text-center space-y-1">
              <h2 className="text-xl font-bold text-deep">رمز تفعيل الموظفين</h2>
              <p className="text-xs text-muted-foreground">
                يرجى إدخال رمز الانضمام السري المعتمد لإنشاء وتفعيل حسابك في النظام.
              </p>
            </div>

            <form onSubmit={handleConfirmInvite} className="space-y-4">
              <div className="space-y-1">
                <Input
                  autoFocus
                  placeholder="مثال: CLOUD10"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  className="h-12 text-center text-lg font-bold tracking-widest uppercase"
                  dir="ltr"
                  required
                />
              </div>

              <div className="flex gap-2">
                <Button type="submit" className="flex-1" disabled={busy}>
                  {busy ? <Loader2 className="animate-spin ml-2" /> : null} تأكيد وتفعيل
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowInviteModal(false)}
                  disabled={busy}
                >
                  إلغاء
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function Dashboard({ email, userId, perms }: { email: string; userId: string; perms: string[] }) {
  const allowed = TABS.filter((t) => !t.perm || perms.includes("*") || perms.includes(t.perm));
  const can = (p: string) => perms.includes("*") || perms.includes(p);
  const [tab, setTab] = useState<Tab>("overview");
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
  }

  const nav = (
    <nav className="space-y-1">
      {allowed.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          onClick={() => { setTab(id); setOpen(false); }}
          className={cn(
            "flex w-full items-center gap-3 rounded-xl px-4 py-3 text-right text-sm font-medium transition",
            tab === id ? "bg-sidebar-primary text-sidebar-primary-foreground" : "text-sidebar-foreground/80 hover:bg-sidebar-accent",
          )}
        >
          <Icon className="h-4 w-4 shrink-0" /> {label}
        </button>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-muted/40 lg:grid lg:grid-cols-[270px_1fr]">
      <aside className="hidden h-screen flex-col gap-6 bg-sidebar p-5 lg:sticky lg:top-0 lg:flex">
        <Logo inverted />
        <div className="flex-1 overflow-y-auto">{nav}</div>
        <div className="space-y-2 border-t border-sidebar-border pt-4 text-xs text-sidebar-foreground/70">
          <p className="truncate" dir="ltr">{email}</p>
          <div className="flex gap-2">
            <Link to="/" className="rounded-full bg-sidebar-accent px-3 py-2 text-sidebar-foreground">عرض الموقع</Link>
            <button onClick={signOut} className="flex items-center gap-1 rounded-full bg-sidebar-accent px-3 py-2 text-sidebar-foreground"><LogOut className="h-3 w-3" /> خروج</button>
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between bg-sidebar p-4 lg:hidden">
        <Logo inverted />
        <button onClick={() => setOpen(!open)} className="grid h-11 w-11 place-items-center rounded-full bg-sidebar-accent text-sidebar-foreground" aria-label="القائمة">
          {open ? <X className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
        </button>
      </header>
      {open && (
        <div className="space-y-4 bg-sidebar p-4 lg:hidden">
          {nav}
          <button onClick={signOut} className="flex items-center gap-2 px-4 text-sm text-sidebar-foreground"><LogOut className="h-4 w-4" /> تسجيل الخروج</button>
        </div>
      )}

      <main className="min-w-0 p-4 md:p-8">
        <h1 className="mb-6 text-2xl font-bold text-deep md:text-3xl">{TABS.find((t) => t.id === tab)?.label}</h1>
        {tab === "overview" && <AdminOverview onGo={(t) => allowed.some((a) => a.id === t) && setTab(t as Tab)} canOrders={can("orders") || can("payments")} />}
        {tab === "analytics" && <AdminAnalytics />}
        {tab === "orders" && <AdminOrders canDelete={can("orders")} />}
        {tab === "receipts" && <AdminReceipts />}
        {tab === "products" && <AdminProducts />}
        {tab === "kitchen" && <AdminKitchen />}
        {tab === "categories" && <AdminCategories />}
        {tab === "discounts" && <AdminDiscounts />}
        {tab === "tables" && <AdminTables />}
        {tab === "banks" && <AdminBanks />}
        {tab === "gallery" && <AdminGallery />}
        {tab === "reviews" && <AdminReviews />}
        {tab === "settings" && <AdminSettings />}
        {tab === "staff" && <AdminStaff selfId={userId} />}
        {tab === "logs" && <AdminLogs />}
      </main>
    </div>
  );
}
