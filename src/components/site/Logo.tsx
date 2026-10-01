export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <svg viewBox="0 0 48 48" className="h-10 w-10 shrink-0" aria-hidden>
        <circle cx="24" cy="24" r="24" className="fill-sky" />
        <path
          d="M14 30a6 6 0 0 1 1.2-11.9A8 8 0 0 1 30.6 16a6.5 6.5 0 0 1 3.4 12.4V30Z"
          className="fill-cloud"
        />
        <path d="M18 31h14v3a4 4 0 0 1-4 4h-6a4 4 0 0 1-4-4Z" className="fill-coffee" />
      </svg>
      <span className="min-w-0 leading-tight">
        <span className={`block truncate font-latin text-lg font-semibold ${inverted ? "text-deep-foreground" : "text-deep"}`}>
          Cloud Café
        </span>
        <span className={`block truncate text-xs ${inverted ? "text-deep-foreground/70" : "text-muted-foreground"}`}>
          كلاود كافيه
        </span>
      </span>
    </span>
  );
}
