export function Logo({
  className = "",
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <img
        src="/images/douglas-xports-logo.png"
        alt="Douglas Oakports"
        className={compact ? "h-10 w-auto" : "h-12 w-auto"}
        loading="eager"
      />
      {!compact && (
        <div className="hidden flex-col leading-none whitespace-nowrap sm:flex">
          <span className="font-display text-base font-bold uppercase tracking-[0.16em] text-foreground">
            Douglas <span className="text-primary">Oakports</span>
          </span>
          <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            Ribeirão Preto · Ótica &amp; Oficina
          </span>
        </div>
      )}
    </div>
  );
}
