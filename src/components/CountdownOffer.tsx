import { useEffect, useState } from "react";

function getTarget() {
  // 6h rolling countdown from page load, persisted in session
  if (typeof window === "undefined") return Date.now() + 6 * 3600 * 1000;
  const k = "do_offer_target";
  const stored = sessionStorage.getItem(k);
  if (stored) {
    const t = parseInt(stored, 10);
    if (!isNaN(t) && t > Date.now()) return t;
  }
  const t = Date.now() + 6 * 3600 * 1000;
  sessionStorage.setItem(k, String(t));
  return t;
}

export function CountdownOffer() {
  const [now, setNow] = useState(() => Date.now());
  const [target, setTarget] = useState<number | null>(null);

  useEffect(() => {
    setTarget(getTarget());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const diff = Math.max(0, (target ?? now + 6 * 3600 * 1000) - now);
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-primary/50 bg-background/80 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-foreground backdrop-blur">
      <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />
      Oferta expira em{" "}
      <span className="font-mono text-primary">
        {pad(h)}:{pad(m)}:{pad(s)}
      </span>
    </div>
  );
}
