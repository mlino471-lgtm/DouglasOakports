import { createFileRoute, Link } from "@tanstack/react-router";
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
import { AdminCouponsPanel } from "@/components/admin/AdminCouponsPanel";
import { AdminHomeEditorPanel } from "@/components/admin/AdminHomeEditorPanel";
import { AdminProductsPanel } from "@/components/admin/AdminProductsPanel";
import {
  adminGetMarketingDataFn,
  adminListCouponsFn,
  adminListLeadsFn,
  adminListOrdersFn,
  adminListProductsFn,
  adminListRepairsFn,
  adminMarkMessageRepliedFn,
  adminRunAbandonedCartJobFn,
  adminSaveSettingsFn,
  adminSendPromoCampaignFn,
  adminTestCorreiosFn,
  adminTestInfinitePayFn,
  adminTestSmtpFn,
  adminUpdateOrderStatusFn,
  adminUpdateRepairFn,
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
  AbandonedCart,
  ContactMessage,
  Coupon,
  EmailLog,
  Lead,
  MarketingCampaign,
  Order,
  OrderStatus,
  Product,
  RepairOrder,
  RepairStatus,
  SessionUser,
  ShippingLookupResult,
  StoreSettings,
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
  | "pagina_inicial"
  | "cupons"
  | "pedidos"
  | "oficina"
  | "marketing"
  | "correios"
  | "leads";

function AdminPage() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState<AdminTab>("dashboard");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [repairs, setRepairs] = useState<RepairOrder[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [emails, setEmails] = useState<EmailLog[]>([]);
  const [abandonedCarts, setAbandonedCarts] = useState<AbandonedCart[]>([]);
  const [campaigns, setCampaigns] = useState<MarketingCampaign[]>([]);
  const [audienceCount, setAudienceCount] = useState(0);
  const [settings, setSettings] = useState<StoreSettings>({
    origin_cep: "14010170",
    abandoned_cart_minutes: "15",
    auto_email_enabled: "1",
    auto_promo_on_coupon: "1",
    correios_api_token: "",
    melhor_envio_token: "",
    infinitepay_handle: "",
    infinitepay_api_key: "",
    infinitepay_site_url: "",
    smtp_host: "",
    smtp_port: "587",
    smtp_user: "",
    smtp_pass: "",
    smtp_from: "Douglas Oakports <contato@douglasoakports.com.br>",
  });
  const [loadingData, setLoadingData] = useState(false);

  const [promoForm, setPromoForm] = useState({
    title: "Semana Oakley & Lentes Ribeirão Preto",
    subject: "Oferta Especial Douglas Oakports — 10% OFF + Frete Expresso!",
    headline: "Condição exclusiva para clientes cadastrados",
    bodyText:
      "Garanta seu novo Oakley, Ray-Ban ou renove suas lentes Prizm / Iridium na nossa oficina em Ribeirão Preto com 5% OFF no PIX e 12x sem juros.",
    couponCode: "DOUGLAS10",
  });
  const [emailFilter, setEmailFilter] = useState<string>("todos");
  const [previewEmail, setPreviewEmail] = useState<EmailLog | null>(null);

  const [correiosTest, setCorreiosTest] = useState({
    cep: "01310-100",
    weightGrams: "360",
    declaredValue: "890",
  });
  const [correiosResult, setCorreiosResult] =
    useState<ShippingLookupResult | null>(null);

  useEffect(() => {
    setMounted(true);
    getCurrentUserFn()
      .then((u) => setUser(u))
      .finally(() => setAuthChecked(true));
  }, []);

  const refreshAll = useCallback(async () => {
    setLoadingData(true);
    try {
      const [ov, prods, ords, reps, coups, lds, mkt] = await Promise.all([
        getAdminOverviewFn(),
        adminListProductsFn(),
        adminListOrdersFn(),
        adminListRepairsFn(),
        adminListCouponsFn(),
        adminListLeadsFn(),
        adminGetMarketingDataFn(),
      ]);
      setOverview(ov);
      setProducts(prods);
      setOrders(ords);
      setRepairs(reps);
      setCoupons(coups);
      setLeads(lds.leads);
      setMessages(lds.messages);
      setEmails(mkt.emails);
      setAbandonedCarts(mkt.abandonedCarts);
      setCampaigns(mkt.campaigns);
      setAudienceCount(mkt.audienceCount);
      setSettings(mkt.settings);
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
          trackingCode:
            trackingCode !== undefined ? trackingCode : order.trackingCode,
        },
      });
      toast.success(`Pedido ${order.code} atualizado!`);
      await refreshAll();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao atualizar pedido.",
      );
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

  async function handleSendPromoCampaign(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await adminSendPromoCampaignFn({ data: promoForm });
      toast.success(
        `Campanha enviada automaticamente para ${res.recipientsCount} clientes/leads!`,
      );
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao enviar campanha.");
    }
  }

  async function handleRunAbandonedCarts() {
    try {
      const res = await adminRunAbandonedCartJobFn();
      toast.success(
        res.processed > 0
          ? `${res.processed} lembrete(s) de carrinho enviados!`
          : "Nenhum carrinho pendente de lembrete no momento.",
      );
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao disparar lembretes.");
    }
  }

  async function handleRunCorreiosTest(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await adminTestCorreiosFn({
        data: {
          cep: correiosTest.cep,
          weightGrams: Number(correiosTest.weightGrams || 360),
          declaredValue: Number(correiosTest.declaredValue || 500),
        },
      });
      setCorreiosResult(res);
      toast.success(`Cotação calculada para ${res.city} – ${res.state}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "CEP inválido.");
    }
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    try {
      await adminSaveSettingsFn({ data: settings });
      toast.success("Configurações de Correios, SMTP e Automação salvas!");
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar.");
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
          <p className="text-xs uppercase tracking-widest text-primary">
            Acesso Restrito
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold">
            Painel Douglas Oakports
          </h1>
          <p className="mt-2 text-xs text-muted-foreground">
            Entre como administrador para gerenciar produtos, editar a página inicial, criar cupons e acompanhar pedidos.
          </p>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <input
              required
              type="email"
              placeholder="E-mail admin"
              value={loginForm.email}
              onChange={(e) =>
                setLoginForm({ ...loginForm, email: e.target.value })
              }
              className="w-full rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
            />
            <input
              required
              type="password"
              placeholder="Senha"
              value={loginForm.password}
              onChange={(e) =>
                setLoginForm({ ...loginForm, password: e.target.value })
              }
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
            <p className="font-semibold text-foreground">
              Credenciais padrão de demonstração:
            </p>
            <p className="mt-1 font-mono">admin@douglasoakports.com.br</p>
            <p className="font-mono">Douglas@2026</p>
          </div>
        </div>
      </div>
    );
  }

  const navGroups: Array<{
    group: string;
    items: Array<{
      id: AdminTab;
      icon: string;
      label: string;
      badge?: number | string;
    }>;
  }> = [
    {
      group: "Loja",
      items: [
        { id: "dashboard", icon: "📊", label: "Visão Geral" },
        { id: "produtos", icon: "🕶️", label: "Produtos", badge: products.length },
        { id: "pagina_inicial", icon: "🎨", label: "Página Inicial" },
        { id: "cupons", icon: "🏷️", label: "Cupons", badge: coupons.length },
      ],
    },
    {
      group: "Operação",
      items: [
        { id: "pedidos", icon: "📦", label: "Pedidos", badge: orders.length },
        { id: "oficina", icon: "🔧", label: "Oficina OS", badge: repairs.length },
        {
          id: "leads",
          icon: "👥",
          label: "Leads & Contatos",
          badge: leads.length + messages.length,
        },
      ],
    },
    {
      group: "Integrações",
      items: [
        {
          id: "marketing",
          icon: "✉️",
          label: "E-mails & Marketing",
          badge: emails.length,
        },
        { id: "correios", icon: "💳", label: "Pagamentos, Correios & SMTP" },
      ],
    },
  ];
  const navItems = navGroups.flatMap((g) => g.items);

  const filteredEmails = emails.filter((e) =>
    emailFilter === "todos" ? true : e.type === emailFilter,
  );

  function selectTab(id: AdminTab) {
    setTab(id);
    setMobileDrawerOpen(false);
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 md:px-6 md:py-10">
      {/* Mobile Top Bar (< md) */}
      <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3 md:hidden">
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-4 py-2 text-xs font-bold uppercase tracking-wider text-primary"
        >
          <span>☰</span>
          <span>Menu do Painel</span>
        </button>
        <span className="truncate text-xs font-bold text-foreground">
          {navItems.find((n) => n.id === tab)?.icon}{" "}
          {navItems.find((n) => n.id === tab)?.label}
        </span>
      </div>

      {/* Mobile Slide-Over Sidebar Drawer */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/65 backdrop-blur-sm md:hidden"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <aside
            aria-label="Menu lateral administrativo"
            className="flex h-full w-72 max-w-[85vw] flex-col border-r border-border bg-card p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-primary">
                  Administração
                </p>
                <p className="font-display text-lg font-bold">Douglas Oakports</p>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Fechar menu do painel"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-border text-sm"
              >
                ✕
              </button>
            </div>

            <nav className="mt-4 flex-1 space-y-4 overflow-y-auto">
              {navGroups.map((grp) => (
                <div key={grp.group}>
                  <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    {grp.group}
                  </p>
                  <div className="space-y-1">
                    {grp.items.map((item) => {
                      const active = tab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => selectTab(item.id)}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition-colors ${
                            active
                              ? "bg-primary text-primary-foreground shadow"
                              : "text-foreground hover:bg-background"
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <span>{item.icon}</span>
                            <span>{item.label}</span>
                          </span>
                          {item.badge !== undefined && (
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] ${
                                active
                                  ? "bg-black/25 text-white"
                                  : "bg-background text-muted-foreground"
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>

            <div className="space-y-2 border-t border-border pt-3">
              <Link
                to="/"
                onClick={() => setMobileDrawerOpen(false)}
                className="flex w-full items-center justify-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 py-2 text-xs font-bold uppercase text-primary"
              >
                👁️ Ver Loja Online
              </Link>
              <button
                type="button"
                onClick={async () => {
                  await logoutFn();
                  window.location.reload();
                }}
                className="w-full rounded-full border border-border py-1.5 text-xs font-semibold text-muted-foreground hover:text-destructive"
              >
                Sair
              </button>
            </div>
          </aside>
        </div>
      )}

      <div
        className={`grid gap-6 ${
          sidebarCollapsed
            ? "md:grid-cols-[76px_1fr]"
            : "md:grid-cols-[248px_1fr]"
        }`}
      >
        {/* Sidebar Lateral Permanente (Desktop & Tablet >= md) */}
        <aside className="hidden h-fit max-h-[calc(100vh-6rem)] flex-col justify-between space-y-4 overflow-y-auto rounded-2xl border border-border bg-card p-3 md:sticky md:top-20 md:flex">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
              {!sidebarCollapsed && (
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-primary">
                    Administração
                  </p>
                  <p className="mt-0.5 truncate font-display text-lg font-bold">
                    Douglas Oakports
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {user.email}
                  </p>
                </div>
              )}
              <button
                type="button"
                onClick={() => setSidebarCollapsed((c) => !c)}
                title={
                  sidebarCollapsed
                    ? "Expandir menu lateral"
                    : "Recolher menu lateral"
                }
                aria-label={
                  sidebarCollapsed
                    ? "Expandir menu lateral"
                    : "Recolher menu lateral"
                }
                className="mx-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-background text-xs font-bold text-muted-foreground hover:border-primary hover:text-primary"
              >
                {sidebarCollapsed ? "▶" : "◀"}
              </button>
            </div>

            <nav className="space-y-4" aria-label="Menu lateral do administrador">
              {navGroups.map((grp) => (
                <div key={grp.group}>
                  {!sidebarCollapsed && (
                    <p className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      {grp.group}
                    </p>
                  )}
                  <div className="space-y-1">
                    {grp.items.map((item) => {
                      const active = tab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          title={item.label}
                          onClick={() => selectTab(item.id)}
                          className={`flex w-full items-center ${
                            sidebarCollapsed
                              ? "justify-center px-2"
                              : "justify-between px-3"
                          } gap-2 rounded-xl py-2.5 text-left text-xs font-bold transition-colors ${
                            active
                              ? "bg-primary text-primary-foreground shadow"
                              : "text-foreground hover:bg-background"
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <span className="text-sm">{item.icon}</span>
                            {!sidebarCollapsed && <span>{item.label}</span>}
                          </span>
                          {!sidebarCollapsed && item.badge !== undefined && (
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] ${
                                active
                                  ? "bg-black/25 text-white"
                                  : "bg-background text-muted-foreground"
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
          </div>

          <div className="space-y-2 border-t border-border pt-3">
            <Link
              to="/"
              title="Ver Loja Online"
              className="flex w-full items-center justify-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 py-2 text-xs font-bold uppercase text-primary hover:bg-primary hover:text-primary-foreground"
            >
              <span>👁️</span>
              {!sidebarCollapsed && <span>Ver Loja Online</span>}
            </Link>
            {!sidebarCollapsed && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={refreshAll}
                  disabled={loadingData}
                  className="flex-1 rounded-full border border-border py-1.5 text-[11px] font-semibold hover:border-primary"
                >
                  {loadingData ? "..." : "↻ Atualizar"}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await logoutFn();
                    window.location.reload();
                  }}
                  className="flex-1 rounded-full border border-border py-1.5 text-[11px] font-semibold text-muted-foreground hover:text-destructive"
                >
                  Sair
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* Área Principal */}
        <div className="min-w-0 space-y-6">
          {/* Cabeçalho da seção atual */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div>
              <p className="text-xs uppercase tracking-widest text-primary">
                Painel de Controle Fácil
              </p>
              <h1 className="font-display text-3xl font-bold">
                {navItems.find((n) => n.id === tab)?.icon}{" "}
                {navItems.find((n) => n.id === tab)?.label}
              </h1>
            </div>
          </div>

          {/* TAB: DASHBOARD */}
          {tab === "dashboard" && overview && (
            <div className="space-y-6">
              {/* Atalhos Rápidos */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <button
                  type="button"
                  onClick={() => setTab("produtos")}
                  className="rounded-2xl border border-primary/40 bg-primary/10 p-4 text-left transition-transform hover:scale-[1.01]"
                >
                  <p className="text-lg">🕶️</p>
                  <p className="mt-1 font-display text-lg font-bold text-foreground">
                    Gerenciar Produtos
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Adicionar, editar fotos, preços e estoque
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setTab("pagina_inicial")}
                  className="rounded-2xl border border-border metal-plate p-4 text-left transition-transform hover:scale-[1.01] hover:border-primary"
                >
                  <p className="text-lg">🎨</p>
                  <p className="mt-1 font-display text-lg font-bold text-foreground">
                    Editar Página Inicial
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Alterar textos, capa, banners, FAQ e rodapé
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setTab("cupons")}
                  className="rounded-2xl border border-border metal-plate p-4 text-left transition-transform hover:scale-[1.01] hover:border-primary"
                >
                  <p className="text-lg">🏷️</p>
                  <p className="mt-1 font-display text-lg font-bold text-foreground">
                    Criar Cupons
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Descontos em % ou R$ + aviso por e-mail
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setTab("marketing")}
                  className="rounded-2xl border border-border metal-plate p-4 text-left transition-transform hover:scale-[1.01] hover:border-primary"
                >
                  <p className="text-lg">✉️</p>
                  <p className="mt-1 font-display text-lg font-bold text-foreground">
                    Disparar Promoção
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Enviar ofertas e lembretes de carrinho
                  </p>
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <KpiCard
                  title="Faturamento Loja"
                  value={formatBRL(overview.kpis.revenue)}
                  sub={`${overview.kpis.totalOrders} pedidos ativos`}
                />
                <KpiCard
                  title="Pedidos Pendentes"
                  value={String(overview.kpis.pendingOrders)}
                  sub="Para separar / postar"
                />
                <KpiCard
                  title="OS em Aberto"
                  value={String(overview.kpis.openRepairs)}
                  sub="Oficina Ribeirão Preto"
                />
                <KpiCard
                  title="E-mails & Carrinhos"
                  value={`${overview.kpis.emailsSent} / ${overview.kpis.abandonedCarts}`}
                  sub="Enviados / Carrinhos abertos"
                />
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-border bg-card p-6">
                  <h2 className="font-display text-xl font-bold">
                    Pedidos por Status
                  </h2>
                  <div className="mt-4 h-64">
                    {mounted && (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={overview.ordersByStatus}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#55555544" />
                          <XAxis dataKey="status" stroke="#888" fontSize={12} />
                          <YAxis stroke="#888" fontSize={12} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "#1a1a1d",
                              borderColor: "#333",
                              borderRadius: "12px",
                              color: "#fff",
                            }}
                          />
                          <Bar
                            dataKey="count"
                            name="Pedidos"
                            fill="#e63b2e"
                            radius={[6, 6, 0, 0]}
                            isAnimationActive={false}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-border bg-card p-6">
                  <h2 className="font-display text-xl font-bold">
                    Estoque por Categoria
                  </h2>
                  <div className="mt-4 h-64">
                    {mounted && (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={overview.productsByCategory}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#55555544" />
                          <XAxis dataKey="category" stroke="#888" fontSize={12} />
                          <YAxis stroke="#888" fontSize={12} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "#1a1a1d",
                              borderColor: "#333",
                              borderRadius: "12px",
                              color: "#fff",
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

          {/* TAB: PRODUTOS COMPLETO */}
          {tab === "produtos" && (
            <AdminProductsPanel products={products} onRefresh={refreshAll} />
          )}

          {/* TAB: EDITOR VISUAL DA PÁGINA INICIAL */}
          {tab === "pagina_inicial" && (
            <AdminHomeEditorPanel products={products} />
          )}

          {/* TAB: CUPONS COMPLETO */}
          {tab === "cupons" && (
            <AdminCouponsPanel coupons={coupons} onRefresh={refreshAll} />
          )}

          {/* TAB: PEDIDOS */}
          {tab === "pedidos" && (
            <div className="space-y-4">
              {orders.map((o) => (
                <OrderAdminCard
                  key={o.id}
                  order={o}
                  onUpdate={handleUpdateOrder}
                />
              ))}
            </div>
          )}

          {/* TAB: OFICINA OS */}
          {tab === "oficina" && (
            <div className="space-y-4">
              {repairs.map((r) => (
                <RepairAdminCard
                  key={r.id}
                  repair={r}
                  onUpdate={handleUpdateRepair}
                />
              ))}
            </div>
          )}

          {/* TAB: E-MAILS & MARKETING AUTOMÁTICO */}
          {tab === "marketing" && (
            <div className="space-y-8">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <KpiCard
                  title="Base Alcançável"
                  value={String(audienceCount)}
                  sub="Clientes e leads ativos"
                />
                <KpiCard
                  title="E-mails Enviados"
                  value={String(emails.length)}
                  sub="Automáticos + campanhas"
                />
                <KpiCard
                  title="Carrinhos Abertos"
                  value={String(
                    abandonedCarts.filter(
                      (c) => !c.recovered && !c.reminderSentAt,
                    ).length,
                  )}
                  sub="Elegíveis para lembrete"
                />
                <KpiCard
                  title="Campanhas Promo"
                  value={String(campaigns.length)}
                  sub="Disparos realizados"
                />
              </div>

              <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
                <form
                  onSubmit={handleSendPromoCampaign}
                  className="space-y-3 rounded-2xl border border-border metal-plate p-6"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-2xl font-bold">
                      Disparar Promoção para Todos ({audienceCount})
                    </h2>
                    <span className="rounded-full bg-primary/15 px-3 py-1 text-[10px] font-bold uppercase text-primary">
                      Automático
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Envia um e-mail promocional com cupom para todos os clientes e leads inscritos.
                  </p>

                  <input
                    required
                    placeholder="Título interno da campanha"
                    value={promoForm.title}
                    onChange={(e) =>
                      setPromoForm({ ...promoForm, title: e.target.value })
                    }
                    className="w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
                  />
                  <input
                    required
                    placeholder="Assunto do e-mail"
                    value={promoForm.subject}
                    onChange={(e) =>
                      setPromoForm({ ...promoForm, subject: e.target.value })
                    }
                    className="w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
                  />
                  <input
                    required
                    placeholder="Chamada principal (Headline)"
                    value={promoForm.headline}
                    onChange={(e) =>
                      setPromoForm({ ...promoForm, headline: e.target.value })
                    }
                    className="w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
                  />
                  <textarea
                    required
                    rows={3}
                    placeholder="Mensagem promocional..."
                    value={promoForm.bodyText}
                    onChange={(e) =>
                      setPromoForm({ ...promoForm, bodyText: e.target.value })
                    }
                    className="w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
                  />
                  <div className="flex flex-wrap items-center gap-3">
                    <select
                      value={promoForm.couponCode}
                      onChange={(e) =>
                        setPromoForm({
                          ...promoForm,
                          couponCode: e.target.value,
                        })
                      }
                      className="h-11 rounded-lg border border-border bg-background px-3 font-mono text-xs font-bold"
                    >
                      <option value="">Sem cupom</option>
                      {coupons
                        .filter((c) => c.active)
                        .map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.code} (
                            {c.type === "percent"
                              ? `${c.value}%`
                              : formatBRL(c.value)}
                            )
                          </option>
                        ))}
                    </select>
                    <button
                      type="submit"
                      className="h-11 flex-1 rounded-full bg-gradient-ignition px-6 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-glow"
                    >
                      Enviar Promoção Agora
                    </button>
                  </div>
                </form>

                <div className="space-y-4 rounded-2xl border border-border bg-card p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-2xl font-bold">
                        Carrinhos Abandonados
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        Itens aguardando no carrinho + disparo automático a cada 60s
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleRunAbandonedCarts}
                      className="rounded-full bg-primary px-4 py-2 text-xs font-bold uppercase text-primary-foreground"
                    >
                      Disparar Lembretes Agora
                    </button>
                  </div>

                  <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
                    {abandonedCarts.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        Nenhum carrinho registrado ainda.
                      </p>
                    ) : (
                      abandonedCarts.map((c) => (
                        <div
                          key={c.id}
                          className="rounded-xl border border-border bg-background p-3.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-foreground">
                              {c.email || "Visitante (sem e-mail)"}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                c.recovered
                                  ? "bg-emerald-500/15 text-emerald-400"
                                  : c.reminderSentAt
                                    ? "bg-sky-500/15 text-sky-300"
                                    : "bg-amber-500/15 text-amber-300"
                              }`}
                            >
                              {c.recovered
                                ? "Convertido"
                                : c.reminderSentAt
                                  ? "Lembrete enviado"
                                  : "Aguardando"}
                            </span>
                          </div>
                          <p className="mt-1 text-muted-foreground">
                            {c.items
                              .map((i) => `${i.qty}x ${i.name}`)
                              .join(", ")}{" "}
                            ·{" "}
                            <strong className="text-primary">
                              {formatBRL(c.subtotal)}
                            </strong>
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-4 rounded-2xl border border-border bg-card p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display text-2xl font-bold">
                    Caixa de Saída (E-mails Automáticos &amp; Marketing)
                  </h2>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      ["todos", "Todos"],
                      ["order_confirmed", "Compra Confirmada"],
                      ["order_shipped", "Rastreio Correios"],
                      ["abandoned_cart", "Carrinho"],
                      ["promo_campaign", "Promoções"],
                      ["welcome", "Boas-vindas"],
                    ].map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setEmailFilter(val)}
                        className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${
                          emailFilter === val
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border text-muted-foreground"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border uppercase text-muted-foreground">
                      <tr>
                        <th className="p-3">Destino</th>
                        <th className="p-3">Tipo</th>
                        <th className="p-3">Assunto</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-right">Ação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredEmails.map((em) => (
                        <tr key={em.id} className="hover:bg-background/40">
                          <td className="p-3 font-medium">{em.toEmail}</td>
                          <td className="p-3">
                            <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-primary">
                              {em.type}
                            </span>
                          </td>
                          <td className="p-3">{em.subject}</td>
                          <td className="p-3 text-muted-foreground">
                            {em.status} · {em.createdAt}
                          </td>
                          <td className="p-3 text-right">
                            <button
                              type="button"
                              onClick={() => setPreviewEmail(em)}
                              className="rounded-full border border-primary px-3 py-1 text-[11px] font-bold text-primary hover:bg-primary hover:text-primary-foreground"
                            >
                              Visualizar HTML
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB: CORREIOS & SMTP */}
          {tab === "correios" && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="space-y-4 rounded-2xl border border-border metal-plate p-6">
                <h2 className="font-display text-2xl font-bold">
                  Teste Integrado de Frete Correios
                </h2>
                <p className="text-xs text-muted-foreground">
                  Simule CEP de destino, peso real em gramas e valor declarado usando o motor exato dos Correios (origem Ribeirão Preto – SP).
                </p>
                <form
                  onSubmit={handleRunCorreiosTest}
                  className="grid gap-3 sm:grid-cols-3"
                >
                  <input
                    required
                    value={correiosTest.cep}
                    onChange={(e) =>
                      setCorreiosTest({ ...correiosTest, cep: e.target.value })
                    }
                    placeholder="CEP destino"
                    className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm"
                  />
                  <input
                    required
                    type="number"
                    value={correiosTest.weightGrams}
                    onChange={(e) =>
                      setCorreiosTest({
                        ...correiosTest,
                        weightGrams: e.target.value,
                      })
                    }
                    placeholder="Peso (g)"
                    className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm"
                  />
                  <input
                    required
                    type="number"
                    value={correiosTest.declaredValue}
                    onChange={(e) =>
                      setCorreiosTest({
                        ...correiosTest,
                        declaredValue: e.target.value,
                      })
                    }
                    placeholder="Valor (R$)"
                    className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm"
                  />
                  <button
                    type="submit"
                    className="rounded-full bg-gradient-ignition py-3 text-xs font-bold uppercase tracking-wider text-primary-foreground sm:col-span-3"
                  >
                    Simular Cotação Correios
                  </button>
                </form>

                {correiosResult && (
                  <div className="space-y-3 border-t border-border pt-4 text-xs">
                    <p className="font-semibold">
                      Origem {correiosResult.originCep} → {correiosResult.city} –{" "}
                      {correiosResult.state} ({correiosResult.cep}) · Peso cobrado:{" "}
                      {(correiosResult.billedWeightGrams / 1000).toFixed(2)} kg (
                      {correiosResult.dimensions})
                    </p>
                    {correiosResult.options.map((opt) => (
                      <div
                        key={opt.id}
                        className="flex items-center justify-between rounded-xl border border-border bg-background p-3"
                      >
                        <div>
                          <p className="font-bold text-foreground">
                            {opt.label}
                          </p>
                          <p className="text-emerald-400">
                            Chega em: {opt.estimatedDateFormatted} ({opt.days})
                          </p>
                          <p className="text-muted-foreground">{opt.provider}</p>
                        </div>
                        <span className="font-display text-lg font-bold text-primary">
                          {opt.price === 0 ? "GRÁTIS" : formatBRL(opt.price)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <form
                onSubmit={handleSaveSettings}
                className="space-y-4 rounded-2xl border border-border bg-card p-6"
              >
                <h2 className="font-display text-2xl font-bold">
                  Pagamentos InfinitePay, Correios &amp; SMTP
                </h2>

                {/* InfinitePay Block */}
                <div className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-primary">
                        💳 InfinitePay — Checkout Integrado
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Informe sua InfiniteTag (sem o $) para gerar links de pagamento PIX e Cartão até 12x automaticamente no checkout.
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-xs">
                      <span className="font-semibold text-muted-foreground">
                        InfiniteTag / Handle (sem $)
                      </span>
                      <input
                        value={settings.infinitepay_handle}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            infinitepay_handle: e.target.value.replace(/^\$+/, ""),
                          })
                        }
                        placeholder="Ex: douglasoakports"
                        className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="block text-xs">
                      <span className="font-semibold text-muted-foreground">
                        API Key InfinitePay (opcional — inchk_...)
                      </span>
                      <input
                        type="password"
                        value={settings.infinitepay_api_key}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            infinitepay_api_key: e.target.value,
                          })
                        }
                        placeholder="inchk_... (se habilitada no painel)"
                        className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                      />
                    </label>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-xs">
                      <span className="font-semibold text-muted-foreground">
                        URL pública do site (para retorno/webhook)
                      </span>
                      <input
                        value={settings.infinitepay_site_url}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            infinitepay_site_url: e.target.value,
                          })
                        }
                        placeholder="https://douglasoakports.com.br"
                        className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
                      />
                    </label>
                    <label className="block text-xs">
                      <span className="font-semibold text-muted-foreground">
                        Endpoint de Webhook (automático)
                      </span>
                      <input
                        readOnly
                        value="/api/webhooks/infinitepay"
                        className="mt-1 w-full rounded-lg border border-border bg-background/60 px-3 py-2 font-mono text-xs text-muted-foreground"
                      />
                    </label>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const res = await adminTestInfinitePayFn();
                          if (res.ok) {
                            toast.success(res.message);
                          } else {
                            toast.info(res.message);
                          }
                        } catch (err) {
                          toast.error(
                            err instanceof Error
                              ? err.message
                              : "Erro ao testar InfinitePay.",
                          );
                        }
                      }}
                      className="rounded-full border border-primary/50 bg-background px-4 py-1.5 text-xs font-bold text-primary hover:bg-primary hover:text-primary-foreground"
                    >
                      ⚡ Testar Conexão InfinitePay
                    </button>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs">
                    <span className="font-semibold text-muted-foreground">
                      CEP Origem (RP)
                    </span>
                    <input
                      value={settings.origin_cep}
                      onChange={(e) =>
                        setSettings({ ...settings, origin_cep: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="font-semibold text-muted-foreground">
                      Delay Carrinho Abandonado (min)
                    </span>
                    <input
                      type="number"
                      value={settings.abandoned_cart_minutes}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          abandoned_cart_minutes: e.target.value,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                    />
                  </label>
                </div>

                <label className="block text-xs">
                  <span className="font-semibold text-muted-foreground">
                    Token Oficial Correios CWS (opcional)
                  </span>
                  <input
                    value={settings.correios_api_token}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        correios_api_token: e.target.value,
                      })
                    }
                    placeholder="Deixe vazio para usar tabela nacional exata"
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>

                <label className="block text-xs">
                  <span className="font-semibold text-muted-foreground">
                    Token Melhor Envio (opcional)
                  </span>
                  <input
                    value={settings.melhor_envio_token}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        melhor_envio_token: e.target.value,
                      })
                    }
                    placeholder="Bearer token Melhor Envio"
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>

                <div className="grid gap-3 border-t border-border pt-3 sm:grid-cols-3">
                  <input
                    placeholder="SMTP Host (ex: smtp.gmail.com)"
                    value={settings.smtp_host}
                    onChange={(e) =>
                      setSettings({ ...settings, smtp_host: e.target.value })
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-xs sm:col-span-2"
                  />
                  <input
                    placeholder="Porta (587)"
                    value={settings.smtp_port}
                    onChange={(e) =>
                      setSettings({ ...settings, smtp_port: e.target.value })
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-xs"
                  />
                  <input
                    placeholder="SMTP Usuário"
                    value={settings.smtp_user}
                    onChange={(e) =>
                      setSettings({ ...settings, smtp_user: e.target.value })
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-xs"
                  />
                  <input
                    type="password"
                    placeholder="SMTP Senha"
                    value={settings.smtp_pass}
                    onChange={(e) =>
                      setSettings({ ...settings, smtp_pass: e.target.value })
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-xs"
                  />
                  <input
                    placeholder="Remetente (From)"
                    value={settings.smtp_from}
                    onChange={(e) =>
                      setSettings({ ...settings, smtp_from: e.target.value })
                    }
                    className="rounded-lg border border-border bg-background px-3 py-2 text-xs"
                  />
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="submit"
                    className="rounded-full bg-gradient-ignition px-6 py-2.5 text-xs font-bold uppercase text-primary-foreground"
                  >
                    Salvar Configurações
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await adminTestSmtpFn();
                      if (res.ok) toast.success(res.message);
                      else toast.info(res.message);
                    }}
                    className="rounded-full border border-border px-4 py-2.5 text-xs font-semibold hover:border-primary"
                  >
                    Testar Conexão SMTP
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* TAB: LEADS & CONTATOS */}
          {tab === "leads" && (
            <div className="grid gap-6 lg:grid-cols-2">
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
                                status:
                                  m.status === "novo" ? "respondido" : "novo",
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
                          {m.status === "novo"
                            ? "Marcar respondido"
                            : "Respondido"}
                        </button>
                      </div>
                      <p className="mt-2 text-xs font-semibold text-primary">
                        {m.subject}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {m.message}
                      </p>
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
        </div>
      </div>

      {/* Modal Preview HTML E-mail */}
      {previewEmail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setPreviewEmail(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-3">
              <div>
                <p className="text-xs font-bold text-primary">
                  Para: {previewEmail.toEmail} ({previewEmail.status})
                </p>
                <p className="text-sm font-semibold">{previewEmail.subject}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewEmail(null)}
                className="h-8 w-8 rounded-full border border-border text-sm"
              >
                ✕
              </button>
            </div>
            <iframe
              title="HTML Preview"
              sandbox=""
              srcDoc={previewEmail.htmlBody}
              className="h-[70vh] w-full bg-white"
            />
          </div>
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
  onUpdate: (
    o: Order,
    status: OrderStatus,
    tracking?: string | null,
  ) => Promise<void>;
}) {
  const [status, setStatus] = useState<OrderStatus>(order.status);
  const [tracking, setTracking] = useState(order.trackingCode || "");

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-base font-bold text-primary">
              {order.code}
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                ORDER_STATUS_META[order.status]?.colorClass || ""
              }`}
            >
              {ORDER_STATUS_META[order.status]?.label || order.status}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                order.paymentStatus === "aprovado"
                  ? "bg-emerald-500/15 text-emerald-400"
                  : "bg-amber-500/15 text-amber-300"
              }`}
            >
              {order.paymentStatus === "aprovado" ? "Pago" : "Aguardando"}
            </span>
          </div>
          <p className="mt-1 text-sm font-semibold">
            {order.customerName} · {order.customerPhone} · {order.customerEmail}
          </p>
          <p className="text-xs text-muted-foreground">
            {DELIVERY_TYPE_LABELS[order.deliveryType]} · {order.city} – {order.state}
            {order.estimatedDeliveryDate
              ? ` · Chegada prevista: ${new Date(
                  `${order.estimatedDeliveryDate}T12:00:00`,
                ).toLocaleDateString("pt-BR")}`
              : ""}
          </p>
          <p className="mt-1.5 text-xs text-foreground">
            Itens:{" "}
            {order.items
              .map((i) => `${i.qty}x ${i.name} (${i.color})`)
              .join(", ")}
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
          {order.status !== "enviado" && order.status !== "entregue" && (
            <button
              type="button"
              onClick={() => onUpdate(order, "enviado", tracking || null)}
              className="h-9 rounded-full border border-emerald-500/50 bg-emerald-500/15 px-3.5 text-[11px] font-bold uppercase text-emerald-300"
            >
              Postar Correios
            </button>
          )}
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
    <div className="space-y-3 rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-base font-bold text-primary">
              {repair.code}
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                REPAIR_STATUS_META[repair.status]?.colorClass || ""
              }`}
            >
              {REPAIR_STATUS_META[repair.status]?.label || repair.status}
            </span>
          </div>
          <p className="mt-1 text-sm font-semibold">
            {repair.brand} {repair.modelRef} — {repair.customerName} (
            {repair.customerPhone})
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {repair.description}
          </p>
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
            Estimativa: {formatBRL(repair.estimatedMin)} –{" "}
            {formatBRL(repair.estimatedMax)}
          </p>
          <p>
            Modalidade:{" "}
            {repair.deliveryMode === "balcao_rp" ? "Balcão RP" : "Correios"}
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
