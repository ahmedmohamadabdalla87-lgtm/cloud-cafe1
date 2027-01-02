import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { MapPin, Phone } from "lucide-react";
import { useBranch } from "@/lib/branch";
import { DEFAULT_SETTINGS, branchSettingsQuery, mergeBranchSettings, settingsQuery, telLink } from "@/lib/site";
import { useLanguage } from "@/lib/language";
import { Logo } from "./Logo";
import { NAV } from "./SiteHeader";

export function SiteFooter() {
  const { branch, branchId, display } = useBranch();
  const { data: baseSettings = DEFAULT_SETTINGS } = useQuery(settingsQuery);
  const { data: branchSettings } = useQuery(branchSettingsQuery(branchId));
  const { t } = useLanguage();
  const s = mergeBranchSettings(baseSettings, branchSettings, branch);

  const description = display?.hero_description ?? s.hero_description;
  const plusCode = display?.plus_code ?? s.plus_code;
  const address = display?.address ?? s.address;
  const phone = display?.phone ?? s.phone;

  return (
    <footer className="mt-24 bg-gradient-deep text-deep-foreground">
      <div className="container-site grid gap-10 py-14 md:grid-cols-3">
        <div className="space-y-4">
          <Logo inverted />
          <p className="max-w-xs text-sm text-deep-foreground/70">{description}</p>
        </div>
        <nav className="grid grid-cols-2 gap-2 text-sm" aria-label={t("روابط")}>
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} className="text-deep-foreground/75 hover:text-deep-foreground">
              {t(n.label)}
            </Link>
          ))}
        </nav>
        <address className="space-y-3 text-sm not-italic text-deep-foreground/80">
          <p className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-sky" />
            <span>
              <span dir="ltr" className="font-latin">{plusCode}</span> — {address}
            </span>
          </p>
          <a href={telLink(phone)} className="flex items-center gap-2 hover:text-deep-foreground">
            <Phone className="h-4 w-4 text-sky" />
            <span dir="ltr">{phone}</span>
          </a>
        </address>
      </div>
      <div className="border-t border-deep-foreground/10 py-5 text-center text-xs text-deep-foreground/60">
        © {new Date().getFullYear()} Cloud Café · كلاود كافيه — {t("جميع الحقوق محفوظة")}
        <span className="mx-2">·</span>
        <Link to="/admin" className="hover:text-deep-foreground">{t("الإدارة")}</Link>
      </div>
    </footer>
  );
}
