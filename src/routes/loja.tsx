import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";
import { ProductCard } from "@/components/ProductCard";
import { listProductsFn } from "@/lib/api/catalog.functions";
import { SITE_URL } from "@/lib/site";
import type { Product } from "@/lib/types";

const lojaSearchSchema = z.object({
  categoria: z.enum(["Todos", "Óculos", "Lentes", "Acessórios"]).optional(),
  marca: z.enum(["Todas", "Oakley", "Ray-Ban", "Prada", "Carrera"]).optional(),
  q: z.string().optional(),
  ordenar: z
    .enum(["destaque", "menor-preco", "maior-preco", "avaliacao"])
    .optional(),
});

export const Route = createFileRoute("/loja")({
  validateSearch: lojaSearchSchema,
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => {
    const products = await listProductsFn({
      data: {
        category: deps.categoria,
        brand: deps.marca,
        q: deps.q,
        sort: deps.ordenar,
        onlyActive: true,
      },
    });
    return { products };
  },
  head: () => ({
    meta: [
      { title: "Loja | Óculos Oakley, Ray-Ban e Lentes — Douglas Xports" },
      {
        name: "description",
        content:
          "Catálogo completo de óculos Oakley, Ray-Ban, Prada, Carrera, lentes de reposição originais e acessórios em Ribeirão Preto – SP.",
      },
      { property: "og:title", content: "Loja Douglas Xports — Óculos e Lentes" },
      {
        property: "og:description",
        content: "Óculos, lentes e acessórios originais em Ribeirão Preto – SP.",
      },
      { property: "og:url", content: `${SITE_URL}/loja` },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/loja` }],
  }),
  component: LojaPage,
});

function LojaPage() {
  const {
    categoria = "Todos",
    marca = "Todas",
    q = "",
    ordenar = "destaque",
  } = Route.useSearch();
  const { products } = Route.useLoaderData() as { products: Product[] };
  const navigate = useNavigate({ from: "/loja" });
  const [searchInput, setSearchInput] = useState(q);
  const PAGE_SIZE = 24;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [categoria, marca, q, ordenar]);

  const visibleProducts = products.slice(0, visibleCount);
  const hasMore = visibleCount < products.length;

  const categorias = ["Todos", "Óculos", "Lentes", "Acessórios"] as const;
  const marcas = ["Todas", "Oakley", "Ray-Ban", "Prada", "Carrera"] as const;

  function applySearch(e: FormEvent) {
    e.preventDefault();
    const val = searchInput.trim();
    navigate({
      search: (s) => ({
        ...s,
        q: val || undefined,
      }),
    });
  }

  function clearFilters() {
    setSearchInput("");
    navigate({ search: {} });
  }

  const hasFilters =
    categoria !== "Todos" || marca !== "Todas" || Boolean(q) || ordenar !== "destaque";

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 md:px-8 md:py-14">
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest text-primary">
            Catálogo Oficial · Estoque em Ribeirão Preto
          </p>
          <h1 className="mt-1 font-display text-4xl font-bold md:text-5xl">Nossa loja</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Óculos originais, lentes de reposição Prizm / G-15 e kits de manutenção com garantia e 5% OFF no PIX.
          </p>
        </div>
        <form onSubmit={applySearch} className="flex w-full gap-2 md:w-96">
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Buscar modelo ou código (OO9102)..."
            className="h-11 flex-1 rounded-full border border-border bg-card px-4 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
          />
          <button
            type="submit"
            className="h-11 rounded-full bg-primary px-5 text-xs font-bold uppercase tracking-wider text-primary-foreground hover:opacity-90"
          >
            Filtrar
          </button>
        </form>
      </div>

      <div className="mb-6 space-y-4 rounded-2xl border border-border bg-card/60 p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Categoria:
            </span>
            {categorias.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() =>
                  navigate({
                    search: (s) => ({
                      ...s,
                      categoria: c === "Todos" ? undefined : c,
                    }),
                  })
                }
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider transition-colors ${
                  categoria === c
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-muted-foreground hover:border-primary hover:text-primary"
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="sort-select"
              className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              Ordenar:
            </label>
            <select
              id="sort-select"
              value={ordenar}
              onChange={(e) =>
                navigate({
                  search: (s) => ({
                    ...s,
                    ordenar:
                      e.target.value === "destaque"
                        ? undefined
                        : (e.target.value as typeof ordenar),
                  }),
                })
              }
              className="h-9 rounded-full border border-border bg-background px-3 text-xs font-semibold text-foreground focus:border-primary focus:outline-none"
            >
              <option value="destaque">Destaques</option>
              <option value="menor-preco">Menor preço</option>
              <option value="maior-preco">Maior preço</option>
              <option value="avaliacao">Melhor avaliados</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Marca:
            </span>
            {marcas.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() =>
                  navigate({
                    search: (s) => ({
                      ...s,
                      marca: m === "Todas" ? undefined : m,
                    }),
                  })
                }
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider transition-colors ${
                  marca === m
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-muted-foreground hover:border-primary hover:text-primary"
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span>
              Exibindo <strong className="text-foreground">{visibleProducts.length}</strong> de{" "}
              <strong className="text-foreground">{products.length}</strong>{" "}
              {products.length === 1 ? "produto" : "produtos"}
            </span>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="font-semibold text-primary hover:underline"
              >
                Limpar filtros
              </button>
            )}
          </div>
        </div>
      </div>

      {products.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-12 text-center">
          <p className="font-display text-xl font-bold">Nenhum produto encontrado</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Tente outro termo de busca ou limpe os filtros selecionados.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-5 rounded-full bg-gradient-ignition px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-primary-foreground"
          >
            Mostrar todos os produtos
          </button>
        </div>
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>

          {hasMore && (
            <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                className="rounded-full bg-gradient-ignition px-7 py-3 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-glow hover:opacity-95"
              >
                Mostrar mais produtos (+{Math.min(PAGE_SIZE, products.length - visibleCount)})
              </button>
              <button
                type="button"
                onClick={() => setVisibleCount(products.length)}
                className="rounded-full border border-border bg-card px-6 py-3 text-xs font-bold uppercase tracking-wider text-foreground hover:border-primary hover:text-primary"
              >
                Ver todos ({products.length})
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
