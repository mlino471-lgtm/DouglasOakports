import { Link } from "@tanstack/react-router";
import { useSiteContent } from "@/lib/site-content";

export function RecentRepairs() {
  const { content } = useSiteContent();
  const rr = content.recentRepairs;

  if (!rr.enabled || rr.items.length === 0) return null;

  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-16 md:px-8">
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-primary">{rr.kicker}</p>
          <h2 className="mt-1 font-display text-3xl font-bold md:text-4xl">{rr.title}</h2>
        </div>
        <a
          href={content.business.instagram}
          target="_blank"
          rel="noopener noreferrer"
          className="hidden text-sm font-semibold text-primary hover:underline sm:inline"
        >
          Ver mais no Instagram →
        </a>
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        {rr.items.map((r, idx) => (
          <article
            key={`${r.model}-${idx}`}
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
