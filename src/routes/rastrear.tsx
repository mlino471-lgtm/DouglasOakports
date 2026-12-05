import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import { trackCodeFn } from "@/lib/api/orders.functions";
import { formatBRL, whatsappUrl } from "@/lib/products";
import {
  DELIVERY_TYPE_LABELS,
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  REPAIR_SERVICES_CATALOG,
  REPAIR_STATUS_META,
  SITE_URL,
} from "@/lib/site";
import type { TrackingResult } from "@/lib/types";

const searchSchema = z.object({
  codigo: z.string().optional(),
});

export const Route = createFileRoute("/rastrear")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => {
    if (!deps.codigo?.trim()) return { initialCode: "", result: null };
    const result = await trackCodeFn({ data: { code: deps.codigo } });
    return { initialCode: deps.codigo, result };
  },
  head: () => ({
    meta: [
      { title: "Rastrear Pedido Correios ou OS | Douglas Oakports" },
      {
        name: "description",
        content:
          "Acompanhe em tempo real o andamento da sua compra nos Correios ou da manutenção do seu óculos na oficina em Ribeirão Preto.",
      },
      { property: "og:url", content: `${SITE_URL}/rastrear` },
    ],
  }),
  component: RastrearPage,
});

const ORDER_STEPS = [
  "Aguardando",
  "Confirmado",
  "Separando",
  "Enviado",
  "Entregue",
];

const REPAIR_STEPS = [
  "Recebido",
  "Em análise",
  "Orçamento",
  "Aprovado",
  "Bancada",
  "Pronto",
  "Entregue",
];

function RastrearPage() {
  const { initialCode, result } = Route.useLoaderData() as {
    initialCode: string;
    result: TrackingResult | null;
  };
  const navigate = useNavigate({ from: "/rastrear" });
  const [codeInput, setCodeInput] = useState(initialCode);

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    const clean = codeInput.trim().toUpperCase();
    if (!clean) return;
    navigate({ search: { codigo: clean } });
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-12 md:px-8 md:py-16">
      <div className="text-center">
        <p className="text-xs uppercase tracking-widest text-primary">
          Rastreamento Correios &amp; Oficina em tempo real
        </p>
        <h1 className="mt-1 font-display text-4xl font-bold md:text-5xl">
          Rastrear Pedido ou OS
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Informe o protocolo do pedido (<code className="text-foreground">PED-2026-...</code>), código dos Correios (
          <code className="text-foreground">BR...SP</code>) ou da oficina (<code className="text-foreground">OS-2026-...</code>).
        </p>
      </div>

      <form
        onSubmit={handleSearch}
        className="mx-auto mt-8 flex max-w-xl flex-col gap-3 sm:flex-row"
      >
        <input
          value={codeInput}
          onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
          placeholder="Ex: PED-2026-1002, BR948271645SP ou OS-2026-0101"
          className="h-12 flex-1 rounded-full border border-border bg-card px-5 font-mono text-sm uppercase text-foreground focus:border-primary focus:outline-none"
        />
        <button
          type="submit"
          className="h-12 rounded-full bg-gradient-ignition px-7 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-glow"
        >
          Consultar
        </button>
      </form>

      <div className="mt-3 flex flex-wrap justify-center gap-2 text-xs">
        <span className="text-muted-foreground">Testar protocolos:</span>
        {["PED-2026-1002", "PED-2026-1003", "BR948271645SP", "OS-2026-0101"].map(
          (ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => {
                setCodeInput(ex);
                navigate({ search: { codigo: ex } });
              }}
              className="rounded-full border border-border bg-card px-3 py-1 font-mono text-[11px] hover:border-primary hover:text-primary"
            >
              {ex}
            </button>
          ),
        )}
      </div>

      {initialCode && !result && (
        <div className="mt-10 rounded-2xl border border-border bg-card p-8 text-center">
          <p className="font-display text-xl font-bold">Protocolo não encontrado</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Confira se digitou corretamente (ex: PED-2026-1002 ou OS-2026-0101) ou fale com nossa equipe.
          </p>
        </div>
      )}

      {result && result.kind === "order" && (
        <div className="mt-10 space-y-6 rounded-3xl border border-border metal-plate p-6 md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
            <div>
              <p className="text-xs uppercase tracking-widest text-muted-foreground">
                Pedido da Loja
              </p>
              <h2 className="font-display text-3xl font-bold">{result.code}</h2>
              <p className="text-xs text-muted-foreground">
                Cliente: {result.customerFirstName} · {result.city} – {result.state}
              </p>
            </div>
            <span
              className={`rounded-full border px-4 py-1.5 text-xs font-bold uppercase tracking-wider ${
                ORDER_STATUS_META[result.status]?.colorClass || ""
              }`}
            >
              {ORDER_STATUS_META[result.status]?.label || result.status}
            </span>
          </div>

          {result.estimatedDeliveryDate && (
            <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4">
              <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-400">
                Previsão Exata de Chegada
              </p>
              <p className="mt-0.5 font-display text-xl font-bold text-foreground">
                {new Date(`${result.estimatedDeliveryDate}T12:00:00`).toLocaleDateString(
                  "pt-BR",
                  {
                    weekday: "long",
                    day: "2-digit",
                    month: "long",
                    year: "numeric",
                  },
                )}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {result.shippingProvider || DELIVERY_TYPE_LABELS[result.deliveryType]} ·{" "}
                {(result.packageWeightGrams / 1000).toFixed(2)} kg
                {result.packageDimensions ? ` (${result.packageDimensions})` : ""}
              </p>
            </div>
          )}

          {ORDER_STATUS_META[result.status]?.stepIndex >= 0 && (
            <div className="grid grid-cols-5 gap-2">
              {ORDER_STEPS.map((label, idx) => {
                const active =
                  idx <= (ORDER_STATUS_META[result.status]?.stepIndex ?? 0);
                return (
                  <div key={label} className="text-center">
                    <div
                      className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                        active
                          ? "bg-primary text-primary-foreground shadow-glow"
                          : "border border-border bg-background text-muted-foreground"
                      }`}
                    >
                      {active ? "✓" : idx + 1}
                    </div>
                    <p className="mt-1.5 text-[11px] font-semibold text-muted-foreground">
                      {label}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          <div className="grid gap-4 rounded-2xl border border-border bg-background/70 p-4 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs text-muted-foreground">Entrega</p>
              <p className="font-semibold">
                {DELIVERY_TYPE_LABELS[result.deliveryType]}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Pagamento &amp; Total</p>
              <p className="font-semibold">
                {PAYMENT_METHOD_LABELS[result.paymentMethod]} ·{" "}
                <span className="text-primary">{formatBRL(result.total)}</span>
              </p>
            </div>
            {result.trackingCode && (
              <div className="sm:col-span-2">
                <p className="text-xs text-muted-foreground">
                  Código de rastreio Correios / entrega
                </p>
                <p className="font-mono text-base font-bold text-emerald-400">
                  {result.trackingCode}
                </p>
              </div>
            )}
          </div>

          {result.trackingEvents.length > 0 && (
            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Movimentação Correios / Expedição
              </p>
              <ol className="space-y-3 border-l-2 border-primary/40 pl-4">
                {[...result.trackingEvents].reverse().map((ev, idx) => (
                  <li key={idx} className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-primary" />
                    <p className="text-xs font-mono text-muted-foreground">
                      {ev.date} · {ev.location}
                    </p>
                    <p className="text-sm font-bold text-foreground">{ev.status}</p>
                    <p className="text-xs text-muted-foreground">{ev.detail}</p>
                  </li>
                ))}
              </ol>
            </div>
          )}

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Itens do pedido
            </p>
            {result.items.map((item, idx) => (
              <div
                key={idx}
                className="flex justify-between rounded-xl border border-border bg-background/60 px-4 py-2.5 text-sm"
              >
                <span>
                  {item.qty}x {item.name}{" "}
                  <span className="text-xs text-muted-foreground">
                    ({item.color})
                  </span>
                </span>
                <span className="font-semibold">
                  {formatBRL(item.unitPrice * item.qty)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {result && result.kind === "repair" && (
        <div className="mt-10 rounded-3xl border border-border metal-plate p-6 md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
            <div>
              <p className="text-xs uppercase tracking-widest text-muted-foreground">
                Ordem de Serviço (Oficina Ribeirão Preto)
              </p>
              <h2 className="font-display text-3xl font-bold">{result.code}</h2>
              <p className="text-xs text-muted-foreground">
                {result.customerFirstName} · {result.brand} {result.modelRef}
              </p>
            </div>
            <span
              className={`rounded-full border px-4 py-1.5 text-xs font-bold uppercase tracking-wider ${
                REPAIR_STATUS_META[result.status]?.colorClass || ""
              }`}
            >
              {REPAIR_STATUS_META[result.status]?.label || result.status}
            </span>
          </div>

          {REPAIR_STATUS_META[result.status]?.stepIndex >= 0 && (
            <div className="mt-6 grid grid-cols-4 gap-2 sm:grid-cols-7">
              {REPAIR_STEPS.map((label, idx) => {
                const active =
                  idx <= (REPAIR_STATUS_META[result.status]?.stepIndex ?? 0);
                return (
                  <div key={label} className="text-center">
                    <div
                      className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                        active
                          ? "bg-primary text-primary-foreground shadow-glow"
                          : "border border-border bg-background text-muted-foreground"
                      }`}
                    >
                      {active ? "✓" : idx + 1}
                    </div>
                    <p className="mt-1.5 text-[10px] font-semibold text-muted-foreground">
                      {label}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-6 grid gap-4 rounded-2xl border border-border bg-background/70 p-4 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs text-muted-foreground">Serviços solicitados</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {result.services.map((sId) => {
                  const spec = REPAIR_SERVICES_CATALOG.find((x) => x.id === sId);
                  return (
                    <span
                      key={sId}
                      className="rounded-full border border-border bg-card px-2.5 py-0.5 text-xs"
                    >
                      {spec?.title || sId}
                    </span>
                  );
                })}
              </div>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Orçamento</p>
              <p className="font-display text-xl font-bold text-primary">
                {result.quotedPrice != null
                  ? formatBRL(result.quotedPrice)
                  : `Estimativa ${formatBRL(result.estimatedMin)} – ${formatBRL(
                      result.estimatedMax,
                    )}`}
              </p>
            </div>
            {result.technicianNotes && (
              <div className="sm:col-span-2 border-t border-border pt-3">
                <p className="text-xs text-muted-foreground">
                  Observações da bancada
                </p>
                <p className="mt-1 text-sm text-foreground">
                  {result.technicianNotes}
                </p>
              </div>
            )}
          </div>

          <div className="mt-6 text-right">
            <a
              href={whatsappUrl(
                `Olá! Gostaria de informações sobre a OS ${result.code}.`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex rounded-full border border-emerald-500/40 bg-emerald-500/15 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-emerald-300"
            >
              Falar sobre esta OS no WhatsApp
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
