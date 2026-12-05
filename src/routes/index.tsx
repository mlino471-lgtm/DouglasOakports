import { createFileRoute, Link } from "@tanstack/react-router";
import { ProductCard } from "@/components/ProductCard";
import { TrustBar } from "@/components/TrustBar";
import { FAQ } from "@/components/FAQ";
import { CountdownOffer } from "@/components/CountdownOffer";
import { BeforeAfterSlider } from "@/components/BeforeAfterSlider";
import { ShippingCalc } from "@/components/ShippingCalc";
import { RecentRepairs } from "@/components/RecentRepairs";
import { listProductsFn } from "@/lib/api/catalog.functions";
import { calcPixPrice, formatBRL } from "@/lib/products";
import { REPAIR_SERVICES_CATALOG, SITE_URL } from "@/lib/site";
import type { Product } from "@/lib/types";

export const Route = createFileRoute("/")({
  loader: async () => {
    const products = await listProductsFn({ data: { onlyActive: true } });
    return { products };
  },
  head: () => ({
    meta: [
      { title: "Douglas Oakports | Óculos Oakley, Ray-Ban e Manutenção em Ribeirão Preto – SP" },
      {
        name: "description",
        content:
          "Ótica e oficina especializada em Ribeirão Preto – SP: óculos Oakley, Ray-Ban, Prada, Carrera, lentes de reposição originais e manutenção completa.",
      },
      { property: "og:title", content: "Douglas Oakports | Óculos, Lentes e Manutenção" },
      {
        property: "og:description",
        content:
          "Catálogo Oakley e Ray-Ban + oficina profissional de óculos em Ribeirão Preto – SP.",
      },
      { property: "og:url", content: `${SITE_URL}/` },
      { name: "twitter:title", content: "Douglas Oakports | Óculos Oakley e Ray-Ban" },
      {
        name: "twitter:description",
        content:
          "Catálogo Oakley e Ray-Ban + manutenção profissional de óculos em Ribeirão Preto – SP.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/` }],
  }),
  component: Home,
});

function Home() {
  const { products } = Route.useLoaderData() as { products: Product[] };
  const featured = products.filter((p) => p.category === "Óculos").slice(0, 4);
  const lentes = products.filter((p) => p.category === "Lentes").slice(0, 4);
  const heroProduct =
    products.find((p) => p.slug === "oakley-holbrook-prizm-ruby") ?? featured[0];

  return (
    <>
      {/* HERO */}
      <section className="hero-surface relative overflow-hidden border-b border-border metal-plate metal-scratched">
        <div
          className="hero-bg-photo absolute inset-0 bg-cover bg-center opacity-20"
          style={{ backgroundImage: "url('/images/hero-glasses.jpg')" }}
          aria-hidden="true"
        />
        <div className="absolute inset-0 carbon-grid opacity-50" aria-hidden="true" />
        <div
          className="hero-glow-blob absolute -top-32 -right-32 h-96 w-96 rounded-full bg-primary/30 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="hero-glow-blob absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-primary/20 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative mx-auto grid w-full max-w-7xl gap-12 px-4 py-16 md:grid-cols-2 md:items-center md:px-8 md:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/15 px-3.5 py-1 text-xs font-semibold uppercase tracking-widest text-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              Ótica &amp; Oficina em Ribeirão Preto – SP
            </span>
            <h1 className="mt-5 font-display text-5xl font-bold leading-[0.95] tracking-tight text-foreground md:text-7xl">
              Performance em
              <br />
              <span className="text-gradient-ignition">cada detalhe.</span>
            </h1>
            <p className="mt-6 max-w-lg text-base leading-7 text-muted-foreground md:text-lg">
              Óculos Oakley, Ray-Ban, Prada e Carrera, lentes de reposição originais e{" "}
              <strong className="text-foreground">oficina especializada em Ribeirão Preto</strong>{" "}
              para devolver seu óculos como zero km.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/loja"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-ignition px-7 py-3.5 text-sm font-bold uppercase tracking-wider text-primary-foreground shadow-glow transition-transform hover:scale-105"
              >
                Ver catálogo
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="3">
                  <path d="M5 12h14M13 5l7 7-7 7" />
                </svg>
              </Link>
              <Link
                to="/manutencao"
                className="inline-flex items-center justify-center rounded-full border border-border bg-card/80 px-7 py-3.5 text-sm font-bold uppercase tracking-wider text-foreground backdrop-blur hover:border-primary hover:text-primary"
              >
                Abrir manutenção (OS)
              </Link>
              <Link
                to="/rastrear"
                className="inline-flex items-center justify-center rounded-full border border-border bg-card/90 px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-foreground hover:border-primary hover:text-primary"
              >
                Rastrear Pedido / OS
              </Link>
            </div>

            <div className="mt-10 grid grid-cols-3 gap-4 border-t border-border pt-6">
              {[
                ["100%", "Originais + NF"],
                ["+5 mil", "Reformas feitas"],
                ["12 anos", "Em Ribeirão Preto"],
              ].map(([num, label]) => (
                <div key={label}>
                  <p className="font-display text-2xl font-bold text-primary">{num}</p>
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="relative">
            <Link
              to={heroProduct ? "/produto/$slug" : "/loja"}
              params={heroProduct ? ({ slug: heroProduct.slug } as never) : ({} as never)}
              className="metal-rivets group relative block overflow-hidden rounded-3xl border border-border metal-plate p-5 shadow-glow transition-transform duration-500 hover:scale-[1.01]"
            >
              <span className="absolute right-5 top-5 z-10 inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-primary-foreground shadow-glow animate-pulse">
                🔥 Mais vendido
              </span>
              <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-black">
                <img
                  src={heroProduct?.imageUrl || "/images/product-holbrook.jpg"}
                  alt={heroProduct?.name || "Oakley Holbrook Prizm Ruby"}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-4">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-primary">
                      {heroProduct?.brand || "Oakley"} · Ref. {heroProduct?.model || "OO9102"}
                    </p>
                    <p className="font-display text-2xl font-bold text-white md:text-3xl">
                      {heroProduct?.name || "Holbrook Prizm Ruby"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-2xl font-bold text-primary">
                      {formatBRL(heroProduct?.price ?? 1290)}
                    </p>
                    <p className="text-[11px] font-semibold text-emerald-400">
                      {formatBRL(calcPixPrice(heroProduct?.price ?? 1290))} no PIX
                    </p>
                  </div>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 px-1">
                <CountdownOffer />
                <span className="text-xs font-bold uppercase tracking-wider text-primary group-hover:underline">
                  Ver produto →
                </span>
              </div>
            </Link>

            <div className="metal-plate-red mt-4 flex items-center justify-between gap-3 rounded-xl border border-primary/40 px-4 py-3 text-xs shadow-lg">
              <div>
                <p className="font-bold text-white">⚡ Retirada hoje ou Motoboy em Ribeirão Preto</p>
                <p className="text-white/80">e envio segurado para todo o Brasil</p>
              </div>
              <span className="shrink-0 rounded-full bg-black/35 px-3 py-1 font-bold uppercase tracking-wider text-white">
                Centro · RP
              </span>
            </div>
          </div>
        </div>
      </section>

      <TrustBar />
      <BeforeAfterSlider />
      <ShippingCalc />

      {/* CATEGORIAS */}
      <section className="mx-auto w-full max-w-7xl px-4 py-12 md:px-8">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              label: "Óculos",
              desc: "Oakley, Ray-Ban, Prada e Carrera",
              img: "/images/product-aviator.jpg",
              to: "/loja",
              search: { categoria: "Óculos" },
            },
            {
              label: "Lentes",
              desc: "Prizm, Iridium, G-15 e Polarizadas",
              img: "/images/product-lenses-kit.jpg",
              to: "/loja",
              search: { categoria: "Lentes" },
            },
            {
              label: "Acessórios",
              desc: "Borrachas Unobtainium e parafusos inox",
              img: "/images/workshop-repair.jpg",
              to: "/loja",
              search: { categoria: "Acessórios" },
            },
          ].map((c) => (
            <Link
              key={c.label}
              to={c.to}
              search={c.search as never}
              className="group relative overflow-hidden rounded-2xl border border-border metal-plate transition-all hover:border-primary"
            >
              <div className="relative h-44 overflow-hidden">
                <img
                  src={c.img}
                  alt={c.label}
                  className="h-full w-full object-cover opacity-75 transition-transform duration-500 group-hover:scale-105"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-background via-background/40 to-transparent" />
              </div>
              <div className="p-6 pt-2">
                <p className="text-xs uppercase tracking-widest text-muted-foreground">Categoria</p>
                <h3 className="mt-1 font-display text-3xl font-bold text-foreground">{c.label}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{c.desc}</p>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary">
                  Explorar
                  <svg viewBox="0 0 24 24" className="h-4 w-4 transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M5 12h14M13 5l7 7-7 7" />
                  </svg>
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* DESTAQUES ÓCULOS */}
      <section className="mx-auto w-full max-w-7xl px-4 py-12 md:px-8">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-primary">Vitrine</p>
            <h2 className="mt-1 font-display text-3xl font-bold md:text-4xl">Óculos em destaque</h2>
          </div>
          <Link to="/loja" className="hidden text-sm font-semibold text-primary hover:underline sm:inline">
            Ver catálogo completo →
          </Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {featured.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      {/* IDENTIFICAR MODELO CTA */}
      <section className="mx-auto w-full max-w-7xl px-4 py-12 md:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-border bg-gradient-carbon p-8 md:p-12">
          <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-primary/30 blur-3xl" />
          <div className="relative grid gap-6 md:grid-cols-[1fr_auto] md:items-center">
            <div>
              <span className="inline-block rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-primary">
                Não sabe seu modelo?
              </span>
              <h2 className="mt-4 font-display text-3xl font-bold md:text-4xl">
                Buscador de referência <span className="text-primary">Oakley &amp; Ray-Ban</span>
              </h2>
              <p className="mt-3 max-w-xl text-muted-foreground">
                Digite o código gravado na haste (ex: OO9102, OO4015, RB3025) e descubra na hora
                as lentes de reposição e kits compatíveis no nosso estoque.
              </p>
            </div>
            <Link
              to="/identificar-modelo"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-ignition px-7 py-3.5 text-sm font-bold uppercase tracking-wider text-primary-foreground shadow-glow"
            >
              Identificar modelo
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="3">
                <path d="M5 12h14M13 5l7 7-7 7" />
              </svg>
            </Link>
          </div>
        </div>
      </section>

      {/* LENTES */}
      <section className="mx-auto w-full max-w-7xl px-4 py-12 md:px-8">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-primary">Reposição original</p>
            <h2 className="mt-1 font-display text-3xl font-bold md:text-4xl">Lentes de reposição</h2>
          </div>
          <Link
            to="/loja"
            search={{ categoria: "Lentes" } as never}
            className="hidden text-sm font-semibold text-primary hover:underline sm:inline"
          >
            Todas as lentes →
          </Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {lentes.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      {/* MANUTENÇÃO */}
      <section className="relative border-y border-border metal-plate metal-scratched">
        <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-16 md:grid-cols-2 md:items-center md:px-8">
          <div>
            <p className="text-xs uppercase tracking-widest text-primary">Oficina em Ribeirão Preto</p>
            <h2 className="mt-1 font-display text-4xl font-bold leading-tight">
              Manutenção completa em <span className="text-primary">Oakley e outras marcas</span>
            </h2>
            <p className="mt-4 text-muted-foreground">
              Abra sua Ordem de Serviço (OS) online, calcule o orçamento estimado e acompanhe cada
              etapa pela internet ou traga direto na nossa loja no Centro de Ribeirão Preto.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/manutencao"
                className="inline-flex items-center justify-center rounded-full bg-gradient-ignition px-6 py-3 text-sm font-bold uppercase tracking-wider text-primary-foreground shadow-glow hover:opacity-95"
              >
                Solicitar orçamento / OS
              </Link>
              <Link
                to="/rastrear"
                className="inline-flex items-center justify-center rounded-full border border-border bg-background px-6 py-3 text-sm font-bold uppercase tracking-wider text-foreground hover:border-primary"
              >
                Acompanhar OS
              </Link>
            </div>
          </div>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {REPAIR_SERVICES_CATALOG.map((s) => (
              <li
                key={s.id}
                className="flex items-start gap-3 rounded-xl border border-border bg-background/90 p-4 text-sm"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-base">
                  {s.icon}
                </span>
                <div>
                  <p className="font-semibold text-foreground">{s.title}</p>
                  <p className="text-xs text-primary">
                    A partir de {formatBRL(s.minPrice)} · {s.turnaround}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <RecentRepairs />

      {/* AVALIAÇÕES */}
      <section className="border-y border-border bg-card">
        <div className="mx-auto w-full max-w-7xl px-4 py-16 md:px-8">
          <div className="mb-10 text-center">
            <p className="text-xs uppercase tracking-widest text-primary">Avaliações verificadas</p>
            <h2 className="mt-1 font-display text-3xl font-bold md:text-4xl">
              O que dizem nossos clientes
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Mais de 5 mil reformas e centenas de óculos originais entregues em Ribeirão Preto e todo o Brasil.
            </p>
          </div>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {[
              {
                name: "Rafael Andrade",
                initials: "RA",
                model: "Oakley Holbrook Prizm Ruby",
                rating: 5,
                text: "Atendimento impecável e óculos original com nota fiscal. Chegou rapidinho em Ribeirão.",
                color: "from-orange-500 to-rose-600",
              },
              {
                name: "Camila Borges",
                initials: "CB",
                model: "Ray-Ban Wayfarer Classic",
                rating: 5,
                text: "Comprei o Wayfarer aqui e amei. Embalagem caprichada e preço melhor que nas óticas grandes.",
                color: "from-fuchsia-500 to-purple-700",
              },
              {
                name: "Diego Martins",
                initials: "DM",
                model: "Manutenção Oakley Juliet",
                rating: 5,
                text: "Restauraram meu Juliet que eu já tinha dado como perdido. Voltou parecendo zero!",
                color: "from-amber-500 to-red-600",
              },
              {
                name: "Larissa Souza",
                initials: "LS",
                model: "Lente Radar EV Prizm Road",
                rating: 5,
                text: "Lente original, encaixou perfeito. Recomendo o pessoal da Douglas Oakports demais.",
                color: "from-sky-500 to-indigo-700",
              },
            ].map((t) => (
              <article
                key={t.name}
                className="flex h-full flex-col rounded-2xl border border-border bg-background p-6"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br ${t.color} font-display text-sm font-bold text-white`}
                    aria-hidden="true"
                  >
                    {t.initials}
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">{t.name}</p>
                    <p className="text-xs text-muted-foreground">{t.model}</p>
                  </div>
                </div>
                <div className="mt-3 flex gap-0.5 text-primary" aria-label={`Nota ${t.rating} de 5`}>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <span key={i} className={i < t.rating ? "text-primary" : "text-muted-foreground/30"}>
                      ★
                    </span>
                  ))}
                </div>
                <p className="mt-3 flex-1 text-sm leading-6 text-muted-foreground">&ldquo;{t.text}&rdquo;</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <FAQ />
    </>
  );
}
