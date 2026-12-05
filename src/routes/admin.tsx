import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import {
  adminDeleteProductFn,
  adminListCouponsFn,
  adminListLeadsFn,
  adminListOrdersFn,
  adminListProductsFn,
  adminListRepairsFn,
  adminMarkMessageRepliedFn,
  adminUpdateOrderStatusFn,
  adminUpdateRepairFn,
  adminUpsertCouponFn,
  adminUpsertProductFn,
  getAdminOverviewFn,
} from "@/lib/api/admin.functions";
import { getCurrentUserFn, loginFn, logoutFn } from "@/lib/api/auth.functions";
import { formatBRL } from "@/lib/products";
import {
  DELIVERY_TYPE_LABELS,
  ORDER_STATUS_META,
  REPAIR_SERVICES_CATALOG,
  REPAIR_STATUS_META,
} from "@/lib/site";
import type {
  Brand,
  ContactMessage,
  Coupon,
  Lead,
  Order,
  OrderStatus,
  Product,
  ProductCategory,
  RepairOrder,
  RepairStatus,
  SessionUser,
} from "@/lib/types";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Painel Administrativo | Douglas Oakports" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

type OverviewData = Awaited<ReturnType<typeof getAdminOverviewFn>>;

type AdminTab =
  | "dashboard"
  | "produtos"
  | "pedidos"
  | "oficina"
  | "cupons"
  | "leads";

const IMAGE_PRESETS = [
  { label: "Holbrook Prizm", url: "/images/product-holbrook.jpg" },
  { label: "Juliet X-Metal", url: "/images/product-juliet.jpg" },
  { label: "Radar EV", url: "/images/product-radar.jpg" },
  { label: "Ray-Ban Aviator", url: "/images/product-aviator.jpg" },
  { label: "Ray-Ban Wayfarer", url: "/images/product-wayfarer.jpg" },
  { label: "Kit Lentes", url: "/images/product-lenses-kit.jpg" },
  { label: "Hero Escuro", url: "/images/hero-glasses.jpg" },
  { label: "Bancada Oficina", url: "/images/workshop-repair.jpg" },
];

function AdminPage() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState<AdminTab>("dashboard");
  const [mounted, setMounted] = useState(false);

  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [repairs, setRepairs] = useState<RepairOrder[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  const [prodSearch, setProdSearch] = useState("");
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [newCoupon, setNewCoupon] = useState({
    code: "",
    type: "percent" as "percent" | "fixed",
    value: "10",
    minOrder: "0",
    maxUses: "100",
    description: "",
  });

  useEffect(() => {
    setMounted(true);
    getCurrentUserFn()
      .then((u) => setUser(u))
      .finally(() => setAuthChecked(true));
  }, []);

  const refreshAll = useCallback(async () => {
    setLoadingData(true);
    try {
      const [ov, prods, ords, reps, coups, lds] = await Promise.all([
        getAdminOverviewFn(),
        adminListProductsFn(),
        adminListOrdersFn(),
        adminListRepairsFn(),
        adminListCouponsFn(),
        adminListLeadsFn(),
      ]);
      setOverview(ov);
      setProducts(prods);
      setOrders(ords);
      setRepairs(reps);
      setCoupons(coups);
      setLeads(lds.leads);
      setMessages(lds.messages);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao carregar painel.");
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "admin") {
      refreshAll();
    }
  }, [user, refreshAll]);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setAuthLoading(true);
    try {
      const logged = await loginFn({ data: loginForm });
      if (logged.role !== "admin") {
        toast.error("Esta conta não possui permissão de administrador.");
        return;
      }
      setUser(logged);
      toast.success("Acesso administrativo liberado!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha no login.");
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSaveProduct(e: FormEvent) {
    e.preventDefault();
    if (!editingProduct) return;
    try {
      await adminUpsertProductFn({
        data: {
          id: editingProduct.id,
          name: editingProduct.name || "",
          slug: editingProduct.slug,
          brand: (editingProduct.brand || "Oakley") as Brand,
          category: (editingProduct.category || "Óculos") as ProductCategory,
          model: editingProduct.model || null,
          sku: editingProduct.sku || "SKU-NEW",
          price: Number(editingProduct.price || 0),
          comparePrice: editingProduct.comparePrice
            ? Number(editingProduct.comparePrice)
            : null,
          stock: Number(editingProduct.stock ?? 0),
          active: editingProduct.active ?? true,
          featured: editingProduct.featured ?? false,
          description: editingProduct.description || "Produto original Douglas Oakports.",
          features: editingProduct.features?.length
            ? editingProduct.features
            : ["Original", "Garantia"],
          colors: editingProduct.colors?.length
            ? editingProduct.colors
            : [{ name: "Preto", hex: "#0a0a0a" }],
          imageUrl: editingProduct.imageUrl || "/images/product-holbrook.jpg",
          badge: editingProduct.badge || null,
        },
      });
      toast.success("Produto salvo!");
      setEditingProduct(null);
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar produto.");
    }
  }

  async function handleQuickStock(p: Product, delta: number) {
    const nextStock = Math.max(0, p.stock + delta);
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
          stock: nextStock,
          active: p.active,
          featured: p.featured,
          description: p.description,
          features: p.features,
          colors: p.colors,
          imageUrl: p.imageUrl,
          badge: p.badge,
        },
      });
      toast.success(`Estoque de ${p.name}: ${nextStock}`);
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao ajustar estoque.");
    }
  }

  async function handleDeleteProduct(id: string, name: string) {
    if (!confirm(`Excluir permanentemente "${name}"?`)) return;
    try {
      await adminDeleteProductFn({ data: { id } });
      toast.success("Produto removido.");
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao excluir.");
    }
  }

  async function handleUpdateOrder(
    order: Order,
    status: OrderStatus,
    trackingCode?: string | null,
  ) {
    try {
      await adminUpdateOrderStatusFn({
        data: {
          id: order.id,
          status,
          trackingCode: trackingCode !== undefined ? trackingCode : order.trackingCode,
        },
      });
      toast.success(`Pedido ${order.code} atualizado!`);
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao atualizar pedido.");
    }
  }

  async function handleUpdateRepair(
    repair: RepairOrder,
    status: RepairStatus,
    quotedPrice: number | null,
    technicianNotes: string | null,
  ) {
    try {
      await adminUpdateRepairFn({
        data: { id: repair.id, status, quotedPrice, technicianNotes },
      });
      toast.success(`OS ${repair.code} atualizada!`);
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao atualizar OS.");
    }
  }

  async function handleCreateCoupon(e: FormEvent) {
    e.preventDefault();
    try {
      await adminUpsertCouponFn({
        data: {
          code: newCoupon.code,
          type: newCoupon.type,
          value: Number(newCoupon.value),
          minOrder: Number(newCoupon.minOrder || 0),
          maxUses: newCoupon.maxUses ? Number(newCoupon.maxUses) : null,
          active: true,
          description: newCoupon.description || "Cupom promocional",
        },
      });
      toast.success("Cupom criado/atualizado!");
      setNewCoupon({
        code: "",
        type: "percent",
        value: "10",
        minOrder: "0",
        maxUses: "100",
        description: "",
      });
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar cupom.");
    }
  }

  if (!authChecked) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center text-sm text-muted-foreground">
        Verificando sessão administrativa...
      </div>
    );
  }

  if (!user || user.role !== "admin") {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-3xl border border-border metal-plate p-8">
          <p className="text-xs uppercase tracking-widest text-primary">Acesso Restrito</p>
          <h1 className="mt-1 font-display text-3xl font-bold">Painel Douglas Oakports</h1>
          <p className="mt-2 text-xs text-muted-foreground">
            Faça login como administrador para gerenciar estoque, pedidos e ordens de serviço da oficina.
          </p>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <input
              required
              type="email"
              placeholder="E-mail admin"
              value={loginForm.email}
              onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
              className="w-full rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
            />
            <input
              required
              type="password"
              placeholder="Senha"
              value={loginForm.password}
              onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
              className="w-full rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              disabled={authLoading}
              className="w-full rounded-full bg-gradient-ignition py-3.5 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-glow"
            >
              {authLoading ? "Autenticando..." : "Entrar no Painel"}
            </button>
          </form>

          <div className="mt-5 rounded-xl border border-border bg-background/70 p-3.5 text-xs text-muted-foreground">
            <p className="font-semibold text-foreground">Credenciais padrão de demonstração:</p>
            <p className="mt-1 font-mono">admin@douglasoakports.com.br</p>
            <p className="font-mono">Douglas@2026</p>
          </div>
        </div>
      </div>
    );
  }

  const filteredProducts = products.filter((p) => {
    if (!prodSearch.trim()) return true;
    const t = prodSearch.toLowerCase();
    return (
      p.name.toLowerCase().includes(t) ||
      p.brand.toLowerCase().includes(t) ||
      p.sku.toLowerCase().includes(t) ||
      (p.model ?? "").toLowerCase().includes(t)
    );
  });

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 md:px-8 md:py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="text-xs uppercase tracking-widest text-primary">
            Sistema Operacional · Ribeirão Preto
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold md:text-4xl">
            Painel Administrativo
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={refreshAll}
            disabled={loadingData}
            className="rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold hover:border-primary"
          >
            {loadingData ? "Atualizando..." : "↻ Atualizar"}
          </button>
          <button
            type="button"
            onClick={async () => {
              await logoutFn();
              window.location.reload();
            }}
            className="rounded-full border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-destructive"
          >
            Sair
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {(
          [
            ["dashboard", "Dashboard"],
            ["produtos", `Produtos (${products.length})`],
            ["pedidos", `Pedidos (${orders.length})`],
            ["oficina", `Oficina OS (${repairs.length})`],
            ["cupons", `Cupons (${coupons.length})`],
            ["leads", `Leads & Contatos (${leads.length + messages.length})`],
          ] as Array<[AdminTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-full border px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors ${
              tab === id
                ? "border-primary bg-primary text-primary-foreground shadow-glow"
                : "border-border bg-card text-muted-foreground hover:border-primary"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: DASHBOARD */}
      {tab === "dashboard" && overview && (
        <div className="mt-8 space-y-8">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <KpiCard
              title="Faturamento Loja"
              value={formatBRL(overview.kpis.revenue)}
              sub={`${overview.kpis.totalOrders} pedidos ativos`}
            />
            <KpiCard
              title="Pedidos Pendentes"
              value={String(overview.kpis.pendingOrders)}
              sub="Para separar / enviar"
            />
            <KpiCard
              title="OS em Aberto"
              value={String(overview.kpis.openRepairs)}
              sub="Oficina Ribeirão Preto"
            />
            <KpiCard
              title="Leads VIP"
              value={String(overview.kpis.leadsCount)}
              sub="Newsletter + Exit Modal"
            />
            <KpiCard
              title="Mensagens Novas"
              value={String(overview.kpis.unreadContacts)}
              sub="Aguardando resposta"
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-border bg-card p-6">
              <h2 className="font-display text-xl font-bold">Pedidos por Status</h2>
              <div className="mt-4 h-64">
                {mounted && (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={overview.ordersByStatus}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                      <XAxis dataKey="status" stroke="#999" fontSize={12} />
                      <YAxis stroke="#999" fontSize={12} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#1a1a1d",
                          borderColor: "#333",
                          borderRadius: "12px",
                        }}
                      />
                      <Bar dataKey="count" name="Pedidos" fill="#e63b2e" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-6">
              <h2 className="font-display text-xl font-bold">Estoque por Categoria</h2>
              <div className="mt-4 h-64">
                {mounted && (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={overview.productsByCategory}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                      <XAxis dataKey="category" stroke="#999" fontSize={12} />
                      <YAxis stroke="#999" fontSize={12} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#1a1a1d",
                          borderColor: "#333",
                          borderRadius: "12px",
                        }}
                      />
                      <Bar
                        dataKey="total_stock"
                        name="Unidades em estoque"
                        fill="#f59e0b"
                        radius={[6, 6, 0, 0]}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>

          {/* Alerta estoque baixo */}
          <div className="rounded-2xl border border-amber-500/30 bg-card p-6">
            <h2 className="font-display text-xl font-bold text-amber-300">
              ⚠ Alerta de estoque baixo (≤ 3 unidades)
            </h2>
            {overview.lowStockProducts.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">
                Todos os itens estão com estoque confortável.
              </p>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {overview.lowStockProducts.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-xl border border-border bg-background p-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{p.name}</p>
                      <p className="text-xs text-muted-foreground">{p.sku}</p>
                    </div>
                    <span className="ml-2 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-300">
                      {p.stock} un.
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PRODUTOS */}
      {tab === "produtos" && (
        <div className="mt-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              value={prodSearch}
              onChange={(e) => setProdSearch(e.target.value)}
              placeholder="Buscar produto, SKU ou código..."
              className="h-10 w-full max-w-sm rounded-full border border-border bg-card px-4 text-sm focus:border-primary focus:outline-none"
            />
            <button
              type="button"
              onClick={() =>
                setEditingProduct({
                  brand: "Oakley",
                  category: "Óculos",
                  stock: 5,
                  price: 990,
                  active: true,
                  featured: false,
                  imageUrl: "/images/product-holbrook.jpg",
                  colors: [{ name: "Matte Black", hex: "#0a0a0a" }],
                  features: ["Original", "Garantia"],
                })
              }
              className="rounded-full bg-gradient-ignition px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-glow"
            >
              + Novo Produto
            </button>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-border bg-card">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="p-4">Produto</th>
                  <th className="p-4">SKU / Ref</th>
                  <th className="p-4">Preço</th>
                  <th className="p-4">Estoque</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredProducts.map((p) => (
                  <tr key={p.id} className="hover:bg-background/40">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          className="h-10 w-12 rounded-lg object-cover"
                        />
                        <div>
                          <p className="font-semibold text-foreground">{p.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {p.brand} · {p.category}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 font-mono text-xs text-muted-foreground">
                      {p.sku}
                      {p.model ? ` · ${p.model}` : ""}
                    </td>
                    <td className="p-4 font-semibold text-primary">{formatBRL(p.price)}</td>
                    <td className="p-4">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleQuickStock(p, -1)}
                          className="h-6 w-6 rounded border border-border text-xs hover:border-primary"
                        >
                          −
                        </button>
                        <span className="w-7 text-center font-mono text-xs font-bold">
                          {p.stock}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleQuickStock(p, 1)}
                          className="h-6 w-6 rounded border border-border text-xs hover:border-primary"
                        >
                          +
                        </button>
                      </div>
                    </td>
                    <td className="p-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          p.active
                            ? "bg-emerald-500/15 text-emerald-400"
                            : "bg-zinc-500/20 text-zinc-400"
                        }`}
                      >
                        {p.active ? "Ativo" : "Inativo"}
                      </span>
                    </td>
                    <td className="p-4 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => setEditingProduct(p)}
                        className="text-xs font-semibold text-primary hover:underline"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(p.id, p.name)}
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
        </div>
      )}

      {/* TAB 3: PEDIDOS */}
      {tab === "pedidos" && (
        <div className="mt-8 space-y-4">
          {orders.map((o) => (
            <OrderAdminCard key={o.id} order={o} onUpdate={handleUpdateOrder} />
          ))}
        </div>
      )}

      {/* TAB 4: OFICINA OS */}
      {tab === "oficina" && (
        <div className="mt-8 space-y-4">
          {repairs.map((r) => (
            <RepairAdminCard key={r.id} repair={r} onUpdate={handleUpdateRepair} />
          ))}
        </div>
      )}

      {/* TAB 5: CUPONS */}
      {tab === "cupons" && (
        <div className="mt-8 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          <div className="space-y-3">
            {coupons.map((c) => (
              <div
                key={c.code}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-lg font-bold text-primary">{c.code}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        c.active
                          ? "bg-emerald-500/15 text-emerald-400"
                          : "bg-red-500/15 text-red-400"
                      }`}
                    >
                      {c.active ? "Ativo" : "Inativo"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{c.description}</p>
                  <p className="mt-1 text-xs text-foreground">
                    Desconto: {c.type === "percent" ? `${c.value}%` : formatBRL(c.value)} ·
                    Mínimo: {formatBRL(c.minOrder)} · Usos: {c.uses}
                    {c.maxUses ? `/${c.maxUses}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await adminUpsertCouponFn({
                      data: {
                        code: c.code,
                        type: c.type,
                        value: c.value,
                        minOrder: c.minOrder,
                        maxUses: c.maxUses,
                        active: !c.active,
                        description: c.description,
                      },
                    });
                    toast.success("Status do cupom alterado!");
                    await refreshAll();
                  }}
                  className="rounded-full border border-border px-4 py-1.5 text-xs font-semibold hover:border-primary"
                >
                  {c.active ? "Desativar" : "Ativar"}
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleCreateCoupon}
            className="h-fit rounded-2xl border border-border metal-plate p-6 space-y-3"
          >
            <h2 className="font-display text-xl font-bold">Criar / Atualizar Cupom</h2>
            <input
              required
              placeholder="Código (ex: VERAO15)"
              value={newCoupon.code}
              onChange={(e) =>
                setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })
              }
              className="w-full rounded-lg border border-border bg-background px-4 py-2.5 font-mono text-sm uppercase"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={newCoupon.type}
                onChange={(e) =>
                  setNewCoupon({
                    ...newCoupon,
                    type: e.target.value as "percent" | "fixed",
                  })
                }
                className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm"
              >
                <option value="percent">Percentual (%)</option>
                <option value="fixed">Valor Fixo (R$)</option>
              </select>
              <input
                required
                type="number"
                step="0.01"
                placeholder="Valor"
                value={newCoupon.value}
                onChange={(e) => setNewCoupon({ ...newCoupon, value: e.target.value })}
                className="rounded-lg border border-border bg-background px-4 py-2.5 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                placeholder="Pedido mínimo (R$)"
                value={newCoupon.minOrder}
                onChange={(e) => setNewCoupon({ ...newCoupon, minOrder: e.target.value })}
                className="rounded-lg border border-border bg-background px-4 py-2.5 text-sm"
              />
              <input
                type="number"
                placeholder="Limite usos"
                value={newCoupon.maxUses}
                onChange={(e) => setNewCoupon({ ...newCoupon, maxUses: e.target.value })}
                className="rounded-lg border border-border bg-background px-4 py-2.5 text-sm"
              />
            </div>
            <input
              placeholder="Descrição curta"
              value={newCoupon.description}
              onChange={(e) =>
                setNewCoupon({ ...newCoupon, description: e.target.value })
              }
              className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-full bg-gradient-ignition py-3 text-xs font-bold uppercase tracking-wider text-primary-foreground"
            >
              Salvar Cupom
            </button>
          </form>
        </div>
      )}

      {/* TAB 6: LEADS & CONTATOS */}
      {tab === "leads" && (
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-6">
            <h2 className="font-display text-xl font-bold">
              Mensagens de Contato ({messages.length})
            </h2>
            <div className="mt-4 space-y-3">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl border border-border bg-background p-4 text-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{m.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {m.email} {m.phone ? `· ${m.phone}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminMarkMessageRepliedFn({
                          data: {
                            id: m.id,
                            status: m.status === "novo" ? "respondido" : "novo",
                          },
                        });
                        await refreshAll();
                      }}
                      className={`rounded-full px-3 py-0.5 text-[10px] font-bold uppercase ${
                        m.status === "novo"
                          ? "bg-amber-500/20 text-amber-300"
                          : "bg-emerald-500/20 text-emerald-400"
                      }`}
                    >
                      {m.status === "novo" ? "Marcar respondido" : "Respondido"}
                    </button>
                  </div>
                  <p className="mt-2 text-xs font-semibold text-primary">{m.subject}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{m.message}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6">
            <h2 className="font-display text-xl font-bold">
              Leads Cadastrados ({leads.length})
            </h2>
            <div className="mt-4 space-y-2">
              {leads.map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between rounded-xl border border-border bg-background px-4 py-3 text-sm"
                >
                  <span>{l.email}</span>
                  <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-primary">
                    {l.source}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal de Edição / Criação de Produto */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setEditingProduct(null)}
        >
          <form
            onSubmit={handleSaveProduct}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-border metal-plate p-6 md:p-8 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold">
                {editingProduct.id ? "Editar Produto" : "Novo Produto"}
              </h2>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="h-8 w-8 rounded-full border border-border text-sm"
              >
                ✕
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                placeholder="Nome do produto"
                value={editingProduct.name || ""}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, name: e.target.value })
                }
                className="rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
              />
              <input
                required
                placeholder="SKU (ex: OAK-OO9102)"
                value={editingProduct.sku || ""}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, sku: e.target.value })
                }
                className="rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
              />
              <select
                value={editingProduct.brand || "Oakley"}
                onChange={(e) =>
                  setEditingProduct({
                    ...editingProduct,
                    brand: e.target.value as Brand,
                  })
                }
                className="rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
              >
                <option value="Oakley">Oakley</option>
                <option value="Ray-Ban">Ray-Ban</option>
                <option value="Prada">Prada</option>
                <option value="Carrera">Carrera</option>
              </select>
              <select
                value={editingProduct.category || "Óculos"}
                onChange={(e) =>
                  setEditingProduct({
                    ...editingProduct,
                    category: e.target.value as ProductCategory,
                  })
                }
                className="rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
              >
                <option value="Óculos">Óculos</option>
                <option value="Lentes">Lentes</option>
                <option value="Acessórios">Acessórios</option>
              </select>
              <input
                placeholder="Código modelo (ex: OO9102)"
                value={editingProduct.model || ""}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, model: e.target.value })
                }
                className="rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
              />
              <input
                placeholder="Badge (ex: Mais vendido)"
                value={editingProduct.badge || ""}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, badge: e.target.value })
                }
                className="rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
              />
              <input
                required
                type="number"
                step="0.01"
                placeholder="Preço (R$)"
                value={editingProduct.price ?? ""}
                onChange={(e) =>
                  setEditingProduct({
                    ...editingProduct,
                    price: Number(e.target.value),
                  })
                }
                className="rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
              />
              <input
                required
                type="number"
                placeholder="Estoque"
                value={editingProduct.stock ?? 0}
                onChange={(e) =>
                  setEditingProduct({
                    ...editingProduct,
                    stock: Number(e.target.value),
                  })
                }
                className="rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <span className="text-xs font-semibold uppercase text-muted-foreground">
                Imagem do catálogo
              </span>
              <select
                value={editingProduct.imageUrl || "/images/product-holbrook.jpg"}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, imageUrl: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
              >
                {IMAGE_PRESETS.map((img) => (
                  <option key={img.url} value={img.url}>
                    {img.label} ({img.url})
                  </option>
                ))}
              </select>
            </div>

            <textarea
              required
              rows={3}
              placeholder="Descrição detalhada"
              value={editingProduct.description || ""}
              onChange={(e) =>
                setEditingProduct({
                  ...editingProduct,
                  description: e.target.value,
                })
              }
              className="w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
            />

            <div className="flex items-center gap-6 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingProduct.active ?? true}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, active: e.target.checked })
                  }
                />
                Ativo na loja
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingProduct.featured ?? false}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      featured: e.target.checked,
                    })
                  }
                />
                Destaque
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="rounded-full border border-border px-5 py-2.5 text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-full bg-gradient-ignition px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-primary-foreground"
              >
                Salvar Produto
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function KpiCard({ title, value, sub }: { title: string; value: string; sub: string }) {
  return (
    <div className="rounded-2xl border border-border metal-plate p-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </p>
      <p className="mt-2 font-display text-3xl font-bold text-primary">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
    </div>
  );
}

function OrderAdminCard({
  order,
  onUpdate,
}: {
  order: Order;
  onUpdate: (o: Order, status: OrderStatus, tracking?: string | null) => Promise<void>;
}) {
  const [status, setStatus] = useState<OrderStatus>(order.status);
  const [tracking, setTracking] = useState(order.trackingCode || "");

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-base font-bold text-primary">{order.code}</span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                ORDER_STATUS_META[order.status]?.colorClass || ""
              }`}
            >
              {ORDER_STATUS_META[order.status]?.label || order.status}
            </span>
          </div>
          <p className="mt-1 text-sm font-semibold">
            {order.customerName} · {order.customerPhone} · {order.customerEmail}
          </p>
          <p className="text-xs text-muted-foreground">
            {DELIVERY_TYPE_LABELS[order.deliveryType]} · {order.city} – {order.state}
          </p>
          <p className="mt-2 text-xs text-foreground">
            Itens: {order.items.map((i) => `${i.qty}x ${i.name} (${i.color})`).join(", ")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-2 font-display text-xl font-bold text-primary">
            {formatBRL(order.total)}
          </span>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as OrderStatus)}
            className="h-9 rounded-lg border border-border bg-background px-3 text-xs font-semibold"
          >
            <option value="pendente">Pendente</option>
            <option value="confirmado">Confirmado</option>
            <option value="preparando">Separando</option>
            <option value="enviado">Enviado</option>
            <option value="entregue">Entregue</option>
            <option value="cancelado">Cancelado</option>
          </select>
          <input
            value={tracking}
            onChange={(e) => setTracking(e.target.value)}
            placeholder="Código rastreio"
            className="h-9 w-36 rounded-lg border border-border bg-background px-3 font-mono text-xs"
          />
          <button
            type="button"
            onClick={() => onUpdate(order, status, tracking || null)}
            className="h-9 rounded-full bg-primary px-4 text-xs font-bold uppercase text-primary-foreground"
          >
            Salvar
          </button>
        </div>
      </div>
    </div>
  );
}

function RepairAdminCard({
  repair,
  onUpdate,
}: {
  repair: RepairOrder;
  onUpdate: (
    r: RepairOrder,
    status: RepairStatus,
    quotedPrice: number | null,
    notes: string | null,
  ) => Promise<void>;
}) {
  const [status, setStatus] = useState<RepairStatus>(repair.status);
  const [quoted, setQuoted] = useState(
    repair.quotedPrice != null ? String(repair.quotedPrice) : "",
  );
  const [notes, setNotes] = useState(repair.technicianNotes || "");

  return (
    <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-base font-bold text-primary">{repair.code}</span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                REPAIR_STATUS_META[repair.status]?.colorClass || ""
              }`}
            >
              {REPAIR_STATUS_META[repair.status]?.label || repair.status}
            </span>
          </div>
          <p className="mt-1 text-sm font-semibold">
            {repair.brand} {repair.modelRef} — {repair.customerName} ({repair.customerPhone})
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{repair.description}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {repair.services.map((sId) => {
              const spec = REPAIR_SERVICES_CATALOG.find((x) => x.id === sId);
              return (
                <span
                  key={sId}
                  className="rounded-full border border-border bg-background px-2.5 py-0.5 text-[11px]"
                >
                  {spec?.title || sId}
                </span>
              );
            })}
          </div>
        </div>

        <div className="text-right text-xs text-muted-foreground">
          <p>
            Estimativa: {formatBRL(repair.estimatedMin)} – {formatBRL(repair.estimatedMax)}
          </p>
          <p>
            Modalidade: {repair.deliveryMode === "balcao_rp" ? "Balcão RP" : "Correios"}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as RepairStatus)}
          className="h-9 rounded-lg border border-border bg-background px-3 text-xs font-semibold"
        >
          <option value="recebido">Recebido</option>
          <option value="em_analise">Em análise</option>
          <option value="orcamento_enviado">Orçamento enviado</option>
          <option value="aprovado">Aprovado</option>
          <option value="em_manutencao">Em bancada</option>
          <option value="pronto">Pronto</option>
          <option value="entregue">Entregue</option>
          <option value="cancelado">Cancelado</option>
        </select>
        <input
          type="number"
          step="0.01"
          value={quoted}
          onChange={(e) => setQuoted(e.target.value)}
          placeholder="Valor fechado (R$)"
          className="h-9 w-36 rounded-lg border border-border bg-background px-3 text-xs"
        />
        <input
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Notas técnicas da bancada..."
          className="h-9 min-w-[200px] flex-1 rounded-lg border border-border bg-background px-3 text-xs"
        />
        <button
          type="button"
          onClick={() =>
            onUpdate(
              repair,
              status,
              quoted ? Number(quoted) : null,
              notes || null,
            )
          }
          className="h-9 rounded-full bg-primary px-4 text-xs font-bold uppercase text-primary-foreground"
        >
          Atualizar OS
        </button>
      </div>
    </div>
  );
}
