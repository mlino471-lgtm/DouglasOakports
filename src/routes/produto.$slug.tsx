import { createFileRoute, Link, notFound, useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ProductCard } from "@/components/ProductCard";
import { createReviewFn, getProductBySlugFn } from "@/lib/api/catalog.functions";
import { calculateShippingFn } from "@/lib/api/orders.functions";
import { useCart } from "@/lib/cart";
import { calcInstallment, calcPixPrice, formatBRL, whatsappUrl } from "@/lib/products";
import { SITE_URL } from "@/lib/site";
import type { Product, Review, ShippingLookupResult } from "@/lib/types";

export const Route = createFileRoute("/produto/$slug")({
  loader: async ({ params }) => {
    const data = await getProductBySlugFn({ data: { slug: params.slug } });
    if (!data.product) throw notFound();
    return data as { product: Product; reviews: Review[]; related: Product[] };
  },
  head: ({ loaderData, params }) => {
    if (!loaderData) return { meta: [{ title: "Produto | Douglas Oakports" }] };
    const p = loaderData.product;
    const url = `${SITE_URL}/produto/${params.slug}`;
    const priceTxt = formatBRL(p.price);
    const ref = p.model ? ` (Ref. ${p.model})` : "";
    const description = `${p.name}${ref} — ${p.brand}. ${priceTxt} ou ${formatBRL(calcPixPrice(p.price))} no PIX. ${p.description.slice(0, 110)}`;
    const productJsonLd = {
      "@context": "https://schema.org",
      "@type": "Product",
      name: `${p.name} — ${p.brand}`,
      sku: p.sku,
      mpn: p.model ?? p.id,
      image: `${SITE_URL}${p.imageUrl}`,
      brand: { "@type": "Brand", name: p.brand },
      category: p.category,
      description: p.description,
      aggregateRating: {
        "@type": "AggregateRating",
        ratingValue: p.rating,
        reviewCount: Math.max(1, p.reviewsCount),
      },
      offers: {
        "@type": "Offer",
        url,
        priceCurrency: "BRL",
        price: p.price.toFixed(2),
        availability:
          p.stock > 0
            ? "https://schema.org/InStock"
            : "https://schema.org/OutOfStock",
        itemCondition: "https://schema.org/NewCondition",
        areaServed: "BR",
        seller: { "@type": "Organization", name: "Douglas Oakports" },
      },
    };
    return {
      meta: [
        { title: `${p.name}${p.model ? ` ${p.model}` : ""} — ${p.brand} | Douglas Oakports` },
        { name: "description", content: description },
        { property: "og:title", content: `${p.name} — ${p.brand}` },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        { property: "og:type", content: "product" },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify(productJsonLd),
        },
      ],
    };
  },
  notFoundComponent: () => (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="font-display text-3xl font-bold">Produto não encontrado</h1>
      <Link to="/loja" className="mt-4 inline-block text-primary hover:underline">
        Voltar para a loja
      </Link>
    </div>
  ),
  component: ProductPage,
});

function ProductPage() {
  const { product, reviews, related } = Route.useLoaderData() as {
    product: Product;
    reviews: Review[];
    related: Product[];
  };
  const router = useRouter();
  const { add, setDrawerOpen } = useCart();

  const [color, setColor] = useState(product.colors[0]?.name ?? "");
  const [qty, setQty] = useState(1);

  const [cep, setCep] = useState("");
  const [shipResult, setShipResult] = useState<ShippingLookupResult | null>(null);
  const [shipLoading, setShipLoading] = useState(false);

  const [revName, setRevName] = useState("");
  const [revCity, setRevCity] = useState("Ribeirão Preto – SP");
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState("");
  const [revSaving, setRevSaving] = useState(false);

  const selectedColor =
    product.colors.find((c) => c.name === color) ?? product.colors[0];

  function handleAdd() {
    add(product, selectedColor?.name ?? "Padrão", qty);
    setDrawerOpen(true);
  }

  async function handleCalcShip(e: FormEvent) {
    e.preventDefault();
    const clean = cep.replace(/\D/g, "");
    if (clean.length !== 8) {
      toast.error("Informe um CEP com 8 dígitos.");
      return;
    }
    setShipLoading(true);
    try {
      const res = await calculateShippingFn({
        data: { cep: clean, subtotal: product.price * qty },
      });
      setShipResult(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao calcular frete.");
    } finally {
      setShipLoading(false);
    }
  }

  async function handleReviewSubmit(e: FormEvent) {
    e.preventDefault();
    setRevSaving(true);
    try {
      await createReviewFn({
        data: {
          productId: product.id,
          authorName: revName,
          city: revCity,
          rating: revRating,
          comment: revComment,
        },
      });
      toast.success("Avaliação publicada! Obrigado pelo feedback.");
      setRevName("");
      setRevComment("");
      await router.invalidate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao enviar avaliação.");
    } finally {
      setRevSaving(false);
    }
  }

  const outOfStock = product.stock <= 0;
  const waMsg = `Olá! Tenho interesse no ${product.brand} ${product.name} (${selectedColor?.name || "Padrão"}, SKU ${product.sku}). Pode confirmar disponibilidade?`;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 md:px-8 md:py-14">
      <nav className="mb-6 text-xs uppercase tracking-wider text-muted-foreground">
        <Link to="/" className="hover:text-primary">Início</Link>
        <span className="mx-2">/</span>
        <Link to="/loja" className="hover:text-primary">Loja</Link>
        <span className="mx-2">/</span>
        <span className="text-foreground">{product.name}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-2">
        {/* Galeria Principal */}
        <div className="space-y-4">
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-border bg-gradient-carbon metal-plate">
            <img
              src={product.imageUrl}
              alt={`${product.brand} ${product.name}`}
              className="h-full w-full object-cover"
            />
            {product.badge && (
              <span className="absolute left-4 top-4 rounded-full bg-primary px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow">
                {product.badge}
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-3 text-center text-xs text-muted-foreground">
            <div className="rounded-xl border border-border bg-card p-3">
              <p className="font-bold text-foreground">100% Original</p>
              <p>Nota Fiscal &amp; Garantia</p>
            </div>
            <div className="rounded-xl border border-border bg-card p-3">
              <p className="font-bold text-foreground">Ribeirão Preto</p>
              <p>Retire hoje no Centro</p>
            </div>
            <div className="rounded-xl border border-border bg-card p-3">
              <p className="font-bold text-foreground">Troca 30 dias</p>
              <p>Compra segura</p>
            </div>
          </div>
        </div>

        {/* Informações & Compra */}
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-primary">
              {product.brand} · {product.category}
            </span>
            {product.model && (
              <span className="rounded-full border border-border bg-card px-3 py-1 font-mono text-xs text-muted-foreground">
                Ref. {product.model}
              </span>
            )}
            <span className="text-xs text-muted-foreground">SKU: {product.sku}</span>
          </div>

          <h1 className="mt-3 font-display text-3xl font-bold md:text-5xl">
            {product.name}
          </h1>

          <div className="mt-3 flex items-center gap-3 text-sm">
            <span className="text-amber-400">
              {"★".repeat(Math.round(product.rating))}
            </span>
            <span className="font-semibold text-foreground">{product.rating.toFixed(1)}</span>
            <span className="text-muted-foreground">
              ({product.reviewsCount} {product.reviewsCount === 1 ? "avaliação" : "avaliações"})
            </span>
            <span
              className={`ml-auto rounded-full px-3 py-0.5 text-xs font-semibold ${
                outOfStock
                  ? "bg-red-500/15 text-red-400"
                  : product.stock <= 3
                    ? "bg-amber-500/15 text-amber-300"
                    : "bg-emerald-500/15 text-emerald-400"
              }`}
            >
              {outOfStock ? "Esgotado" : `${product.stock} em estoque`}
            </span>
          </div>

          <div className="mt-6 rounded-2xl border border-border bg-card p-5">
            {product.comparePrice && (
              <p className="text-sm text-muted-foreground line-through">
                De {formatBRL(product.comparePrice)}
              </p>
            )}
            <div className="flex flex-wrap items-baseline gap-3">
              <p className="font-display text-4xl font-bold text-primary">
                {formatBRL(product.price)}
              </p>
              <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-400">
                {formatBRL(calcPixPrice(product.price))} no PIX (5% OFF)
              </span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              ou em até <strong className="text-foreground">12x de {formatBRL(calcInstallment(product.price))}</strong> sem juros no cartão
            </p>
          </div>

          <p className="mt-5 text-sm leading-7 text-muted-foreground">
            {product.description}
          </p>

          {/* Cor / Variante */}
          <div className="mt-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Cor / Acabamento: <span className="text-foreground">{selectedColor?.name}</span>
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {product.colors.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => setColor(c.name)}
                  className={`flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors ${
                    c.name === selectedColor?.name
                      ? "border-primary bg-primary/15 text-primary"
                      : "border-border bg-card text-muted-foreground hover:border-primary/60"
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-white/25"
                    style={{ background: c.hex }}
                  />
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          {/* Quantidade + Botões */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="flex h-12 items-center rounded-full border border-border bg-card px-2">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="h-9 w-9 text-lg font-bold text-muted-foreground hover:text-primary"
              >
                −
              </button>
              <span className="w-8 text-center text-sm font-bold">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(Math.max(1, product.stock), q + 1))}
                className="h-9 w-9 text-lg font-bold text-muted-foreground hover:text-primary"
              >
                +
              </button>
            </div>

            <button
              type="button"
              disabled={outOfStock}
              onClick={handleAdd}
              className="h-12 flex-1 rounded-full bg-gradient-ignition px-6 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-glow transition-transform hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {outOfStock ? "Produto Esgotado" : "Adicionar ao carrinho"}
            </button>

            <a
              href={whatsappUrl(waMsg)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-12 items-center justify-center rounded-full border border-emerald-500/40 bg-emerald-500/10 px-5 text-xs font-bold uppercase tracking-wider text-emerald-400 hover:bg-emerald-500/20"
            >
              WhatsApp
            </a>
          </div>

          {/* Características */}
          <div className="mt-6 flex flex-wrap gap-2">
            {product.features.map((f) => (
              <span
                key={f}
                className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground"
              >
                ✓ {f}
              </span>
            ))}
          </div>

          {/* Mini Calculadora de Frete */}
          <div className="mt-6 rounded-2xl border border-border bg-card p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Calcular frete ou retirada em Ribeirão Preto
            </p>
            <form onSubmit={handleCalcShip} className="mt-2.5 flex gap-2">
              <input
                inputMode="numeric"
                maxLength={9}
                value={cep}
                onChange={(e) => setCep(e.target.value)}
                placeholder="Digite seu CEP (ex: 14010-080)"
                className="h-10 flex-1 rounded-full border border-border bg-background px-4 text-xs text-foreground focus:border-primary focus:outline-none"
              />
              <button
                type="submit"
                disabled={shipLoading}
                className="h-10 rounded-full border border-primary bg-primary/15 px-5 text-xs font-bold uppercase tracking-wider text-primary hover:bg-primary hover:text-primary-foreground"
              >
                {shipLoading ? "..." : "Calcular"}
              </button>
            </form>
            {shipResult && (
              <div className="mt-3 space-y-1.5 border-t border-border pt-3 text-xs">
                {shipResult.options.map((o) => (
                  <div key={o.id} className="flex justify-between gap-2">
                    <span className="text-muted-foreground">
                      <strong className="text-foreground">{o.label}</strong> ({o.days})
                    </span>
                    <span className="font-bold text-primary">
                      {o.price === 0 ? "GRÁTIS" : formatBRL(o.price)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Avaliações */}
      <section className="mt-16 border-t border-border pt-12">
        <div className="grid gap-10 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="text-xs uppercase tracking-widest text-primary">Opiniões reais</p>
            <h2 className="mt-1 font-display text-3xl font-bold">
              Avaliações ({reviews.length})
            </h2>
            <div className="mt-6 space-y-4">
              {reviews.length === 0 ? (
                <p className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
                  Ainda não há avaliações para este item. Seja o primeiro a avaliar!
                </p>
              ) : (
                reviews.map((r) => (
                  <article
                    key={r.id}
                    className="rounded-2xl border border-border bg-card p-5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-foreground">{r.authorName}</p>
                        <p className="text-xs text-muted-foreground">{r.city}</p>
                      </div>
                      <span className="text-sm text-amber-400">
                        {"★".repeat(r.rating)}
                      </span>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-muted-foreground">{r.comment}</p>
                  </article>
                ))
              )}
            </div>
          </div>

          <form
            onSubmit={handleReviewSubmit}
            className="h-fit rounded-2xl border border-border metal-plate p-6"
          >
            <h3 className="font-display text-xl font-bold">Deixe sua avaliação</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Comprou na loja ou fez troca na nossa oficina? Conte sua experiência.
            </p>
            <div className="mt-4 space-y-3">
              <input
                required
                placeholder="Seu nome"
                value={revName}
                onChange={(e) => setRevName(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm focus:border-primary focus:outline-none"
              />
              <input
                required
                placeholder="Cidade / UF"
                value={revCity}
                onChange={(e) => setRevCity(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm focus:border-primary focus:outline-none"
              />
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Nota
                </span>
                <div className="mt-1 flex gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRevRating(n)}
                      className={`h-9 w-9 rounded-full border text-sm font-bold ${
                        revRating >= n
                          ? "border-amber-400 bg-amber-400/20 text-amber-300"
                          : "border-border text-muted-foreground"
                      }`}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                required
                rows={3}
                placeholder="Como foi a qualidade, encaixe ou atendimento?"
                value={revComment}
                onChange={(e) => setRevComment(e.target.value)}
                className="w-full resize-none rounded-lg border border-border bg-background px-4 py-2.5 text-sm focus:border-primary focus:outline-none"
              />
              <button
                type="submit"
                disabled={revSaving}
                className="w-full rounded-full bg-gradient-ignition py-3 text-xs font-bold uppercase tracking-wider text-primary-foreground"
              >
                {revSaving ? "Publicando..." : "Publicar avaliação"}
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Relacionados */}
      {related.length > 0 && (
        <section className="mt-16 border-t border-border pt-12">
          <h2 className="mb-6 font-display text-2xl font-bold md:text-3xl">
            Combine ou veja também
          </h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
