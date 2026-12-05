export function Logo({
  className = "",
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  return (
    <div className={`flex shrink-0 items-center gap-2.5 ${className}`}>
      <img
        src="/images/douglas-xports-logo.png"
        alt="Douglas Oakports"
        className={compact ? "h-9 w-auto shrink-0" : "h-10 w-auto shrink-0"}
        loading="eager"
      />
      {!compact && (
        <div className="hidden shrink-0 flex-col leading-none whitespace-nowrap sm:flex">
          <span className="font-display text-sm font-bold uppercase tracking-[0.14em] text-foreground xl:text-base">
            Douglas <span className="text-primary">Oakports</span>
          </span>
          <span className="hidden text-[9px] uppercase tracking-[0.18em] text-muted-foreground xl:block">
            Ribeirão Preto · Ótica &amp; Oficina
          </span>
        </div>
      )}
    </div>
  );
}
