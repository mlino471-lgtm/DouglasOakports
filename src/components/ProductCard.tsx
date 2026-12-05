import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useCart } from "@/lib/cart";
import { calcInstallment, calcPixPrice, formatBRL } from "@/lib/products";
import type { Product } from "@/lib/types";

function useFavorite(id: string) {
  const [fav, setFav] = useState(false);
  useEffect(() => {
    try {
      const list = JSON.parse(localStorage.getItem("do_favs") || "[]");
      setFav(Array.isArray(list) && list.includes(id));
    } catch {}
  }, [id]);
  const toggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const list: string[] = JSON.parse(localStorage.getItem("do_favs") || "[]");
      const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
      localStorage.setItem("do_favs", JSON.stringify(next));
      setFav(next.includes(id));
    } catch {}
  };
  return { fav, toggle };
}

export function ProductCard({ product }: { product: Product }) {
  const { fav, toggle } = useFavorite(product.id);
  const { add } = useCart();

  const defaultColor = product.colors[0]?.name ?? "Padrão";
  const outOfStock = product.stock <= 0;
  const lowStock = product.stock > 0 && product.stock <= 3;

  function handleQuickAdd(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    add(product, defaultColor, 1);
  }

  return (
    <Link
      to="/produto/$slug"
      params={{ slug: product.slug }}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-border metal-plate transition-all hover:border-primary/60 hover:shadow-glow"
    >
      {product.badge && (
        <span className="absolute left-3 top-3 z-10 rounded-full bg-primary px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-primary-foreground shadow">
          {product.badge}
        </span>
      )}

      {lowStock && (
        <span className="absolute left-3 bottom-[52%] z-10 rounded-full border border-amber-400/50 bg-black/75 px-2.5 py-0.5 text-[10px] font-semibold text-amber-300 backdrop-blur">
          Últimas {product.stock} un.
        </span>
      )}
      {outOfStock && (
        <span className="absolute left-3 bottom-[52%] z-10 rounded-full border border-red-400/50 bg-black/80 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-red-300 backdrop-blur">
          Esgotado
        </span>
      )}

      <button
        type="button"
        onClick={toggle}
        aria-label={fav ? "Remover dos favoritos" : "Favoritar"}
        aria-pressed={fav}
        className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-border bg-background/80 backdrop-blur transition-colors hover:border-primary"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill={fav ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="2"
          style={{ color: fav ? "oklch(0.65 0.22 25)" : undefined }}
        >
          <path d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.6l-1-1a5.5 5.5 0 00-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 000-7.8z" />
        </svg>
      </button>

      <div className="relative aspect-[4/3] overflow-hidden bg-gradient-carbon">
        <img
          src={product.imageUrl}
          alt={`${product.brand} ${product.name}`}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          loading="lazy"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
            {product.brand} · {product.category}
          </p>
          <span className="text-[11px] font-semibold text-amber-400">
            ★ {product.rating.toFixed(1)}
          </span>
        </div>

        <h3 className="font-display text-lg font-semibold leading-tight text-foreground group-hover:text-primary transition-colors">
          {product.name}
        </h3>
        {product.model && (
          <p className="text-xs text-muted-foreground">Ref. {product.model}</p>
        )}

        <div className="mt-auto flex items-end justify-between pt-3">
          <div>
            {product.comparePrice && (
              <p className="text-xs text-muted-foreground line-through">
                {formatBRL(product.comparePrice)}
              </p>
            )}
            <p className="font-display text-xl font-bold text-primary">
              {formatBRL(product.price)}
            </p>
            <p className="text-[11px] font-semibold text-emerald-400">
              {formatBRL(calcPixPrice(product.price))} no PIX (5% OFF)
            </p>
            <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              ou 12x de {formatBRL(calcInstallment(product.price))}
            </p>
          </div>
          <div className="flex gap-1">
            {product.colors.slice(0, 3).map((c) => (
              <span
                key={c.name}
                className="h-4 w-4 rounded-full border border-white/20"
                style={{ background: c.hex }}
                title={c.name}
              />
            ))}
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            disabled={outOfStock}
            onClick={handleQuickAdd}
            className="flex-1 rounded-full bg-gradient-ignition px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {outOfStock ? "Indisponível" : "+ Carrinho"}
          </button>
          <span className="rounded-full border border-border px-3 py-2 text-[11px] font-semibold text-muted-foreground group-hover:border-primary group-hover:text-primary">
            Detalhes
          </span>
        </div>
      </div>
    </Link>
  );
}
