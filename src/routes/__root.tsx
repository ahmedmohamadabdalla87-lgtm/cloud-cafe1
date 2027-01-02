import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import fontCss from "../fonts.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { LanguageProvider, useLanguage } from "@/lib/language";
import { BranchProvider } from "@/lib/branch";
import { CartProvider } from "@/lib/cart";
import { FavoritesProvider } from "@/lib/favorites";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { BranchThemeSync, BranchWelcomeModal } from "@/components/site/BranchWelcomeModal";
import { BranchDisplaySync } from "@/components/site/BranchDisplaySync";
import { Toaster } from "@/components/ui/sonner";
import { OfflineBanner } from "@/components/OfflineBanner";
import { InstallPrompt } from "@/components/InstallPrompt";
import { settingsQuery } from "@/lib/site";
import { supabase } from "@/integrations/supabase/client";

function NotFoundComponent() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="font-latin text-7xl font-bold text-deep">404</h1>
        <h2 className="mt-4 text-xl font-semibold">الصفحة غير موجودة</h2>
        <p className="mt-2 text-sm text-muted-foreground">الصفحة التي تبحث عنها غير موجودة أو تم نقلها.</p>
        <Link to="/" className="mt-6 inline-flex rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground">
          العودة للرئيسية
        </Link>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold text-deep">تعذر تحميل الصفحة</h1>
        <p className="mt-2 text-sm text-muted-foreground">حدث خطأ أو قد تكون غير متصل بالإنترنت.</p>
        <button
          onClick={() => {
            router.invalidate();
            reset();
          }}
          className="mt-6 inline-flex rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
        >
          إعادة المحاولة
        </button>
      </div>
    </div>
  );
}

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "CafeOrCoffeeShop",
  name: "Cloud Café | كلاود كافيه",
  telephone: "+249912620934",
  address: {
    "@type": "PostalAddress",
    streetAddress: "MGXC+F9P, Nile Street",
    addressLocality: "Omdurman",
    addressCountry: "SD",
  },
  hasMap: "https://www.google.com/maps/search/?api=1&query=MGXC%2BF9P%2C%20Omdurman%2C%20Sudan",
  aggregateRating: { "@type": "AggregateRating", ratingValue: 3.6, reviewCount: 14 },
};

// يُطبَّق هذا السكربت قبل رسم الصفحة، فيعيد ألوان آخر فرع اختاره الزبون
// من الذاكرة المحلية إلى وسم <style> في الرأس.
const BRANCH_THEME_BOOTSTRAP = `(function(){try{
var p=location.pathname;
if(p.indexOf('/admin')===0||p==='/reset-password')return;
var raw=localStorage.getItem('cloud-branch-theme-vars');
if(!raw)return;
var v=JSON.parse(raw);
var allow=['--sky','--sky-soft','--deep','--primary','--coffee','--coffee-soft','--background','--muted','--secondary','--accent','--border','--ring','--gradient-sky','--gradient-deep'];
var css='';
for(var i=0;i<allow.length;i++){var k=allow[i];if(typeof v[k]==='string')css+=k+':'+v[k]+';';}
if(!css)return;
var s=document.createElement('style');
s.id='cloud-branch-theme';
s.textContent=':root{'+css+'}';
document.head.appendChild(s);
}catch(e){}})();`;

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Cloud Café | كلاود كافيه – أم درمان" },
      { name: "description", content: "كلاود كافيه في شارع النيل بأم درمان — مشروبات وأطعمة في أجواء مريحة. اطلب أونلاين." },
      { property: "og:locale", content: "ar_SD" },
      { property: "og:site_name", content: "Cloud Café" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#1f2f5c" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "stylesheet", href: fontCss },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "manifest", href: "/manifest.json" },
    ],
    scripts: [{ type: "application/ld+json", children: JSON.stringify(jsonLd) }],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: BRANCH_THEME_BOOTSTRAP }} />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function MainLayout() {
  const { dir } = useLanguage();
  const router = useRouter();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isAdmin = pathname.startsWith("/admin") || pathname === "/reset-password";

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      router.preloadRoute({ to: "/menu" });
      router.preloadRoute({ to: "/cart" });
      router.preloadRoute({ to: "/favorites" });
      router.preloadRoute({ to: "/" });
    } catch {}
  }, [router]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const frame = window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pathname]);

  if (isAdmin) {
    return (
      <>
        <BranchThemeSync active={false} />
        <Outlet />
        <OfflineBanner />
        <Toaster position="top-center" richColors dir="rtl" />
      </>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <BranchThemeSync active={true} />
      <BranchDisplaySync />
      <BranchWelcomeModal />
      <SiteHeader />
      <main className="flex-1">
        <Outlet />
      </main>
      <SiteFooter />
      <InstallPrompt />
      <OfflineBanner />
      <Toaster position="top-center" richColors dir={dir} />
    </div>
  );
}

function PrefetchInitialData() {
  const { queryClient } = Route.useRouteContext();

  useEffect(() => {
    queryClient.prefetchQuery(settingsQuery);
  }, [queryClient]);

  return null;
}

function RecoveryRedirect() {
  const router = useRouter();
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    if (hash.get("type") === "recovery" && window.location.pathname !== "/reset-password") {
      window.location.replace(`${window.location.origin}/reset-password${window.location.hash}`);
      return;
    }
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") sessionStorage.removeItem("cloud-recovery-user");
      if (event === "PASSWORD_RECOVERY" && session) {
        sessionStorage.setItem("cloud-recovery-user", session.user.id);
        if (window.location.pathname !== "/reset-password") {
          void router.navigate({ to: "/reset-password", replace: true });
        }
      }
    });
    return () => data.subscription.unsubscribe();
  }, [router]);
  return null;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <BranchProvider>
          <CartProvider>
            <FavoritesProvider>
              <RecoveryRedirect />
              <PrefetchInitialData />
              <MainLayout />
            </FavoritesProvider>
          </CartProvider>
        </BranchProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
}
