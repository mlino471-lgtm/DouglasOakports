import { useEffect, useState } from "react";

const MESSAGES = [
  "🔧 Manutenção com peças originais",
  "📦 Frete expresso para todo o Brasil",
  "✅ 12 anos de experiência em Ribeirão Preto – SP",
  "🎁 Use o cupom DOUGLAS10 e ganhe 10% OFF na primeira compra",
];

export function PromoBar() {
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setIdx((i) => (i + 1) % MESSAGES.length), 3000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="w-full bg-primary text-primary-foreground">
      <div className="mx-auto flex h-9 w-full max-w-7xl items-center justify-center overflow-hidden px-4 text-center text-[11px] font-semibold uppercase tracking-wider md:text-xs">
        <span key={idx} className="animate-fade-in">
          {MESSAGES[idx]}
        </span>
      </div>
    </div>
  );
}
