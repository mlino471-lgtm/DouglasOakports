import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ProductCard } from "@/components/ProductCard";
import { lookupModelCodeFn } from "@/lib/api/catalog.functions";
import { whatsappUrl } from "@/lib/products";
import { SITE_URL } from "@/lib/site";
import type { Product } from "@/lib/types";

export const Route = createFileRoute("/identificar-modelo")({
  head: () => ({
    meta: [
      { title: "Como Identificar o Modelo do seu Oakley ou Ray-Ban | Douglas Oakports" },
      {
        name: "description",
        content:
          "Buscador de código OOxxxx e RBxxxx + guia visual passo a passo para identificar seu óculos e encontrar as lentes compatíveis em Ribeirão Preto.",
      },
      { property: "og:title", content: "Identificar modelo Oakley e Ray-Ban — Douglas Oakports" },
      { property: "og:url", content: `${SITE_URL}/identificar-modelo` },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/identificar-modelo` }],
  }),
  component: IdentificarPage,
});

const STEPS = [
  {
    n: "01",
    title: "Olhe a parte interna da haste",
    desc: "A referência (ex: OO9102 ou RB3025) está gravada na parte interna de uma das hastes, perto da dobradiça.",
  },
  {
    n: "02",
    title: "Identifique o prefixo OO ou RB",
    desc: "Oakley começa com 'OO' seguido de 4 dígitos. Ray-Ban começa com 'RB' + 4 dígitos.",
  },
  {
    n: "03",
    title: "Observe o número de tamanho",
    desc: "O número antes do símbolo □ (ex: 55□18) indica a largura exata da lente em milímetros.",
  },
  {
    n: "04",
    title: "Digite abaixo e ache a peça certa",
    desc: "Pesquise no nosso buscador para ver lentes originais e kits de borrachas compatíveis.",
  },
];

const QUICK_MODELS = [
  { name: "Holbrook", ref: "OO9102", img: "/images/product-holbrook.jpg" },
  { name: "Juliet X-Metal", ref: "OO4015", img: "/images/product-juliet.jpg" },
  { name: "Radar EV Path", ref: "OO9208", img: "/images/product-radar.jpg" },
  { name: "Aviator Classic", ref: "RB3025", img: "/images/product-aviator.jpg" },
  { name: "Wayfarer Classic", ref: "RB2140", img: "/images/product-wayfarer.jpg" },
  { name: "Frogskins", ref: "OO9013", img: "/images/hero-glasses.jpg" },
];

type LookupResult = {
  guide: {
    code: string;
    brand: string;
    modelName: string;
    frameMaterial: string;
    fitNotes: string;
    sizes: string;
  } | null;
  products: Product[];
};

function IdentificarPage() {
  const [brand, setBrand] = useState<"oakley" | "rayban">("oakley");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [lookup, setLookup] = useState<LookupResult | null>(null);

  async function runLookup(codeOrName: string) {
    const clean = codeOrName.trim();
    if (!clean) return;
    setLoading(true);
    try {
      const res = await lookupModelCodeFn({ data: { query: clean } });
      setLookup(res);
    } finally {
      setLoading(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    runLookup(query);
  }

  const guide =
    brand === "oakley"
      ? {
          image: "/images/identificar-oakley.png",
          alt: "Guia visual para identificar o modelo do óculos Oakley na haste interna",
          intro: 'Os modelos da Oakley geralmente começam com "OO". Exemplo: OO9102 (Holbrook).',
        }
      : {
          image: "/images/identificar-rayban.png",
          alt: "Guia visual para identificar o modelo do óculos Ray-Ban na haste interna",
          intro: 'Os modelos da Ray-Ban começam com "RB". Exemplo: RB2140 ou RB3025 + tamanho antes do □.',
        };

  return (
    <>
      <section className="relative overflow-hidden border-b border-border bg-gradient-carbon">
        <div className="absolute inset-0 carbon-grid opacity-60" />
        <div className="absolute right-0 top-0 h-72 w-72 rounded-full bg-primary/20 blur-3xl" />
        <div className="relative mx-auto w-full max-w-5xl px-4 py-16 md:px-8 md:py-20">
          <span className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-primary">
            Buscador inteligente + Guia visual
          </span>
          <h1 className="mt-5 font-display text-4xl font-bold leading-[1.05] md:text-6xl">
            Identifique o modelo e ache a{" "}
            <span className="text-gradient-ignition">lente exata</span>
          </h1>
          <p className="mt-4 max-w-2xl text-muted-foreground md:text-lg">
            Digite o código gravado na haste (ex: <strong className="text-foreground">OO9102</strong>,{" "}
            <strong className="text-foreground">OO4015</strong>,{" "}
            <strong className="text-foreground">RB3025</strong>) ou o nome do modelo.
          </p>

          <form onSubmit={onSubmit} className="mt-7 flex max-w-2xl flex-col gap-3 sm:flex-row">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ex: OO9102, Juliet, RB3025, Radar..."
              className="h-12 flex-1 rounded-full border border-border bg-background px-5 text-sm text-foreground focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="h-12 rounded-full bg-gradient-ignition px-7 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-glow"
            >
              {loading ? "Consultando..." : "Buscar compatíveis"}
            </button>
          </form>

          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <span className="text-muted-foreground">Exemplos rápidos:</span>
            {["OO9102", "OO4015", "OO9208", "RB3025", "RB2140"].map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => {
                  setQuery(ex);
                  runLookup(ex);
                }}
                className="rounded-full border border-border bg-card px-3 py-1 font-mono text-[11px] font-semibold text-foreground hover:border-primary hover:text-primary"
              >
                {ex}
              </button>
            ))}
          </div>
        </div>
      </section>

      {lookup && (
        <section className="border-b border-border bg-card/70">
          <div className="mx-auto w-full max-w-7xl px-4 py-10 md:px-8">
            {lookup.guide ? (
              <div className="mb-8 rounded-2xl border border-primary/40 bg-background p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="rounded-full bg-primary/15 px-3 py-1 font-mono text-xs font-bold text-primary">
                      {lookup.guide.code}
                    </span>
                    <h2 className="mt-2 font-display text-2xl font-bold">
                      {lookup.guide.brand} {lookup.guide.modelName}
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      <strong>Material:</strong> {lookup.guide.frameMaterial} ·{" "}
                      <strong>Tamanhos:</strong> {lookup.guide.sizes}
                    </p>
                    <p className="mt-1 text-sm text-emerald-400">{lookup.guide.fitNotes}</p>
                  </div>
                  <Link
                    to="/manutencao"
                    className="rounded-full border border-primary bg-primary/10 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-primary hover:bg-primary hover:text-primary-foreground"
                  >
                    Pedir manutenção desse modelo
                  </Link>
                </div>
              </div>
            ) : (
              <div className="mb-6 rounded-2xl border border-border bg-background p-5 text-sm text-muted-foreground">
                Mostrando resultados relacionados a <strong className="text-foreground">&ldquo;{query}&rdquo;</strong>.
              </div>
            )}

            {lookup.products.length > 0 ? (
              <>
                <h3 className="mb-5 font-display text-xl font-bold">
                  Lentes, kits e armações compatíveis ({lookup.products.length})
                </h3>
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {lookup.products.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              </>
            ) : (
              <div className="rounded-2xl border border-border bg-background p-8 text-center">
                <p className="font-display text-lg font-bold">
                  Não encontramos peça pronta para essa referência no catálogo online
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Encomendamos e cortamos sob medida na nossa oficina em Ribeirão Preto! Mande uma foto no WhatsApp.
                </p>
                <a
                  href={whatsappUrl(`Olá! Preciso identificar e achar lente para a referência: ${query}`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex rounded-full bg-gradient-ignition px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-primary-foreground"
                >
                  Consultar no WhatsApp
                </a>
              </div>
            )}
          </div>
        </section>
      )}

      <section className="mx-auto w-full max-w-6xl px-4 py-16 md:px-8">
        <h2 className="font-display text-2xl font-bold md:text-3xl">Passo a passo</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {STEPS.map((s) => (
            <div
              key={s.n}
              className="relative overflow-hidden rounded-2xl border border-border bg-card p-6"
            >
              <span className="font-display text-5xl font-bold text-primary/40">{s.n}</span>
              <h3 className="mt-3 font-display text-xl font-bold">{s.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{s.desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-12">
          <div className="flex flex-col items-center gap-3">
            <h2 className="font-display text-2xl font-bold md:text-3xl">Onde ler na haste</h2>
            <p className="text-center text-sm text-muted-foreground">
              Selecione a marca do seu óculos:
            </p>
            <div className="inline-flex rounded-full border border-border bg-card p-1">
              <button
                type="button"
                onClick={() => setBrand("oakley")}
                className={`rounded-full px-6 py-2 text-xs font-bold uppercase tracking-wider transition ${
                  brand === "oakley"
                    ? "bg-primary text-primary-foreground shadow-glow"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Oakley
              </button>
              <button
                type="button"
                onClick={() => setBrand("rayban")}
                className={`rounded-full px-6 py-2 text-xs font-bold uppercase tracking-wider transition ${
                  brand === "rayban"
                    ? "bg-primary text-primary-foreground shadow-glow"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Ray-Ban
              </button>
            </div>
            <p className="mt-2 max-w-2xl text-center text-sm text-muted-foreground">
              {guide.intro}
            </p>
          </div>
          <div className="mt-6 overflow-hidden rounded-2xl border border-border bg-white p-4 md:p-8">
            <img
              src={guide.image}
              alt={guide.alt}
              className="mx-auto h-auto w-full max-w-3xl"
              loading="lazy"
            />
          </div>
        </div>
      </section>

      <section className="border-y border-border bg-card">
        <div className="mx-auto w-full max-w-7xl px-4 py-16 md:px-8">
          <h2 className="font-display text-2xl font-bold md:text-3xl">
            Clique em um modelo para ver peças compatíveis
          </h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {QUICK_MODELS.map((m) => (
              <button
                key={m.ref}
                type="button"
                onClick={() => {
                  setQuery(m.ref);
                  runLookup(m.ref);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="group overflow-hidden rounded-2xl border border-border bg-background text-left transition-colors hover:border-primary"
              >
                <div className="aspect-[4/3] overflow-hidden">
                  <img
                    src={m.img}
                    alt={m.name}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    loading="lazy"
                  />
                </div>
                <div className="flex items-baseline justify-between p-5">
                  <h3 className="font-display text-xl font-bold group-hover:text-primary">
                    {m.name}
                  </h3>
                  <span className="rounded-full bg-primary/15 px-2.5 py-0.5 font-mono text-xs font-bold text-primary">
                    {m.ref}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
