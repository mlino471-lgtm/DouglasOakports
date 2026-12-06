import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Logo } from "./Logo";
import { useCart } from "@/lib/cart";
import { formatBRL } from "@/lib/products";
import { useTheme } from "@/lib/theme";
import { useSiteContent } from "@/lib/site-content";
import type { SessionUser } from "@/lib/types";
import { getCurrentUserFn } from "@/lib/api/auth.functions";

type SubItem = {
  to: "/loja" | "/manutencao" | "/identificar-modelo" | "/contato" | "/rastrear";
  label: string;
  search?: Record<string, string>;
};

type NavItem = {
  label: string;
  to?: SubItem["to"];
  children?: SubItem[];
};

const NAV: NavItem[] = [
  {
    label: "Óculos",
    children: [
      { to: "/loja", label: "Oakley", search: { categoria: "Óculos", marca: "Oakley" } },
      { to: "/loja", label: "Ray-Ban", search: { categoria: "Óculos", marca: "Ray-Ban" } },
      { to: "/loja", label: "Prada & Carrera", search: { categoria: "Óculos" } },
      { to: "/loja", label: "Ver todos", search: { categoria: "Óculos" } },
    ],
  },
  {
    label: "Lentes",
    children: [
      { to: "/loja", label: "Oakley Prizm / Iridium", search: { categoria: "Lentes", marca: "Oakley" } },
      { to: "/loja", label: "Ray-Ban G-15 / Polarizada", search: { categoria: "Lentes", marca: "Ray-Ban" } },
      { to: "/identificar-modelo", label: "Identificar por código" },
    ],
  },
  { label: "Oficina", to: "/manutencao" },
];

const MOBILE_EXTRA: { label: string; to: SubItem["to"] }[] = [
  { label: "Identificar Modelo", to: "/identificar-modelo" },
  { label: "Rastrear Pedido", to: "/rastrear" },
  { label: "Contato", to: "/contato" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [user, setUser] = useState<SessionUser | null>(null);

  const navigate = useNavigate();
  const { items, count, subtotal, setQty, remove, drawerOpen, setDrawerOpen } = useCart();
  const { theme, setTheme } = useTheme();
  const { content } = useSiteContent();

  useEffect(() => {
    getCurrentUserFn()
      .then((u) => setUser(u))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  function onSearchSubmit(e: FormEvent) {
    e.preventDefault();
    const q = query.trim();
    setSearchOpen(false);
    setOpen(false);
    navigate({
      to: "/loja",
      search: q ? ({ q } as never) : ({} as never),
    });
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-xl transition-colors">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 py-2.5 md:px-6">
          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setOpen(true)}
              title="Abrir menu lateral"
              aria-label="Abrir menu lateral"
              aria-expanded={open}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:border-primary hover:text-primary"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <Link to="/" aria-label="Página inicial" className="shrink-0">
              <Logo />
            </Link>
          </div>

          <nav className="hidden items-center gap-2 lg:flex">
            {NAV.map((item) => {
              if (item.children) {
                const isOpen = openMenu === item.label;
                return (
                  <div
                    key={item.label}
                    className="relative"
                    onMouseEnter={() => setOpenMenu(item.label)}
                    onMouseLeave={() => setOpenMenu(null)}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenMenu(isOpen ? null : item.label)}
                      className="flex items-center gap-1 whitespace-nowrap px-2 py-2 text-xs font-medium uppercase tracking-wider text-muted-foreground transition-colors hover:text-primary"
                      aria-expanded={isOpen}
                      aria-haspopup="true"
                    >
                      {item.label}
                      <svg
                        viewBox="0 0 24 24"
                        className="h-3 w-3 shrink-0"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                      >
                        <path d="M6 9l6 6 6-6" />
                      </svg>
                    </button>
                    {isOpen && (
                      <div className="absolute left-0 top-full min-w-52 overflow-hidden rounded-xl border border-border bg-card shadow-glow">
                        {item.children.map((c) => (
                          <Link
                            key={c.label}
                            to={c.to}
                            search={c.search as never}
                            onClick={() => setOpenMenu(null)}
                            className="block px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-background hover:text-primary"
                          >
                            {c.label}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                );
              }
              return (
                <Link
                  key={item.label}
                  to={item.to!}
                  className="whitespace-nowrap px-2 py-2 text-xs font-medium uppercase tracking-wider text-muted-foreground transition-colors hover:text-primary"
                  activeProps={{
                    className:
                      "whitespace-nowrap px-2 py-2 text-xs font-medium uppercase tracking-wider text-primary",
                  }}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            {/* Theme toggle icon button */}
            <button
              type="button"
              onClick={() => setTheme(theme === "light" ? "dark" : "light")}
              title={theme === "light" ? "Mudar para fundo escuro" : "Mudar para fundo branco"}
              aria-label="Alternar tema claro/escuro"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:border-primary hover:text-primary"
            >
              {theme === "light" ? (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
                </svg>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              title="Buscar"
              aria-label="Buscar produtos ou código"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:border-primary hover:text-primary"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2">
                <circle cx="11" cy="11" r="7" />
                <path d="M21 21l-4.3-4.3" />
              </svg>
            </button>

            <Link
              to="/rastrear"
              title="Rastrear pedido"
              aria-label="Rastrear pedido"
              className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:border-primary hover:text-primary sm:flex"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M1 3h15v13H1zM16 8h4l3 3v5h-7V8z" />
                <circle cx="5.5" cy="18.5" r="2.5" />
                <circle cx="18.5" cy="18.5" r="2.5" />
              </svg>
            </Link>

            {user?.role === "admin" && (
              <Link
                to="/admin"
                title="Painel Administrativo"
                aria-label="Painel Administrativo"
                className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-primary/50 bg-primary/10 text-primary transition-colors hover:bg-primary hover:text-primary-foreground sm:flex"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </Link>
            )}

            <Link
              to="/conta"
              title={user ? `Minha Conta (${user.name})` : "Minha Conta"}
              aria-label="Minha Conta"
              className="relative hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:border-primary hover:text-primary sm:flex"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21c1-4 4-6 8-6s7 2 8 6" />
              </svg>
              {user && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-card" />
              )}
            </Link>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              title="Carrinho"
              aria-label="Abrir carrinho"
              className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:border-primary hover:text-primary"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 3h2l2.5 13h11l2.5-9H6" />
                <circle cx="9" cy="20" r="1.5" />
                <circle cx="18" cy="20" r="1.5" />
              </svg>
              {count > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground">
                  {count}
                </span>
              )}
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="border-t border-border bg-card/95 px-4 py-3">
            <form
              onSubmit={onSearchSubmit}
              className="mx-auto flex w-full max-w-3xl items-center gap-2"
            >
              <input
                type="search"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por modelo (Holbrook, Juliet, Aviator), código OO9102, lente..."
                className="h-11 flex-1 rounded-full border border-border bg-background px-5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
              <button
                type="submit"
                className="h-11 rounded-full bg-gradient-ignition px-6 text-xs font-bold uppercase tracking-wider text-primary-foreground"
              >
                Buscar
              </button>
            </form>
          </div>
        )}
      </header>

      {/* Slide-over Lateral Menu Drawer (Esquerda) */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex bg-black/65 backdrop-blur-sm animate-fade-in"
          onClick={() => setOpen(false)}
        >
          <aside
            aria-label="Menu do painel lateral"
            className="flex h-full w-[340px] max-w-[88vw] flex-col border-r border-border bg-card shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
              <Link to="/" onClick={() => setOpen(false)} className="shrink-0 scale-90 origin-left">
                <Logo />
              </Link>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fechar menu lateral"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground hover:border-primary hover:text-foreground"
              >
                ✕
              </button>
            </div>

            <nav className="flex-1 space-y-5 overflow-y-auto px-4 py-5">
              <div>
                <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-primary">
                  Catálogo
                </p>
                <div className="space-y-1">
                  <Link
                    to="/loja"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-background hover:text-primary"
                  >
                    <span>🛍️</span>
                    <span>Todos os produtos</span>
                  </Link>
                  <Link
                    to="/loja"
                    search={{ categoria: "Óculos", marca: "Oakley" } as never}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-background hover:text-primary"
                  >
                    <span>🕶️</span>
                    <span>Óculos Oakley</span>
                  </Link>
                  <Link
                    to="/loja"
                    search={{ categoria: "Óculos", marca: "Ray-Ban" } as never}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-background hover:text-primary"
                  >
                    <span>🕶️</span>
                    <span>Óculos Ray-Ban</span>
                  </Link>
                  <Link
                    to="/loja"
                    search={{ categoria: "Óculos" } as never}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-background hover:text-primary"
                  >
                    <span>✨</span>
                    <span>Prada &amp; Carrera</span>
                  </Link>
                  <Link
                    to="/loja"
                    search={{ categoria: "Lentes" } as never}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-background hover:text-primary"
                  >
                    <span>🔍</span>
                    <span>Lentes de reposição</span>
                  </Link>
                  <Link
                    to="/loja"
                    search={{ categoria: "Acessórios" } as never}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-background hover:text-primary"
                  >
                    <span>🧰</span>
                    <span>Acessórios &amp; Kits</span>
                  </Link>
                </div>
              </div>

              <div>
                <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-primary">
                  Oficina &amp; Atendimento
                </p>
                <div className="space-y-1">
                  <Link
                    to="/manutencao"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-background hover:text-primary"
                  >
                    <span>🔧</span>
                    <span>Oficina &amp; Manutenção (OS)</span>
                  </Link>
                  <Link
                    to="/identificar-modelo"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-background hover:text-primary"
                  >
                    <span>🔎</span>
                    <span>Identificar Modelo por Código</span>
                  </Link>
                  <Link
                    to="/rastrear"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-background hover:text-primary"
                  >
                    <span>🚚</span>
                    <span>Rastrear Pedido / Correios</span>
                  </Link>
                  <Link
                    to="/contato"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-background hover:text-primary"
                  >
                    <span>📍</span>
                    <span>Contato &amp; Localização</span>
                  </Link>
                </div>
              </div>

              <div>
                <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-primary">
                  Conta &amp; Gestão
                </p>
                <div className="space-y-1">
                  <Link
                    to="/conta"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-background hover:text-primary"
                  >
                    <span>👤</span>
                    <span>
                      {user ? `Minha Conta (${user.name.split(" ")[0]})` : "Minha Conta"}
                    </span>
                  </Link>
                  <Link
                    to="/admin"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary/10"
                  >
                    <span>🛡️</span>
                    <span>Painel Administrativo</span>
                  </Link>
                </div>
              </div>
            </nav>

            <div className="space-y-3 border-t border-border bg-background/50 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Tema de fundo
                </span>
                <div className="inline-flex rounded-full border border-border bg-card p-0.5">
                  <button
                    type="button"
                    onClick={() => setTheme("light")}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                      theme === "light"
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    ☀ Claro
                  </button>
                  <button
                    type="button"
                    onClick={() => setTheme("dark")}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                      theme === "dark"
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    🌙 Escuro
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {content.business.street} · {content.business.city} – {content.business.state}
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* Slide-over Cart Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm animate-fade-in"
          onClick={() => setDrawerOpen(false)}
        >
          <aside
            className="flex h-full w-full max-w-md flex-col border-l border-border bg-card shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <h2 className="font-display text-xl font-bold">Seu Carrinho</h2>
                <p className="text-xs text-muted-foreground">
                  {count} {count === 1 ? "item selecionado" : "itens selecionados"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Fechar carrinho"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-border text-muted-foreground hover:text-foreground"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <p className="text-4xl">🕶️</p>
                  <p className="mt-3 font-display text-lg font-bold">Carrinho vazio</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Explore óculos originais, lentes Prizm e kits de manutenção.
                  </p>
                  <Link
                    to="/loja"
                    onClick={() => setDrawerOpen(false)}
                    className="mt-5 rounded-full bg-gradient-ignition px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-primary-foreground"
                  >
                    Ver catálogo
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {items.map((item) => (
                    <div
                      key={`${item.productId}-${item.color}`}
                      className="flex items-center gap-3 rounded-xl border border-border bg-background p-3"
                    >
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="h-16 w-20 rounded-lg object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-sm font-bold">{item.name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {item.brand} · {item.color}
                        </p>
                        <p className="mt-1 text-xs font-bold text-primary">
                          {formatBRL(item.price * item.qty)}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <div className="flex items-center rounded-full border border-border">
                          <button
                            type="button"
                            onClick={() => setQty(item.productId, item.color, item.qty - 1)}
                            className="h-7 w-7 text-xs font-bold hover:text-primary"
                          >
                            −
                          </button>
                          <span className="w-5 text-center text-xs font-semibold">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => setQty(item.productId, item.color, item.qty + 1)}
                            className="h-7 w-7 text-xs font-bold hover:text-primary"
                          >
                            +
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => remove(item.productId, item.color)}
                          className="text-[10px] text-muted-foreground hover:text-destructive"
                        >
                          Remover
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {items.length > 0 && (
              <div className="border-t border-border bg-background/60 p-5">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs uppercase tracking-wider text-muted-foreground">
                    Subtotal
                  </span>
                  <span className="font-display text-2xl font-bold text-primary">
                    {formatBRL(subtotal)}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-emerald-400">
                  5% OFF pagando no PIX · Frete grátis acima de R$ 600
                </p>
                <Link
                  to="/carrinho"
                  onClick={() => setDrawerOpen(false)}
                  className="mt-4 flex w-full items-center justify-center rounded-full bg-gradient-ignition py-3.5 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-glow"
                >
                  Finalizar compra
                </Link>
              </div>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
