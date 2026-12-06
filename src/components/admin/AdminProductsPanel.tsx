import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  adminDeleteProductFn,
  adminUpsertProductFn,
} from "@/lib/api/admin.functions";
import { formatBRL } from "@/lib/products";
import type {
  Brand,
  Product,
  ProductCategory,
  ProductColor,
} from "@/lib/types";
import { ImagePickerField } from "./ImagePickerField";

type DraftProduct = {
  id?: string;
  name: string;
  slug: string;
  brand: Brand;
  category: ProductCategory;
  model: string;
  sku: string;
  price: string;
  comparePrice: string;
  stock: string;
  active: boolean;
  featured: boolean;
  description: string;
  features: string[];
  colors: ProductColor[];
  imageUrl: string;
  badge: string;
  notifyPromo: boolean;
};

function toDraft(p?: Product): DraftProduct {
  if (!p) {
    return {
      name: "",
      slug: "",
      brand: "Oakley",
      category: "Óculos",
      model: "",
      sku: "",
      price: "990",
      comparePrice: "",
      stock: "5",
      active: true,
      featured: false,
      description: "",
      features: ["100% Original", "Proteção UV400", "Nota Fiscal + Garantia"],
      colors: [{ name: "Matte Black", hex: "#0a0a0a" }],
      imageUrl: "/images/product-holbrook.jpg",
      badge: "",
      notifyPromo: false,
    };
  }
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    brand: p.brand,
    category: p.category,
    model: p.model || "",
    sku: p.sku,
    price: String(p.price),
    comparePrice: p.comparePrice != null ? String(p.comparePrice) : "",
    stock: String(p.stock),
    active: p.active,
    featured: p.featured,
    description: p.description,
    features: p.features.length ? p.features : ["100% Original"],
    colors: p.colors.length ? p.colors : [{ name: "Preto", hex: "#0a0a0a" }],
    imageUrl: p.imageUrl,
    badge: p.badge || "",
    notifyPromo: false,
  };
}

export function AdminProductsPanel({
  products,
  onRefresh,
}: {
  products: Product[];
  onRefresh: () => Promise<void>;
}) {
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState<string>("Todos");
  const [brandFilter, setBrandFilter] = useState<string>("Todas");
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState<DraftProduct | null>(null);
  const [saving, setSaving] = useState(false);

  const [newFeature, setNewFeature] = useState("");
  const [newColorName, setNewColorName] = useState("");
  const [newColorHex, setNewColorHex] = useState("#dc2626");

  useEffect(() => {
    setPage(1);
  }, [search, catFilter, brandFilter]);

  const filtered = products.filter((p) => {
    if (catFilter !== "Todos" && p.category !== catFilter) return false;
    if (brandFilter !== "Todas" && p.brand !== brandFilter) return false;
    if (!search.trim()) return true;
    const t = search.toLowerCase();
    return (
      p.name.toLowerCase().includes(t) ||
      p.brand.toLowerCase().includes(t) ||
      p.sku.toLowerCase().includes(t) ||
      (p.model ?? "").toLowerCase().includes(t)
    );
  });

  const ADMIN_PAGE_SIZE = 20;
  const totalPages = Math.max(1, Math.ceil(filtered.length / ADMIN_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (safePage - 1) * ADMIN_PAGE_SIZE,
    safePage * ADMIN_PAGE_SIZE,
  );

  async function saveDraft(e: FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setSaving(true);
    try {
      await adminUpsertProductFn({
        data: {
          id: draft.id,
          name: draft.name,
          slug: draft.slug || undefined,
          brand: draft.brand,
          category: draft.category,
          model: draft.model || null,
          sku: draft.sku,
          price: Number(draft.price),
          comparePrice: draft.comparePrice ? Number(draft.comparePrice) : null,
          stock: Math.max(0, Number(draft.stock || 0)),
          active: draft.active,
          featured: draft.featured,
          description: draft.description,
          features: draft.features.filter((f) => f.trim()),
          colors: draft.colors.length
            ? draft.colors
            : [{ name: "Padrão", hex: "#0a0a0a" }],
          imageUrl: draft.imageUrl || "/images/product-holbrook.jpg",
          badge: draft.badge || null,
          notifyPromo: draft.notifyPromo,
        },
      });
      toast.success(
        draft.id
          ? `Produto "${draft.name}" atualizado!`
          : `Produto "${draft.name}" cadastrado na loja!`,
      );
      setDraft(null);
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar produto.");
    } finally {
      setSaving(false);
    }
  }

  async function quickUpdate(p: Product, patch: Partial<Product>) {
    try {
      await adminUpsertProductFn({
        data: {
          id: p.id,
          name: p.name,
          slug: p.slug,
          brand: p.brand,
          category: p.category,
          model: p.model,
          sku: p.sku,
          price: p.price,
          comparePrice: p.comparePrice,
          stock: patch.stock ?? p.stock,
          active: patch.active ?? p.active,
          featured: patch.featured ?? p.featured,
          description: p.description,
          features: p.features,
          colors: p.colors,
          imageUrl: p.imageUrl,
          badge: p.badge,
        },
      });
      toast.success("Atualizado!");
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao atualizar.");
    }
  }

  async function handleDelete(p: Product) {
    if (!confirm(`Excluir permanentemente "${p.name}" do catálogo?`)) return;
    try {
      await adminDeleteProductFn({ data: { id: p.id } });
      toast.success(`"${p.name}" excluído.`);
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao excluir.");
    }
  }

  const priceNum = Number(draft?.price || 0);
  const compareNum = Number(draft?.comparePrice || 0);
  const discountPct =
    compareNum > priceNum && priceNum > 0
      ? Math.round(((compareNum - priceNum) / compareNum) * 100)
      : 0;

  return (
    <div className="space-y-5">
      {/* Cabeçalho e filtros */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar produto, SKU ou código (OO9102)..."
            className="h-10 w-64 rounded-full border border-border bg-background px-4 text-xs focus:border-primary focus:outline-none"
          />
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="min-h-10 rounded-full border border-border bg-background px-4 py-2 text-xs font-semibold leading-normal"
          >
            <option value="Todos">Todas categorias</option>
            <option value="Óculos">Óculos</option>
            <option value="Lentes">Lentes</option>
            <option value="Acessórios">Acessórios</option>
          </select>
          <select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            className="min-h-10 rounded-full border border-border bg-background px-4 py-2 text-xs font-semibold leading-normal"
          >
            <option value="Todas">Todas marcas</option>
            <option value="Oakley">Oakley</option>
            <option value="Ray-Ban">Ray-Ban</option>
            <option value="Prada">Prada</option>
            <option value="Carrera">Carrera</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => setDraft(toDraft())}
          className="h-10 rounded-full bg-gradient-ignition px-6 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-glow hover:opacity-95"
        >
          + Adicionar Produto
        </button>
      </div>

      {/* Lista de Produtos */}
      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="p-4">Produto</th>
              <th className="p-4">SKU / Ref</th>
              <th className="p-4">Preço</th>
              <th className="p-4">Estoque</th>
              <th className="p-4">Visibilidade</th>
              <th className="p-4 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {paginated.map((p) => (
              <tr key={p.id} className="hover:bg-background/40">
                <td className="p-4">
                  <div className="flex items-center gap-3">
                    <img
                      src={p.imageUrl}
                      alt={p.name}
                      className="h-12 w-16 shrink-0 rounded-lg border border-border object-cover"
                    />
                    <div>
                      <p className="font-semibold text-foreground">{p.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {p.brand} · {p.category}
                        {p.badge ? ` · ${p.badge}` : ""}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="p-4 font-mono text-xs text-muted-foreground">
                  {p.sku}
                  {p.model ? ` · ${p.model}` : ""}
                </td>
                <td className="p-4">
                  {p.comparePrice && p.comparePrice > p.price && (
                    <p className="text-[11px] text-muted-foreground line-through">
                      {formatBRL(p.comparePrice)}
                    </p>
                  )}
                  <p className="font-semibold text-primary">{formatBRL(p.price)}</p>
                </td>
                <td className="p-4">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        quickUpdate(p, { stock: Math.max(0, p.stock - 1) })
                      }
                      className="h-7 w-7 rounded border border-border text-xs font-bold hover:border-primary"
                    >
                      −
                    </button>
                    <span className="w-7 text-center font-mono text-xs font-bold">
                      {p.stock}
                    </span>
                    <button
                      type="button"
                      onClick={() => quickUpdate(p, { stock: p.stock + 1 })}
                      className="h-7 w-7 rounded border border-border text-xs font-bold hover:border-primary"
                    >
                      +
                    </button>
                  </div>
                </td>
                <td className="p-4">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => quickUpdate(p, { active: !p.active })}
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        p.active
                          ? "bg-emerald-500/15 text-emerald-400"
                          : "bg-zinc-500/20 text-zinc-400"
                      }`}
                    >
                      {p.active ? "● Ativo" : "○ Oculto"}
                    </button>
                    <button
                      type="button"
                      onClick={() => quickUpdate(p, { featured: !p.featured })}
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        p.featured
                          ? "bg-amber-500/20 text-amber-300"
                          : "border border-border text-muted-foreground"
                      }`}
                    >
                      {p.featured ? "★ Destaque" : "☆ Normal"}
                    </button>
                  </div>
                </td>
                <td className="space-x-2 p-4 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => setDraft(toDraft(p))}
                    className="rounded-full border border-primary/50 px-3 py-1 text-xs font-bold text-primary hover:bg-primary hover:text-primary-foreground"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const copy = toDraft(p);
                      copy.id = undefined;
                      copy.name = `${p.name} (Cópia)`;
                      copy.slug = "";
                      copy.sku = `${p.sku}-2`;
                      setDraft(copy);
                    }}
                    className="text-xs font-semibold text-muted-foreground hover:text-foreground"
                  >
                    Duplicar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(p)}
                    className="text-xs font-semibold text-muted-foreground hover:text-destructive"
                  >
                    Excluir
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Paginação Admin */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-xs text-muted-foreground">
        <span>
          Página <strong className="text-foreground">{safePage}</strong> de{" "}
          <strong className="text-foreground">{totalPages}</strong> ·{" "}
          <strong className="text-foreground">{filtered.length}</strong> produtos
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((prev) => Math.max(1, prev - 1))}
            className="rounded-full border border-border px-4 py-1.5 font-semibold text-foreground disabled:opacity-40 hover:border-primary"
          >
            Anterior
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
            className="rounded-full border border-border px-4 py-1.5 font-semibold text-foreground disabled:opacity-40 hover:border-primary"
          >
            Próxima
          </button>
        </div>
      </div>

      {/* Modal Completo de Produto */}
      {draft && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDraft(null);
          }}
        >
          <form
            onSubmit={saveDraft}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-3xl space-y-5 overflow-y-auto rounded-3xl border border-border metal-plate p-6 md:p-8"
          >
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-primary">
                  Catálogo da Loja
                </p>
                <h2 className="font-display text-2xl font-bold">
                  {draft.id ? `Editar: ${draft.name}` : "Cadastrar Novo Produto"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="h-9 w-9 rounded-full border border-border text-sm hover:border-primary"
              >
                ✕
              </button>
            </div>

            {/* Bloco 1: Informações Básicas */}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-semibold text-muted-foreground">
                  Nome do Produto *
                </span>
                <input
                  required
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  placeholder="Ex: Sutro Prizm Road"
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
                />
              </label>
              <label className="block text-xs">
                <span className="font-semibold text-muted-foreground">
                  Código SKU *
                </span>
                <input
                  required
                  value={draft.sku}
                  onChange={(e) => setDraft({ ...draft, sku: e.target.value })}
                  placeholder="Ex: OAK-OO9406"
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3.5 py-2.5 font-mono text-sm"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-muted-foreground">Marca *</span>
                <select
                  value={draft.brand}
                  onChange={(e) =>
                    setDraft({ ...draft, brand: e.target.value as Brand })
                  }
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
                >
                  <option value="Oakley">Oakley</option>
                  <option value="Ray-Ban">Ray-Ban</option>
                  <option value="Prada">Prada</option>
                  <option value="Carrera">Carrera</option>
                </select>
              </label>
              <label className="block text-xs">
                <span className="font-semibold text-muted-foreground">
                  Categoria *
                </span>
                <select
                  value={draft.category}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      category: e.target.value as ProductCategory,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
                >
                  <option value="Óculos">Óculos</option>
                  <option value="Lentes">Lentes</option>
                  <option value="Acessórios">Acessórios</option>
                </select>
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-muted-foreground">
                  Referência / Modelo (para busca na haste)
                </span>
                <input
                  value={draft.model}
                  onChange={(e) => setDraft({ ...draft, model: e.target.value })}
                  placeholder="Ex: OO9102 ou RB3025"
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3.5 py-2.5 font-mono text-sm"
                />
              </label>
              <label className="block text-xs">
                <span className="font-semibold text-muted-foreground">
                  Selo / Etiqueta no Card (opcional)
                </span>
                <input
                  value={draft.badge}
                  onChange={(e) => setDraft({ ...draft, badge: e.target.value })}
                  placeholder="Ex: Mais vendido, Lançamento, Oferta"
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
                />
              </label>
            </div>

            {/* Bloco 2: Preço & Estoque */}
            <div className="grid gap-3 rounded-xl border border-border bg-background/60 p-4 sm:grid-cols-3">
              <label className="block text-xs">
                <span className="font-semibold text-muted-foreground">
                  Preço de Venda (R$) *
                </span>
                <input
                  required
                  type="number"
                  step="0.01"
                  value={draft.price}
                  onChange={(e) => setDraft({ ...draft, price: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm font-bold text-primary"
                />
              </label>
              <label className="block text-xs">
                <span className="font-semibold text-muted-foreground">
                  Preço "De" Riscado (opcional)
                </span>
                <input
                  type="number"
                  step="0.01"
                  value={draft.comparePrice}
                  onChange={(e) =>
                    setDraft({ ...draft, comparePrice: e.target.value })
                  }
                  placeholder="Ex: 1590"
                  className="mt-1 w-full rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm"
                />
                {discountPct > 0 && (
                  <span className="mt-1 block text-[11px] font-bold text-emerald-400">
                    Desconto exibido: {discountPct}% OFF
                  </span>
                )}
              </label>
              <label className="block text-xs">
                <span className="font-semibold text-muted-foreground">
                  Quantidade em Estoque *
                </span>
                <input
                  required
                  type="number"
                  min={0}
                  value={draft.stock}
                  onChange={(e) => setDraft({ ...draft, stock: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm"
                />
              </label>
            </div>

            {/* Bloco 3: Foto */}
            <ImagePickerField
              label="Foto do Produto"
              helper="Envie uma foto do computador ou escolha da galeria da loja"
              value={draft.imageUrl}
              onChange={(url) => setDraft({ ...draft, imageUrl: url })}
            />

            {/* Bloco 4: Descrição */}
            <label className="block text-xs">
              <span className="font-semibold text-muted-foreground">
                Descrição do Produto *
              </span>
              <textarea
                required
                rows={3}
                value={draft.description}
                onChange={(e) =>
                  setDraft({ ...draft, description: e.target.value })
                }
                placeholder="Descreva materiais, tecnologia da lente e diferenciais..."
                className="mt-1 w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
              />
            </label>

            {/* Bloco 5: Cores / Variantes */}
            <div className="space-y-2 rounded-xl border border-border bg-background/60 p-4">
              <p className="text-xs font-bold uppercase tracking-wider">
                Cores disponíveis ({draft.colors.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {draft.colors.map((c, idx) => (
                  <span
                    key={`${c.name}-${idx}`}
                    className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs"
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-white/25"
                      style={{ background: c.hex }}
                    />
                    {c.name}
                    {draft.colors.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            colors: draft.colors.filter((_, i) => i !== idx),
                          })
                        }
                        className="ml-1 text-muted-foreground hover:text-destructive"
                      >
                        ✕
                      </button>
                    )}
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="color"
                  value={newColorHex}
                  onChange={(e) => setNewColorHex(e.target.value)}
                  className="h-9 w-12 cursor-pointer rounded border border-border bg-card p-0.5"
                />
                <input
                  value={newColorName}
                  onChange={(e) => setNewColorName(e.target.value)}
                  placeholder="Nome da cor (ex: Prizm Ruby)"
                  className="h-9 flex-1 rounded-lg border border-border bg-card px-3 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newColorName.trim()) return;
                    setDraft({
                      ...draft,
                      colors: [
                        ...draft.colors,
                        { name: newColorName.trim(), hex: newColorHex },
                      ],
                    });
                    setNewColorName("");
                  }}
                  className="h-9 rounded-full border border-primary px-4 text-xs font-bold text-primary hover:bg-primary hover:text-primary-foreground"
                >
                  + Cor
                </button>
              </div>
            </div>

            {/* Bloco 6: Características */}
            <div className="space-y-2 rounded-xl border border-border bg-background/60 p-4">
              <p className="text-xs font-bold uppercase tracking-wider">
                Diferenciais / Características
              </p>
              <div className="flex flex-wrap gap-2">
                {draft.features.map((f, idx) => (
                  <span
                    key={`${f}-${idx}`}
                    className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1 text-xs"
                  >
                    ✓ {f}
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          features: draft.features.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-muted-foreground hover:text-destructive"
                    >
                      ✕
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2 pt-1">
                <input
                  value={newFeature}
                  onChange={(e) => setNewFeature(e.target.value)}
                  placeholder="Ex: Lente Polarizada HD"
                  className="h-9 flex-1 rounded-lg border border-border bg-card px-3 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newFeature.trim()) return;
                    setDraft({
                      ...draft,
                      features: [...draft.features, newFeature.trim()],
                    });
                    setNewFeature("");
                  }}
                  className="h-9 rounded-full border border-primary px-4 text-xs font-bold text-primary hover:bg-primary hover:text-primary-foreground"
                >
                  + Diferencial
                </button>
              </div>
            </div>

            {/* Bloco 7: Visibilidade */}
            <div className="flex flex-wrap items-center gap-6 text-xs font-semibold">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={draft.active}
                  onChange={(e) =>
                    setDraft({ ...draft, active: e.target.checked })
                  }
                />
                Produto visível na loja
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={draft.featured}
                  onChange={(e) =>
                    setDraft({ ...draft, featured: e.target.checked })
                  }
                />
                Exibir em Destaque na Página Inicial
              </label>
              <label className="flex items-center gap-2 text-primary">
                <input
                  type="checkbox"
                  checked={draft.notifyPromo}
                  onChange={(e) =>
                    setDraft({ ...draft, notifyPromo: e.target.checked })
                  }
                />
                Disparar e-mail de oferta para todos os clientes ao salvar
              </label>
            </div>

            <div className="flex justify-end gap-3 border-t border-border pt-4">
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="rounded-full border border-border px-6 py-2.5 text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-gradient-ignition px-7 py-2.5 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-glow"
              >
                {saving ? "Salvando..." : "Salvar Produto"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
