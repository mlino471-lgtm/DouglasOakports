import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  getCurrentUserFn,
  loginFn,
  logoutFn,
  registerFn,
  updateProfileFn,
} from "@/lib/api/auth.functions";
import { listMyOrdersFn } from "@/lib/api/orders.functions";
import { formatBRL } from "@/lib/products";
import { ORDER_STATUS_META, REPAIR_STATUS_META } from "@/lib/site";
import type { Order, RepairOrder, SessionUser } from "@/lib/types";

export const Route = createFileRoute("/conta")({
  loader: async () => {
    const user = await getCurrentUserFn();
    if (!user) return { user: null, orders: [], repairs: [] };
    try {
      const history = await listMyOrdersFn();
      return { user, ...history };
    } catch {
      return { user, orders: [], repairs: [] };
    }
  },
  head: () => ({
    meta: [
      { title: "Minha Conta | Douglas Oakports" },
      { name: "description", content: "Acesse sua conta para acompanhar pedidos, manutenções e endereço." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ContaPage,
});

function ContaPage() {
  const loaderData = Route.useLoaderData() as {
    user: SessionUser | null;
    orders: Order[];
    repairs: RepairOrder[];
  };
  const router = useRouter();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [authForm, setAuthForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
  });
  const [loading, setLoading] = useState(false);

  const [profileForm, setProfileForm] = useState({
    name: loaderData.user?.name ?? "",
    phone: loaderData.user?.phone ?? "",
    defaultCep: loaderData.user?.defaultCep ?? "",
    defaultAddress: loaderData.user?.defaultAddress ?? "",
  });
  const [tab, setTab] = useState<"pedidos" | "os" | "dados">("pedidos");

  useEffect(() => {
    if (loaderData.user) {
      setProfileForm({
        name: loaderData.user.name,
        phone: loaderData.user.phone ?? "",
        defaultCep: loaderData.user.defaultCep ?? "",
        defaultAddress: loaderData.user.defaultAddress ?? "",
      });
    }
  }, [loaderData.user]);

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
        toast.success("Conta criada com sucesso!");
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

  if (!loaderData.user) {
    return (
      <div className="mx-auto w-full max-w-lg px-4 py-12 md:py-16">
        <div className="rounded-3xl border border-border metal-plate p-7 md:p-9">
          <p className="text-xs uppercase tracking-widest text-primary">Área do cliente</p>
          <h1 className="mt-1 font-display text-3xl font-bold">
            {mode === "login" ? "Entrar na sua conta" : "Criar conta"}
          </h1>

          <div className="mt-5 grid grid-cols-2 rounded-full border border-border bg-background p-1">
            <button
              type="button"
              onClick={() => setMode("login")}
              className={`rounded-full py-2 text-xs font-bold uppercase tracking-wider ${
                mode === "login" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => setMode("register")}
              className={`rounded-full py-2 text-xs font-bold uppercase tracking-wider ${
                mode === "register" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              Cadastrar
            </button>
          </div>

          <form onSubmit={handleAuth} className="mt-6 space-y-4">
            {mode === "register" && (
              <>
                <input
                  required
                  placeholder="Nome completo *"
                  value={authForm.name}
                  onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                />
                <input
                  placeholder="WhatsApp (opcional)"
                  value={authForm.phone}
                  onChange={(e) => setAuthForm({ ...authForm, phone: e.target.value })}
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
              placeholder="Senha *"
              value={authForm.password}
              onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
              className="w-full rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-gradient-ignition py-3.5 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-glow"
            >
              {loading ? "Aguarde..." : mode === "login" ? "Entrar" : "Criar conta"}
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
          <p className="text-xs uppercase tracking-widest text-primary">Minha conta</p>
          <h1 className="mt-1 font-display text-3xl font-bold md:text-4xl">
            Olá, {loaderData.user.name}
          </h1>
          <p className="text-xs text-muted-foreground">{loaderData.user.email}</p>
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

      <div className="mt-6 flex flex-wrap gap-2">
        {[
          { id: "pedidos" as const, label: `Meus Pedidos (${loaderData.orders.length})` },
          { id: "os" as const, label: `Minhas Manutenções (${loaderData.repairs.length})` },
          { id: "dados" as const, label: "Dados e Endereço" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-full border px-5 py-2 text-xs font-bold uppercase tracking-wider ${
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
        <div className="mt-6 space-y-4">
          {loaderData.orders.length === 0 ? (
            <div className="rounded-2xl border border-border bg-card p-8 text-center">
              <p className="text-muted-foreground">Você ainda não realizou pedidos por esta conta.</p>
              <Link to="/loja" className="mt-3 inline-block text-sm font-semibold text-primary">
                Explorar catálogo →
              </Link>
            </div>
          ) : (
            loaderData.orders.map((o) => (
              <div key={o.id} className="rounded-2xl border border-border bg-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-mono text-sm font-bold text-primary">{o.code}</p>
                    <p className="text-xs text-muted-foreground">
                      {o.items.map((i) => `${i.qty}x ${i.name}`).join(" · ")}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full border px-3 py-1 text-[11px] font-bold ${
                        ORDER_STATUS_META[o.status]?.colorClass || ""
                      }`}
                    >
                      {ORDER_STATUS_META[o.status]?.label || o.status}
                    </span>
                    <span className="font-display text-lg font-bold">{formatBRL(o.total)}</span>
                    <Link
                      to="/rastrear"
                      search={{ codigo: o.code } as never}
                      className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:border-primary hover:text-primary"
                    >
                      Rastrear
                    </Link>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "os" && (
        <div className="mt-6 space-y-4">
          {loaderData.repairs.length === 0 ? (
            <div className="rounded-2xl border border-border bg-card p-8 text-center">
              <p className="text-muted-foreground">Nenhuma Ordem de Serviço vinculada ao seu e-mail.</p>
              <Link to="/manutencao" className="mt-3 inline-block text-sm font-semibold text-primary">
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
                      <p className="mt-1 text-xs text-muted-foreground">{r.technicianNotes}</p>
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

      {tab === "dados" && (
        <form
          onSubmit={handleSaveProfile}
          className="mt-6 max-w-2xl rounded-2xl border border-border bg-card p-6"
        >
          <h2 className="font-display text-xl font-bold">Atualizar endereço e contato</h2>
          <div className="mt-4 grid gap-4">
            <input
              required
              placeholder="Nome completo"
              value={profileForm.name}
              onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
              className="rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
            />
            <input
              placeholder="WhatsApp"
              value={profileForm.phone}
              onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
              className="rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
            />
            <input
              placeholder="CEP padrão"
              value={profileForm.defaultCep}
              onChange={(e) => setProfileForm({ ...profileForm, defaultCep: e.target.value })}
              className="rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
            />
            <input
              placeholder="Endereço padrão"
              value={profileForm.defaultAddress}
              onChange={(e) =>
                setProfileForm({ ...profileForm, defaultAddress: e.target.value })
              }
              className="rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-fit rounded-full bg-gradient-ignition px-6 py-3 text-xs font-bold uppercase tracking-wider text-primary-foreground"
            >
              {loading ? "Salvando..." : "Salvar alterações"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
