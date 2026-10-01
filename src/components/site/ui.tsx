import type { ReactNode } from "react";
import { ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function PageHero({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <section className="relative overflow-hidden bg-gradient-sky">
      <CloudShapes />
      <div className="container-site relative py-14 md:py-20 animate-rise">
        {eyebrow && <p className="mb-3 text-sm font-semibold text-coffee">{eyebrow}</p>}
        <h1 className="text-4xl font-bold text-deep md:text-5xl">{title}</h1>
        {children && <div className="mt-4 max-w-2xl text-lg text-muted-foreground">{children}</div>}
      </div>
    </section>
  );
}

export function SectionTitle({ eyebrow, title, className }: { eyebrow?: string; title: string; className?: string }) {
  return (
    <div className={cn("mb-8", className)}>
      {eyebrow && <p className="mb-2 text-sm font-semibold text-coffee">{eyebrow}</p>}
      <h2 className="text-3xl font-bold text-deep md:text-4xl">{title}</h2>
    </div>
  );
}

export function CloudShapes() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="animate-drift absolute -top-10 right-[8%] h-32 w-72 rounded-full bg-cloud/80 blur-2xl" />
      <div className="animate-drift absolute top-24 left-[5%] h-24 w-56 rounded-full bg-cloud/70 blur-2xl [animation-delay:-6s]" />
    </div>
  );
}

export function ImagePlaceholder({ label = "صورة قريباً", className }: { label?: string; className?: string }) {
  return (
    <div
      className={cn(
        "grid place-items-center rounded-2xl border border-dashed border-sky/50 bg-sky-soft/60 text-sky",
        className,
      )}
    >
      <div className="flex flex-col items-center gap-2 text-sm">
        <ImageIcon className="h-7 w-7" />
        <span className="text-muted-foreground">{label}</span>
      </div>
    </div>
  );
}

export function EmptyState({ title, children, icon }: { title: string; children?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="rounded-3xl border border-dashed border-border bg-card/60 px-6 py-14 text-center">
      {icon && <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-secondary text-deep">{icon}</div>}
      <h3 className="text-xl font-semibold text-deep">{title}</h3>
      {children && <div className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}

export function StatusBadge({ children, tone = "default" }: { children: ReactNode; tone?: "default" | "success" | "warning" | "danger" | "info" }) {
  const tones = {
    default: "bg-muted text-muted-foreground",
    success: "bg-success/15 text-success",
    warning: "bg-warning/20 text-coffee",
    danger: "bg-destructive/12 text-destructive",
    info: "bg-sky-soft text-deep",
  };
  return <span className={cn("inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold", tones[tone])}>{children}</span>;
}
