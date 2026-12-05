import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, LockKeyhole } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/site/Logo";
import { validateRecoveryPassword } from "@/lib/password-recovery";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [
    { title: "استعادة كلمة المرور | Cloud Café" },
    { name: "description", content: "تعيين كلمة مرور جديدة لحسابك في كلاود كافيه عبر رابط الاستعادة الآمن." },
    { property: "og:title", content: "استعادة كلمة المرور | Cloud Café" },
    { property: "og:description", content: "استعادة الوصول إلى حساب موظف كلاود كافيه." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const [status, setStatus] = useState<"loading" | "ready" | "invalid" | "done">("loading");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const query = new URLSearchParams(window.location.search);
    if (hash.has("error") || query.has("error")) {
      sessionStorage.removeItem("cloud-recovery-user");
      setStatus("invalid");
      return;
    }
    // The auth client exchanges the email link before getUser validates the session.
    supabase.auth.getUser().then(({ data, error }) => {
      if (active) setStatus(!error && data.user && sessionStorage.getItem("cloud-recovery-user") === data.user.id ? "ready" : "invalid");
    }).catch(() => { if (active) setStatus("invalid"); });
    return () => { active = false; };
  }, []);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || status !== "ready") return;
    const validation = validateRecoveryPassword(password, confirmation);
    if (validation) return toast.error(validation);
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        toast.error("تعذر تغيير كلمة المرور. اطلب رابط استعادة جديداً وحاول مرة أخرى.");
        return;
      }
      setPassword("");
      setConfirmation("");
      await supabase.auth.signOut({ scope: "local" });
      setStatus("done");
      toast.success("تم تغيير كلمة المرور بنجاح");
    } catch {
      toast.error("تعذر الاتصال، حاول مرة أخرى");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-gradient-sky p-6">
      <div className="w-full max-w-sm space-y-5 rounded-3xl bg-card p-8 shadow-float">
        <Link to="/"><Logo /></Link>
        <h1 className="text-2xl font-bold text-deep">كلمة المرور الجديدة</h1>
        {status === "loading" && <Loader2 aria-label="جارٍ التحقق من رابط الاستعادة" className="mx-auto animate-spin text-sky" />}
        {status === "invalid" && <>
          <p role="alert" className="text-sm text-muted-foreground">رابط الاستعادة غير صالح أو انتهت صلاحيته. اطلب رابطاً جديداً من «نسيت كلمة المرور؟».</p>
          <Button asChild className="w-full"><Link to="/admin">العودة لتسجيل الدخول</Link></Button>
        </>}
        {status === "done" && <>
          <p role="status" className="text-sm text-muted-foreground">تم تغيير كلمة المرور بنجاح. يمكنك الآن تسجيل الدخول بكلمة المرور الجديدة.</p>
          <Button asChild className="w-full"><Link to="/admin">تسجيل الدخول</Link></Button>
        </>}
        {status === "ready" && <form onSubmit={save} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="recovery-password">كلمة المرور الجديدة</Label>
            <PasswordInput id="recovery-password" dir="ltr" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} className="h-12" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="recovery-confirmation">تأكيد كلمة المرور الجديدة</Label>
            <PasswordInput id="recovery-confirmation" dir="ltr" autoComplete="new-password" minLength={8} required value={confirmation} onChange={(e) => setConfirmation(e.target.value)} className="h-12" />
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <LockKeyhole />} حفظ كلمة المرور
          </Button>
        </form>}
      </div>
    </div>
  );
}