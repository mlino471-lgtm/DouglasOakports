import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  changePasswordFn,
  getCurrentUserFn,
  loginFn,
  logoutFn,
  registerFn,
  updateProfileFn,
} from "@/lib/api/auth.functions";
import {
  calculateShippingFn,
  confirmOrderPaymentFn,
  listMyOrdersFn,
  trackCodeFn,
  verifyInfinitePayOrderFn,
} from "@/lib/api/orders.functions";
import { useCart } from "@/lib/cart";
import { formatBRL } from "@/lib/products";
import {
  DELIVERY_TYPE_LABELS,
  ORDER_STATUS_META,
  REPAIR_STATUS_META,
} from "@/lib/site";
import type {
  EmailLog,
  Order,
  RepairOrder,
  SessionUser,
  TrackingResult,
} from "@/lib/types";

export const Route = createFileRoute("/conta")({
  loader: async () => {
    const user = await getCurrentUserFn();
    if (!user) return { user: null, orders: [], repairs: [], emails: [] };
    try {
      const history = await listMyOrdersFn();
      return { user, ...history };
    } catch {
      return { user, orders: [], repairs: [], emails: [] };
    }
  },
  head: () => ({
    meta: [
      { title: "Portal do Cliente | Douglas Oakports" },
      {
        name: "description",
        content:
          "Cadastre-se, rastreie pedidos nos Correios, acompanhe OS e visualize seus e-mails.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ContaPage,
});

const ORDER_STEPS = ["Aguardando", "Confirmado", "Separando", "Enviado", "Entregue"];

function ContaPage() {
  const loaderData = Route.useLoaderData() as {
    user: SessionUser | null;
    orders: Order[];
    repairs: RepairOrder[];
    emails: EmailLog[];
  };
  const router = useRouter();
  const { items: cartItems, subtotal: cartSubtotal } = useCart();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [authForm, setAuthForm] = useState({
    name: "",
    email: "",
    phone: "",
    cpf: "",
    defaultCep: "",
    defaultAddress: "",
    marketingOptIn: true,
    password: "",
  });
  const [loading, setLoading] = useState(false);

  const [profileForm, setProfileForm] = useState({
    name: loaderData.user?.name ?? "",
    phone: loaderData.user?.phone ?? "",
    cpf: loaderData.user?.cpf ?? "",
    defaultCep: loaderData.user?.defaultCep ?? "",
    defaultAddress: loaderData.user?.defaultAddress ?? "",
    marketingOptIn: loaderData.user?.marketingOptIn ?? true,
  });

  const [tab, setTab] = useState<"pedidos" | "os" | "emails" | "carrinho" | "dados">(
    "pedidos",
  );
  const [quickCode, setQuickCode] = useState("");
  const [quickTracking, setQuickTracking] = useState<TrackingResult | null>(null);
  const [quickSearched, setQuickSearched] = useState(false);
  const [selectedEmail, setSelectedEmail] = useState<EmailLog | null>(null);
  const [pwdForm, setPwdForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [pwdLoading, setPwdLoading] = useState(false);

  useEffect(() => {
    if (loaderData.user) {
      setProfileForm({
        name: loaderData.user.name,
        phone: loaderData.user.phone ?? "",
        cpf: loaderData.user.cpf ?? "",
        defaultCep: loaderData.user.defaultCep ?? "",
        defaultAddress: loaderData.user.defaultAddress ?? "",
        marketingOptIn: loaderData.user.marketingOptIn,
      });
    }
  }, [loaderData.user]);

  async function lookupCepAddress(rawCep: string, target: "register" | "profile") {
    const clean = rawCep.replace(/\D/g, "");
    if (clean.length !== 8) return;
    try {
      const res = await calculateShippingFn({ data: { cep: clean } });
      const formatted = [res.street, res.neighborhood, `${res.city} - ${res.state}`]
        .filter(Boolean)
        .join(", ");
      if (formatted) {
        if (target === "register") {
          setAuthForm((f) => ({ ...f, defaultAddress: formatted }));
        } else {
          setProfileForm((f) => ({ ...f, defaultAddress: formatted }));
        }
        toast.success(`Endereço localizado: ${res.city} – ${res.state}`);
      }
    } catch {
      // ignore invalid CEP lookup
    }
  }

  async function handleAuth(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === "login") {
        await loginFn({
          data: { email: authForm.email, password: authForm.password },
        });
        toast.success("Bem-vindo de volta!");
      } else {
        await registerFn({ data: authForm });
        toast.success("Conta criada! E-mail de boas-vindas enviado.");
      }
      await router.invalidate();
      window.location.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao autenticar.");
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    await logoutFn();
    toast.info("Você saiu da sua conta.");
    window.location.reload();
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await updateProfileFn({ data: profileForm });
      toast.success("Dados atualizados!");
      await router.invalidate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar perfil.");
    } finally {
      setLoading(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    if (pwdForm.newPassword.length < 6) {
      toast.error("A nova senha deve ter pelo menos 6 caracteres.");
      return;
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      toast.error("A confirmação da nova senha não confere.");
      return;
    }
    setPwdLoading(true);
    try {
      await changePasswordFn({
        data: {
          currentPassword: pwdForm.currentPassword,
          newPassword: pwdForm.newPassword,
        },
      });
      setPwdForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      toast.success("Senha alterada com sucesso e sessões anteriores encerradas.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao alterar senha.");
    } finally {
      setPwdLoading(false);
    }
  }

  async function handleQuickTrack(e: FormEvent) {
    e.preventDefault();
    if (!quickCode.trim()) return;
    const res = await trackCodeFn({ data: { code: quickCode.trim() } });
    setQuickTracking(res);
    setQuickSearched(true);
  }

  if (!loaderData.user) {
    return (
      <div className="mx-auto w-full max-w-xl px-4 py-12 md:py-16">
        <div className="rounded-3xl border border-border metal-plate p-7 md:p-9">
          <p className="text-xs uppercase tracking-widest text-primary">Portal do Cliente</p>
          <h1 className="mt-1 font-display text-3xl font-bold">
            {mode === "login" ? "Entrar na sua conta" : "Cadastrar-se na Douglas Oakports"}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Acompanhe pedidos dos Correios, ordens da oficina e receba promoções exclusivas.
          </p>

          <div className="mt-5 grid grid-cols-2 rounded-full border border-border bg-background p-1">
            <button
              type="button"
              onClick={() => setMode("login")}
              className={`rounded-full py-2 text-xs font-bold uppercase tracking-wider ${
                mode === "login"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground"
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => setMode("register")}
              className={`rounded-full py-2 text-xs font-bold uppercase tracking-wider ${
                mode === "register"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground"
              }`}
            >
              Cadastrar
            </button>
          </div>

          <form onSubmit={handleAuth} className="mt-6 space-y-3.5">
            {mode === "register" && (
              <>
                <input
                  required
                  placeholder="Nome completo *"
                  value={authForm.name}
                  onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    placeholder="WhatsApp (16) 99999-9999"
                    value={authForm.phone}
                    onChange={(e) => setAuthForm({ ...authForm, phone: e.target.value })}
                    className="w-full rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                  />
                  <input
                    placeholder="CPF (opcional)"
                    value={authForm.cpf}
                    onChange={(e) => setAuthForm({ ...authForm, cpf: e.target.value })}
                    className="w-full rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    placeholder="CEP (ex: 14010-170)"
                    value={authForm.defaultCep}
                    onChange={(e) =>
                      setAuthForm({ ...authForm, defaultCep: e.target.value })
                    }
                    className="w-44 rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => lookupCepAddress(authForm.defaultCep, "register")}
                    className="rounded-lg border border-border px-4 text-xs font-bold uppercase hover:border-primary"
                  >
                    Buscar CEP
                  </button>
                </div>
                <input
                  placeholder="Endereço completo (Rua, número, bairro, cidade)"
                  value={authForm.defaultAddress}
                  onChange={(e) =>
                    setAuthForm({ ...authForm, defaultAddress: e.target.value })
                  }
                  className="w-full rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                />
              </>
            )}
            <input
              required
              type="email"
              placeholder="E-mail *"
              value={authForm.email}
              onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
              className="w-full rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
            />
            <input
              required
              type="password"
              placeholder="Senha (mínimo 6 caracteres) *"
              value={authForm.password}
              onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
              className="w-full rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
            />
            {mode === "register" && (
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={authForm.marketingOptIn}
                  onChange={(e) =>
                    setAuthForm({ ...authForm, marketingOptIn: e.target.checked })
                  }
                />
                Quero receber promoções, lançamentos e cupons VIP por e-mail
              </label>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-gradient-ignition py-3.5 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-glow"
            >
              {loading ? "Aguarde..." : mode === "login" ? "Entrar" : "Criar conta e ganhar 10% OFF"}
            </button>
          </form>

          <div className="mt-5 rounded-xl border border-border bg-background/70 p-3.5 text-xs text-muted-foreground">
            <p className="font-semibold text-foreground">Conta cliente demonstração:</p>
            <p className="mt-0.5 font-mono">cliente@exemplo.com / Cliente@123</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 md:px-8 md:py-14">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="text-xs uppercase tracking-widest text-primary">Portal do Cliente</p>
          <h1 className="mt-1 font-display text-3xl font-bold md:text-4xl">
            Olá, {loaderData.user.name}
          </h1>
          <p className="text-xs text-muted-foreground">
            {loaderData.user.email}
            {loaderData.user.defaultCep ? ` · CEP ${loaderData.user.defaultCep}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {loaderData.user.role === "admin" && (
            <Link
              to="/admin"
              className="rounded-full bg-primary px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-primary-foreground"
            >
              Abrir Painel Admin
            </Link>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-full border border-border px-5 py-2.5 text-xs font-semibold text-muted-foreground hover:text-destructive"
          >
            Sair
          </button>
        </div>
      </div>

      {/* Buscador rápido de rastreio dentro da conta */}
      <form
        onSubmit={handleQuickTrack}
        className="mt-6 flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-4"
      >
        <span className="text-xs font-bold uppercase tracking-wider text-primary">
          Rastrear código:
        </span>
        <input
          value={quickCode}
          onChange={(e) => setQuickCode(e.target.value.toUpperCase())}
          placeholder="Digite PED-..., OS-... ou BR...SP"
          className="h-10 min-w-[220px] flex-1 rounded-full border border-border bg-background px-4 font-mono text-xs uppercase focus:border-primary focus:outline-none"
        />
        <button
          type="submit"
          className="h-10 rounded-full bg-primary px-5 text-xs font-bold uppercase tracking-wider text-primary-foreground"
        >
          Consultar Rastreio
        </button>
      </form>

      {quickSearched && (
        <div className="mt-4 rounded-2xl border border-primary/40 bg-card p-5">
          {!quickTracking ? (
            <p className="text-sm text-muted-foreground">
              Nenhum pedido ou OS encontrado para <strong>{quickCode}</strong>.
            </p>
          ) : quickTracking.kind === "order" ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-base font-bold text-primary">
                  {quickTracking.code}{" "}
                  {quickTracking.trackingCode ? `· ${quickTracking.trackingCode}` : ""}
                </p>
                <span className="text-xs font-bold uppercase text-emerald-400">
                  {ORDER_STATUS_META[quickTracking.status]?.label}
                </span>
              </div>
              {quickTracking.estimatedDeliveryDate && (
                <p className="text-xs text-muted-foreground">
                  Previsão exata:{" "}
                  <strong className="text-foreground">
                    {new Date(
                      `${quickTracking.estimatedDeliveryDate}T12:00:00`,
                    ).toLocaleDateString("pt-BR")}
                  </strong>
                </p>
              )}
              <Link
                to="/rastrear"
                search={{ codigo: quickTracking.code } as never}
                className="inline-block text-xs font-bold text-primary hover:underline"
              >
                Abrir página completa de rastreio →
              </Link>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <p className="font-mono text-sm font-bold text-primary">
                {quickTracking.code} · {quickTracking.brand} {quickTracking.modelRef}
              </p>
              <span className="text-xs font-bold">
                {REPAIR_STATUS_META[quickTracking.status]?.label}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {[
          { id: "pedidos" as const, label: `Meus Pedidos (${loaderData.orders.length})` },
          { id: "os" as const, label: `Manutenções OS (${loaderData.repairs.length})` },
          { id: "emails" as const, label: `Meus E-mails (${loaderData.emails.length})` },
          { id: "carrinho" as const, label: `Meu Carrinho (${cartItems.length})` },
          { id: "dados" as const, label: "Dados e Endereço" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-full border px-4 py-2 text-xs font-bold uppercase tracking-wider ${
              tab === t.id
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:border-primary"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "pedidos" && (
        <div className="mt-6 space-y-5">
          {loaderData.orders.length === 0 ? (
            <div className="rounded-2xl border border-border bg-card p-8 text-center">
              <p className="text-muted-foreground">
                Você ainda não realizou pedidos por esta conta.
              </p>
              <Link to="/loja" className="mt-3 inline-block text-sm font-semibold text-primary">
                Explorar catálogo →
              </Link>
            </div>
          ) : (
            loaderData.orders.map((o) => {
              const stepIdx = ORDER_STATUS_META[o.status]?.stepIndex ?? 0;
              return (
                <div
                  key={o.id}
                  className="rounded-2xl border border-border metal-plate p-5 md:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-lg font-bold text-primary">
                          {o.code}
                        </span>
                        <span
                          className={`rounded-full border px-3 py-0.5 text-[11px] font-bold ${
                            ORDER_STATUS_META[o.status]?.colorClass || ""
                          }`}
                        >
                          {ORDER_STATUS_META[o.status]?.label || o.status}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            o.paymentStatus === "aprovado"
                              ? "bg-emerald-500/15 text-emerald-400"
                              : "bg-amber-500/15 text-amber-300"
                          }`}
                        >
                          {o.paymentStatus === "aprovado"
                            ? "Pagamento aprovado"
                            : "Aguardando pagamento"}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {DELIVERY_TYPE_LABELS[o.deliveryType]}
                        {o.trackingCode ? ` · Rastreio: ${o.trackingCode}` : ""}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-display text-2xl font-bold text-primary">
                        {formatBRL(o.total)}
                      </p>
                      {o.estimatedDeliveryDate && (
                        <p className="text-xs font-semibold text-emerald-400">
                          Chega até{" "}
                          {new Date(
                            `${o.estimatedDeliveryDate}T12:00:00`,
                          ).toLocaleDateString("pt-BR")}
                        </p>
                      )}
                    </div>
                  </div>

                  {stepIdx >= 0 && (
                    <div className="grid grid-cols-5 gap-1.5 pt-1">
                      {ORDER_STEPS.map((label, idx) => (
                        <div key={label} className="text-center">
                          <div
                            className={`h-1.5 rounded-full ${
                              idx <= stepIdx ? "bg-primary" : "bg-border"
                            }`}
                          />
                          <p className="mt-1 text-[10px] font-semibold text-muted-foreground">
                            {label}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {o.trackingEvents.length > 0 && (
                    <div className="rounded-xl border border-border bg-background/70 p-3.5 text-xs">
                      <p className="font-semibold uppercase tracking-wider text-muted-foreground">
                        Última atualização de entrega:
                      </p>
                      {(() => {
                        const last = o.trackingEvents[o.trackingEvents.length - 1];
                        return (
                          <p className="mt-1 text-foreground">
                            <strong>{last.status}</strong> ({last.date} · {last.location}) —{" "}
                            {last.detail}
                          </p>
                        );
                      })()}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 text-xs">
                    <span className="text-muted-foreground">
                      {o.items.map((i) => `${i.qty}x ${i.name}`).join(" · ")}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {o.paymentStatus !== "aprovado" && o.checkoutUrl && (
                        <a
                          href={o.checkoutUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-full bg-gradient-ignition px-4 py-1.5 font-bold uppercase text-primary-foreground"
                        >
                          💳 Pagar na InfinitePay
                        </a>
                      )}
                      {o.paymentStatus !== "aprovado" &&
                        o.paymentMethod.startsWith("infinitepay") && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const res = await verifyInfinitePayOrderFn({
                                  data: { code: o.code },
                                });
                                if (res.paid) {
                                  toast.success(res.message);
                                  await router.invalidate();
                                } else {
                                  toast.info(res.message);
                                }
                              } catch (err) {
                                toast.error(
                                  err instanceof Error
                                    ? err.message
                                    : "Erro ao verificar pagamento.",
                                );
                              }
                            }}
                            className="rounded-full border border-emerald-500/50 px-3.5 py-1.5 font-bold uppercase text-emerald-400 hover:bg-emerald-600 hover:text-white"
                          >
                            🔄 Verificar pagamento
                          </button>
                        )}
                      {o.infinitepayReceiptUrl && (
                        <a
                          href={o.infinitepayReceiptUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-full border border-emerald-500/40 px-3.5 py-1.5 font-semibold text-emerald-400 hover:bg-emerald-500/10"
                        >
                          🧾 Comprovante
                        </a>
                      )}
                      {o.paymentStatus !== "aprovado" && o.paymentMethod === "pix" && (
                        <button
                          type="button"
                          onClick={async () => {
                            await confirmOrderPaymentFn({ data: { code: o.code } });
                            toast.success(`PIX do pedido ${o.code} confirmado!`);
                            await router.invalidate();
                          }}
                          className="rounded-full bg-emerald-600 px-3.5 py-1.5 font-bold uppercase text-white"
                        >
                          Confirmar PIX pago
                        </button>
                      )}
                      <Link
                        to="/rastrear"
                        search={{ codigo: o.code } as never}
                        className="rounded-full border border-border px-4 py-1.5 font-semibold hover:border-primary hover:text-primary"
                      >
                        Rastreio completo
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === "os" && (
        <div className="mt-6 space-y-4">
          {loaderData.repairs.length === 0 ? (
            <div className="rounded-2xl border border-border bg-card p-8 text-center">
              <p className="text-muted-foreground">
                Nenhuma Ordem de Serviço vinculada ao seu e-mail.
              </p>
              <Link
                to="/manutencao"
                className="mt-3 inline-block text-sm font-semibold text-primary"
              >
                Solicitar manutenção →
              </Link>
            </div>
          ) : (
            loaderData.repairs.map((r) => (
              <div key={r.id} className="rounded-2xl border border-border bg-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-mono text-sm font-bold text-primary">{r.code}</p>
                    <p className="text-sm font-semibold">
                      {r.brand} {r.modelRef}
                    </p>
                    {r.technicianNotes && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {r.technicianNotes}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full border px-3 py-1 text-[11px] font-bold ${
                        REPAIR_STATUS_META[r.status]?.colorClass || ""
                      }`}
                    >
                      {REPAIR_STATUS_META[r.status]?.label || r.status}
                    </span>
                    <Link
                      to="/rastrear"
                      search={{ codigo: r.code } as never}
                      className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:border-primary hover:text-primary"
                    >
                      Acompanhar
                    </Link>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "emails" && (
        <div className="mt-6 space-y-3">
          {loaderData.emails.length === 0 ? (
            <div className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
              Nenhum e-mail registrado ainda para {loaderData.user.email}.
            </div>
          ) : (
            loaderData.emails.map((em) => (
              <div
                key={em.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4"
              >
                <div>
                  <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-primary">
                    {em.type}
                  </span>
                  <p className="mt-1 text-sm font-semibold">{em.subject}</p>
                  <p className="text-xs text-muted-foreground">
                    {em.createdAt} · {em.providerInfo}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedEmail(em)}
                  className="rounded-full border border-primary px-4 py-1.5 text-xs font-bold uppercase text-primary hover:bg-primary hover:text-primary-foreground"
                >
                  Abrir e-mail
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "carrinho" && (
        <div className="mt-6 rounded-2xl border border-border bg-card p-6">
          {cartItems.length === 0 ? (
            <div className="text-center py-6">
              <p className="text-muted-foreground">Seu carrinho está vazio no momento.</p>
              <Link to="/loja" className="mt-3 inline-block text-sm font-semibold text-primary">
                Ir para a loja →
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {cartItems.map((i) => (
                <div
                  key={`${i.productId}-${i.color}`}
                  className="flex items-center justify-between rounded-xl border border-border bg-background p-3"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={i.imageUrl}
                      alt={i.name}
                      className="h-14 w-16 rounded-lg object-cover"
                    />
                    <div>
                      <p className="font-semibold text-sm">{i.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {i.qty}x · {i.color}
                      </p>
                    </div>
                  </div>
                  <p className="font-display font-bold text-primary">
                    {formatBRL(i.price * i.qty)}
                  </p>
                </div>
              ))}
              <div className="flex items-center justify-between border-t border-border pt-4">
                <span className="font-display text-xl font-bold">
                  Subtotal: {formatBRL(cartSubtotal)}
                </span>
                <Link
                  to="/carrinho"
                  className="rounded-full bg-gradient-ignition px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-primary-foreground"
                >
                  Ir para o Checkout
                </Link>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "dados" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleSaveProfile}
            className="rounded-2xl border border-border bg-card p-6"
          >
            <h2 className="font-display text-xl font-bold">
              Atualizar dados, CPF e endereço
            </h2>
            <div className="mt-4 grid gap-4">
              <input
                required
                placeholder="Nome completo"
                value={profileForm.name}
                onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                className="rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  placeholder="WhatsApp"
                  value={profileForm.phone}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, phone: e.target.value })
                  }
                  className="rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                />
                <input
                  placeholder="CPF"
                  value={profileForm.cpf}
                  onChange={(e) => setProfileForm({ ...profileForm, cpf: e.target.value })}
                  className="rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                />
              </div>
              <div className="flex gap-2">
                <input
                  placeholder="CEP padrão"
                  value={profileForm.defaultCep}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, defaultCep: e.target.value })
                  }
                  className="w-44 rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => lookupCepAddress(profileForm.defaultCep, "profile")}
                  className="rounded-lg border border-border px-4 text-xs font-bold uppercase hover:border-primary"
                >
                  Preencher por CEP
                </button>
              </div>
              <input
                placeholder="Endereço padrão"
                value={profileForm.defaultAddress}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, defaultAddress: e.target.value })
                }
                className="rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
              />
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={profileForm.marketingOptIn}
                  onChange={(e) =>
                    setProfileForm({
                      ...profileForm,
                      marketingOptIn: e.target.checked,
                    })
                  }
                />
                Receber e-mails automáticos de promoções e novidades
              </label>
              <button
                type="submit"
                disabled={loading}
                className="w-fit rounded-full bg-gradient-ignition px-6 py-3 text-xs font-bold uppercase tracking-wider text-primary-foreground"
              >
                {loading ? "Salvando..." : "Salvar alterações"}
              </button>
            </div>
          </form>

          <form
            onSubmit={handleChangePassword}
            className="h-fit rounded-2xl border border-border bg-card p-6"
          >
            <h2 className="font-display text-xl font-bold">
              Segurança & Alterar Senha
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Ao alterar a senha, sessões antigas em outros aparelhos são encerradas automaticamente.
            </p>
            <div className="mt-4 grid gap-4">
              <input
                required
                type="password"
                placeholder="Senha atual *"
                value={pwdForm.currentPassword}
                onChange={(e) =>
                  setPwdForm({ ...pwdForm, currentPassword: e.target.value })
                }
                className="rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
              />
              <input
                required
                type="password"
                minLength={6}
                placeholder="Nova senha (mín. 6 caracteres) *"
                value={pwdForm.newPassword}
                onChange={(e) =>
                  setPwdForm({ ...pwdForm, newPassword: e.target.value })
                }
                className="rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
              />
              <input
                required
                type="password"
                minLength={6}
                placeholder="Confirmar nova senha *"
                value={pwdForm.confirmPassword}
                onChange={(e) =>
                  setPwdForm({ ...pwdForm, confirmPassword: e.target.value })
                }
                className="rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
              />
              <button
                type="submit"
                disabled={pwdLoading}
                className="w-fit rounded-full border border-primary px-6 py-3 text-xs font-bold uppercase tracking-wider text-primary hover:bg-primary hover:text-primary-foreground"
              >
                {pwdLoading ? "Alterando..." : "Alterar senha"}
              </button>
            </div>
          </form>
        </div>
      )}

      {selectedEmail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setSelectedEmail(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-3">
              <div>
                <p className="text-xs font-bold text-primary">E-mail Recebido</p>
                <p className="text-sm font-semibold">{selectedEmail.subject}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEmail(null)}
                className="h-8 w-8 rounded-full border border-border text-sm"
              >
                ✕
              </button>
            </div>
            <iframe
              title="Conteúdo do E-mail"
              sandbox=""
              srcDoc={selectedEmail.htmlBody}
              className="h-[70vh] w-full bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
}
