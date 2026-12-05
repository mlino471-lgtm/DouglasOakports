import { useEffect, useState } from "react";
import { useSiteContent } from "@/lib/site-content";

export function PromoBar() {
  const { content } = useSiteContent();
  const messages = content.promoBar.messages;
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (!messages.length) return;
    const id = setInterval(() => setIdx((i) => (i + 1) % messages.length), 3200);
    return () => clearInterval(id);
  }, [messages.length]);

  if (!content.promoBar.enabled || messages.length === 0) return null;
  const current = messages[idx % messages.length];

  return (
    <div className="w-full bg-primary text-primary-foreground">
      <div className="mx-auto flex h-9 w-full max-w-7xl items-center justify-center overflow-hidden px-4 text-center text-[11px] font-semibold uppercase tracking-wider md:text-xs">
        <span key={current} className="animate-fade-in">
          {current}
        </span>
      </div>
    </div>
  );
}
