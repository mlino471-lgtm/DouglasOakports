import { Link } from "@tanstack/react-router";

const REPAIRS = [
  {
    model: "Oakley Juliet X-Metal",
    desc: "Troca de lentes Fire Iridium + pinos centrais",
    time: "2 dias úteis",
    image: "/images/product-juliet.jpg",
    servico: "troca_lentes",
  },
  {
    model: "Bancada de Precisão",
    desc: "Reaperto Torx, alinhamento e limpeza ultrassônica",
    time: "Mesmo dia",
    image: "/images/workshop-repair.jpg",
    servico: "limpeza_polimento",
  },
  {
    model: "Ray-Ban Wayfarer",
    desc: "Polimento de acetato + lentes polarizadas novas",
    time: "1 dia útil",
    image: "/images/product-wayfarer.jpg",
    servico: "reforma_pintura",
  },
  {
    model: "Oakley Radar EV",
    desc: "Lente Prizm Road + kit Unobtainium completo",
    time: "Mesmo dia",
    image: "/images/product-radar.jpg",
    servico: "borrachas_unobtainium",
  },
  {
    model: "Ray-Ban Aviator",
    desc: "Solda fina na ponte + troca de plaquetas",
    time: "2 dias úteis",
    image: "/images/product-aviator.jpg",
    servico: "solda_armacao",
  },
  {
    model: "Oakley Holbrook",
    desc: "Substituição de lentes Prizm Ruby + parafusos",
    time: "1 dia útil",
    image: "/images/product-holbrook.jpg",
    servico: "troca_lentes",
  },
];

export function RecentRepairs() {
  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-16 md:px-8">
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-primary">Oficina em Ribeirão Preto</p>
          <h2 className="mt-1 font-display text-3xl font-bold md:text-4xl">
            Reformas e serviços recentes
          </h2>
        </div>
        <a
          href="https://www.instagram.com/douglasoakports"
          target="_blank"
          rel="noopener noreferrer"
          className="hidden text-sm font-semibold text-primary hover:underline sm:inline"
        >
          Ver mais no Instagram →
        </a>
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        {REPAIRS.map((r) => (
          <article
            key={r.model}
            className="group relative aspect-[4/3] overflow-hidden rounded-2xl border border-border metal-plate"
          >
            <img
              src={r.image}
              alt={r.model}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />
            <span className="absolute right-3 top-3 rounded-full border border-white/15 bg-black/70 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300 backdrop-blur">
              ⏱ {r.time}
            </span>
            <div className="absolute inset-x-0 bottom-0 p-4">
              <p className="font-display text-base font-bold text-white md:text-lg">{r.model}</p>
              <p className="text-xs text-white/75">{r.desc}</p>
              <Link
                to="/manutencao"
                search={{ servico: r.servico } as never}
                className="mt-2.5 inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-primary-foreground hover:opacity-90"
              >
                Pedir orçamento igual →
              </Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
