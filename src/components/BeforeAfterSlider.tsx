import { Link } from "@tanstack/react-router";
import { useRef, useState } from "react";

export function BeforeAfterSlider() {
  const [pos, setPos] = useState(52);
  const ref = useRef<HTMLDivElement>(null);

  const move = (clientX: number) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const p = ((clientX - rect.left) / rect.width) * 100;
    setPos(Math.max(5, Math.min(95, p)));
  };

  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-16 md:px-8">
      <div className="mb-8 text-center">
        <p className="text-xs uppercase tracking-widest text-primary">Diferencial exclusivo</p>
        <h2 className="mt-1 font-display text-3xl font-bold md:text-4xl">
          Antes &amp; Depois da reforma
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Arraste para comparar uma restauração completa feita na nossa oficina em Ribeirão Preto – SP.
        </p>
      </div>

      <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-center">
        <div
          ref={ref}
          className="relative aspect-[16/10] select-none overflow-hidden rounded-3xl border border-border metal-plate cursor-ew-resize"
          onMouseMove={(e) => e.buttons === 1 && move(e.clientX)}
          onTouchMove={(e) => move(e.touches[0].clientX)}
          onClick={(e) => move(e.clientX)}
        >
          {/* DEPOIS */}
          <div className="absolute inset-0">
            <img
              src="/images/product-juliet.jpg"
              alt="Oakley Juliet X-Metal restaurado como novo"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30" />
            <div className="absolute right-4 top-4 rounded-full border border-emerald-400/50 bg-black/75 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-emerald-400 backdrop-blur">
              Depois · Restaurado
            </div>
            <div className="absolute bottom-4 right-4 text-right">
              <p className="font-display text-lg font-bold text-white">Como zero km</p>
              <p className="text-xs text-white/75">Lentes Fire Iridium + pinos centrais + jateamento</p>
            </div>
          </div>

          {/* ANTES */}
          <div
            className="absolute inset-0"
            style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
          >
            <img
              src="/images/workshop-repair.jpg"
              alt="Armação desmontada na bancada antes da reforma"
              className="h-full w-full object-cover grayscale contrast-125 brightness-75"
            />
            <div className="absolute inset-0 bg-red-950/35 mix-blend-multiply" />
            <div className="absolute left-4 top-4 rounded-full border border-red-400/50 bg-black/75 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-red-400 backdrop-blur">
              Antes · Desgastado
            </div>
            <div className="absolute bottom-4 left-4">
              <p className="font-display text-lg font-bold text-white">Armação solta e riscada</p>
              <p className="text-xs text-white/75">Folga no nariz, borrachas gastas e riscos</p>
            </div>
          </div>

          {/* Handle */}
          <div
            className="absolute inset-y-0 z-10 w-0.5 bg-primary"
            style={{ left: `${pos}%` }}
          >
            <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-glow">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="3">
                <path d="M8 5l-5 7 5 7M16 5l5 7-5 7" />
              </svg>
            </div>
          </div>
        </div>

        <div className="metal-plate metal-rivets rounded-3xl border border-border p-6 md:p-8">
          <span className="inline-block rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-primary">
            Caso real de bancada
          </span>
          <h3 className="mt-4 font-display text-2xl font-bold">
            Restauração Oakley X-Metal &amp; Acetato
          </h3>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Não aposente seu óculos favorito. Na nossa oficina no Centro de Ribeirão Preto realizamos reforma completa com peças originais.
          </p>

          <dl className="mt-5 space-y-2.5 border-y border-border py-4 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">Serviços aplicados</dt>
              <dd className="text-right font-semibold text-foreground">Lentes + Pinos + Borrachas</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">Prazo médio em RP</dt>
              <dd className="font-semibold text-foreground">1 a 3 dias úteis</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">Garantia do serviço</dt>
              <dd className="font-semibold text-emerald-400">90 dias na oficina</dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/manutencao"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-gradient-ignition px-6 py-3 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-glow"
            >
              Abrir orçamento / OS
            </Link>
            <Link
              to="/rastrear"
              className="inline-flex items-center justify-center rounded-full border border-border px-5 py-3 text-xs font-bold uppercase tracking-wider text-foreground hover:border-primary"
            >
              Rastrear OS
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
