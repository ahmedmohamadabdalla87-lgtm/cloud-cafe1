import { useState, useEffect } from "react";
import { Download, X, Share2, PlusSquare } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // التأكد إذا كان المستخدم فتح التطبيق وهو مثبت بالفعل
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as any).standalone === true;

    if (isStandalone) return;

    // إذا أغلق المستخدم النافذة سابقاً في هذه الجلسة لا نظهرها مرة أخرى
    const isDismissed = sessionStorage.getItem("pwa_install_dismissed");
    if (isDismissed) return;

    // التحقق من أجهزة iOS (آيفون وآيباد)
    const isIosDevice =
      /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;

    if (isIosDevice) {
      setIsIOS(true);
      setShowPrompt(true);
      return;
    }

    // لهواتف أندرويد وكروم
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowPrompt(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choiceResult = await deferredPrompt.userChoice;
    if (choiceResult.outcome === "accepted") {
      setShowPrompt(false);
    }
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    sessionStorage.setItem("pwa_install_dismissed", "true");
    setShowPrompt(false);
  };

  if (!showPrompt) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 z-40 mx-auto max-w-md animate-in fade-in slide-in-from-bottom-5 duration-300">
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-sky/30 bg-deep/95 p-3.5 text-deep-foreground shadow-2xl backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky/20 text-sky">
            <Download className="h-5 w-5" />
          </div>
          <div className="text-right">
            <p className="text-sm font-bold">تثبيت تطبيق Cloud Café</p>
            {isIOS ? (
              <p className="flex flex-wrap items-center gap-1 text-xs text-sky-soft/90">
                اضغط <Share2 className="inline h-3.5 w-3.5" /> ثم اختر "إضافة للشاشة الرئيسية" <PlusSquare className="inline h-3.5 w-3.5" />
              </p>
            ) : (
              <p className="text-xs text-sky-soft/80">ثبّت التطبيق لتصفح وطلب أسرع بدون متصفح</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!isIOS && deferredPrompt && (
            <button
              onClick={handleInstallClick}
              className="rounded-xl bg-sky px-3 py-1.5 text-xs font-bold text-deep transition hover:brightness-110 active:scale-95"
            >
              تثبيت
            </button>
          )}
          <button
            onClick={handleDismiss}
            aria-label="إغلاق"
            className="rounded-lg p-1.5 text-sky-soft/70 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
