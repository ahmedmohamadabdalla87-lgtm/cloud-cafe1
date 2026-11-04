import { useQuery } from "@tanstack/react-query";
import logoAsset from "@/assets/cloud-logo.png";
import { settingsQuery } from "@/lib/site";

export function Logo({ inverted = false }: { inverted?: boolean }) {
  const { data } = useQuery(settingsQuery);
  const src = data?.logo_url || logoAsset;
  return (
    <span className="flex min-w-0 items-center gap-2 sm:gap-2.5">
      <img
        src={src}
        alt="شعار كلاود كافيه"
        className="h-9 w-9 sm:h-11 sm:w-11 shrink-0 rounded-full bg-cloud object-contain"
      />
      <span className="min-w-0 leading-tight">
        <span className={`block truncate font-latin text-sm font-semibold sm:text-lg ${inverted ? "text-deep-foreground" : "text-deep"}`}>
          Cloud Café
        </span>
        <span className={`block truncate text-[10px] font-medium sm:text-xs ${inverted ? "text-deep-foreground/70" : "text-muted-foreground"}`}>
          كلاود كافيه
        </span>
      </span>
    </span>
  );
}
