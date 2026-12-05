import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { getCurrentUserFn } from "@/lib/api/auth.functions";
import { createRepairOrderFn } from "@/lib/api/repairs.functions";
import { formatBRL, whatsappUrl } from "@/lib/products";
import { BUSINESS, REPAIR_SERVICES_CATALOG, SITE_URL } from "@/lib/site";
import type { RepairOrder } from "@/lib/types";

const searchSchema = z.object({
  servico: z.string().optional(),
});

export const Route = createFileRoute("/manutencao")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Manutenção de Óculos Oakley e Outras Marcas | Douglas Oakports — Ribeirão Preto" },
      {
        name: "description",
        content:
          "Oficina especializada em Ribeirão Preto – SP: troca de lentes, borrachas Unobtainium, parafusos, reforma de pintura, soldas X-Metal e limpeza ultrassônica.",
      },
      { property: "og:title", content: "Manutenção de Óculos — Douglas Oakports" },
      { property: "og:url", content: `${SITE_URL}/manutencao` },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/manutencao` }],
  }),
  component: ManutencaoPage,
});

function ManutencaoPage() {
  const { servico } = Route.useSearch();
  const [selectedServices, setSelectedServices] = useState<string[]>(() =>
    servico && REPAIR_SERVICES_CATALOG.some((s) => s.id === servico)
      ? [servico]
      : ["troca_lentes"],
  );
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [brand, setBrand] = useState("Oakley");
  const [modelRef, setModelRef] = useState("");
  const [deliveryMode, setDeliveryMode] = useState<"balcao_rp" | "correios">("balcao_rp");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<RepairOrder | null>(null);

  useEffect(() => {
    getCurrentUserFn()
      .then((u) => {
        if (u) {
          setCustomerName((prev) => prev || u.name);
          setCustomerEmail((prev) => prev || u.email);
          setCustomerPhone((prev) => prev || u.phone || "");
        }
      })
      .catch(() => {});
  }, []);

  function toggleService(id: string) {
    setSelectedServices((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  const estimate = selectedServices.reduce(
    (acc, id) => {
      const s = REPAIR_SERVICES_CATALOG.find((item) => item.id === id);
      if (!s) return acc;
      return { min: acc.min + s.minPrice, max: acc.max + s.maxPrice };
    },
    { min: 0, max: 0 },
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (selectedServices.length === 0) {
      toast.error("Selecione pelo menos um serviço.");
      return;
    }
    setSubmitting(true);
    try {
      const order = await createRepairOrderFn({
        data: {
          customerName,
          customerPhone,
          customerEmail,
          brand,
          modelRef,
          services: selectedServices,
          description,
          deliveryMode,
        },
      });
      setCreatedOrder(order);
      toast.success(`Ordem de Serviço ${order.code} protocolada com sucesso!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao abrir OS.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <section className="relative overflow-hidden border-b border-border bg-gradient-carbon">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-25"
          style={{ backgroundImage: "url('/images/workshop-repair.jpg')" }}
          aria-hidden="true"
        />
        <div className="absolute inset-0 carbon-grid opacity-50" aria-hidden="true" />
        <div className="relative mx-auto grid w-full max-w-7xl gap-10 px-4 py-16 md:grid-cols-[1.2fr_1fr] md:items-center md:px-8 md:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/15 px-3.5 py-1 text-xs font-semibold uppercase tracking-widest text-primary">
              Oficina Especializada em Ribeirão Preto – SP
            </span>
            <h1 className="mt-5 font-display text-4xl font-bold leading-[1] tracking-tight md:text-6xl">
              Manutenção em óculos
              <br />
              <span className="text-gradient-ignition">Oakley e outras marcas</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground md:text-lg">
              Trabalhamos com toda manutenção em óculos Oakley, Ray-Ban e multimarcas.
              Abra sua Ordem de Serviço abaixo para receber um protocolo rastreável na hora.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href="#abrir-os"
                className="inline-flex items-center justify-center rounded-full bg-gradient-ignition px-7 py-3.5 text-sm font-bold uppercase tracking-wider text-primary-foreground shadow-glow"
              >
                Abrir OS / Orçamento Online
              </a>
              <Link
                to="/rastrear"
                className="inline-flex items-center justify-center rounded-full border border-border bg-card/80 px-6 py-3.5 text-sm font-bold uppercase tracking-wider text-foreground hover:border-primary"
              >
                Rastrear minha OS
              </Link>
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl border border-border metal-plate p-3 shadow-glow">
            <img
              src="/images/workshop-repair.jpg"
              alt="Bancada de precisão da oficina Douglas Oakports em Ribeirão Preto"
              className="aspect-[4/3] w-full rounded-2xl object-cover"
            />
            <div className="flex items-center justify-between px-3 pt-3 text-xs text-muted-foreground">
              <span>📍 {BUSINESS.address.street}</span>
              <span className="font-semibold text-emerald-400">Garantia 90 dias</span>
            </div>
          </div>
        </div>
      </section>

      {/* Catálogo de serviços */}
      <section className="mx-auto w-full max-w-7xl px-4 py-14 md:px-8">
        <div className="mb-8">
          <p className="text-xs uppercase tracking-widest text-primary">Tabela de referência</p>
          <h2 className="mt-1 font-display text-3xl font-bold md:text-4xl">
            Serviços executados na nossa bancada
          </h2>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {REPAIR_SERVICES_CATALOG.map((s) => (
            <div
              key={s.id}
              className="group metal-rivets relative overflow-hidden rounded-2xl border border-border metal-plate metal-scratched p-7 transition-all hover:border-primary/60 hover:shadow-glow"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/15 text-2xl">
                  {s.icon}
                </div>
                <span className="rounded-full border border-border bg-background/80 px-3 py-1 text-[11px] font-semibold text-emerald-400">
                  ⏱ {s.turnaround}
                </span>
              </div>
              <h3 className="mt-4 font-display text-xl font-bold">{s.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{s.desc}</p>
              <p className="mt-4 font-display text-sm font-bold text-primary">
                Estimativa: {formatBRL(s.minPrice)} – {formatBRL(s.maxPrice)}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Formulário interativo de OS */}
      <section id="abrir-os" className="border-y border-border bg-card/60 py-16">
        <div className="mx-auto w-full max-w-5xl px-4 md:px-8">
          <div className="mb-8 text-center">
            <p className="text-xs uppercase tracking-widest text-primary">Ordem de Serviço Digital</p>
            <h2 className="mt-1 font-display text-3xl font-bold md:text-4xl">
              Solicite seu orçamento e gere o protocolo OS
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Selecione os serviços desejados para ver a faixa estimada na hora.
            </p>
          </div>

          {createdOrder ? (
            <div className="rounded-3xl border border-emerald-500/40 metal-plate p-8 text-center shadow-glow">
              <span className="inline-block rounded-full bg-emerald-500/15 px-4 py-1 text-xs font-bold uppercase tracking-widest text-emerald-400">
                Ordem de Serviço Protocolada
              </span>
              <h3 className="mt-4 font-display text-4xl font-bold text-foreground">
                {createdOrder.code}
              </h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Óculos: <strong className="text-foreground">{createdOrder.brand} {createdOrder.modelRef}</strong> ·
                Estimativa:{" "}
                <strong className="text-primary">
                  {formatBRL(createdOrder.estimatedMin)} a {formatBRL(createdOrder.estimatedMax)}
                </strong>
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                {createdOrder.deliveryMode === "balcao_rp"
                  ? `Modalidade: Levar na oficina (${BUSINESS.address.street}, Ribeirão Preto)`
                  : "Modalidade: Envio pelos Correios para Ribeirão Preto – SP"}
              </p>

              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <Link
                  to="/rastrear"
                  search={{ codigo: createdOrder.code } as never}
                  className="rounded-full bg-gradient-ignition px-6 py-3 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-glow"
                >
                  Acompanhar status da OS
                </Link>
                <a
                  href={whatsappUrl(
                    `Olá! Acabei de abrir a OS ${createdOrder.code} no site para meu ${createdOrder.brand} ${createdOrder.modelRef}. Posso enviar fotos agora!`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full border border-emerald-500/50 bg-emerald-500/15 px-6 py-3 text-xs font-bold uppercase tracking-wider text-emerald-300"
                >
                  Enviar fotos no WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => setCreatedOrder(null)}
                  className="rounded-full border border-border px-5 py-3 text-xs font-semibold text-muted-foreground hover:text-foreground"
                >
                  Abrir outra OS
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="rounded-3xl border border-border metal-plate p-6 md:p-8"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  1. Selecione os serviços desejados
                </p>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {REPAIR_SERVICES_CATALOG.map((s) => {
                    const checked = selectedServices.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => toggleService(s.id)}
                        className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                          checked
                            ? "border-primary bg-primary/15"
                            : "border-border bg-background/70 hover:border-primary/50"
                        }`}
                      >
                        <span className="text-xl">{s.icon}</span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-foreground">{s.title}</p>
                          <p className="text-[11px] text-primary">
                            {formatBRL(s.minPrice)} – {formatBRL(s.maxPrice)}
                          </p>
                        </div>
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full border text-[11px] font-bold ${
                            checked
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border text-transparent"
                          }`}
                        >
                          ✓
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Seu nome *
                  </span>
                  <input
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Nome completo"
                    className="mt-1.5 w-full rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    WhatsApp *
                  </span>
                  <input
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="(16) 99999-9999"
                    className="mt-1.5 w-full rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    E-mail (opcional)
                  </span>
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="voce@email.com"
                    className="mt-1.5 w-full rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Marca *
                    </span>
                    <select
                      value={brand}
                      onChange={(e) => setBrand(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-3 text-sm focus:border-primary focus:outline-none"
                    >
                      <option value="Oakley">Oakley</option>
                      <option value="Ray-Ban">Ray-Ban</option>
                      <option value="Prada">Prada</option>
                      <option value="Carrera">Carrera</option>
                      <option value="Outra marca">Outra marca</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Modelo / Código *
                    </span>
                    <input
                      required
                      value={modelRef}
                      onChange={(e) => setModelRef(e.target.value)}
                      placeholder="Ex: Juliet OO4015"
                      className="mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-3 text-sm focus:border-primary focus:outline-none"
                    />
                  </label>
                </div>
              </div>

              <div className="mt-5">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Como você prefere entregar o óculos?
                </span>
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setDeliveryMode("balcao_rp")}
                    className={`rounded-xl border p-3.5 text-left text-xs ${
                      deliveryMode === "balcao_rp"
                        ? "border-primary bg-primary/15"
                        : "border-border bg-background/70"
                    }`}
                  >
                    <p className="font-bold text-foreground">📍 Trazer na Oficina (Ribeirão Preto)</p>
                    <p className="mt-0.5 text-muted-foreground">
                      {BUSINESS.address.street} — avaliação presencial
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryMode("correios")}
                    className={`rounded-xl border p-3.5 text-left text-xs ${
                      deliveryMode === "correios"
                        ? "border-primary bg-primary/15"
                        : "border-border bg-background/70"
                    }`}
                  >
                    <p className="font-bold text-foreground">📦 Enviar pelos Correios</p>
                    <p className="mt-0.5 text-muted-foreground">
                      Recebemos e devolvemos segurado para todo o Brasil
                    </p>
                  </button>
                </div>
              </div>

              <label className="mt-5 block">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Descreva o problema ou detalhe desejado *
                </span>
                <textarea
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ex: Lente esquerda riscada, pino central com folga, gostaria de trocar as borrachas para vermelhas..."
                  className="mt-1.5 w-full resize-none rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                />
              </label>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5">
                <div>
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">
                    Faixa estimada para {selectedServices.length}{" "}
                    {selectedServices.length === 1 ? "serviço" : "serviços"}
                  </p>
                  <p className="font-display text-2xl font-bold text-primary">
                    {estimate.min > 0
                      ? `${formatBRL(estimate.min)} – ${formatBRL(estimate.max)}`
                      : "Selecione um serviço"}
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-full bg-gradient-ignition px-8 py-3.5 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-glow hover:opacity-95 disabled:opacity-50"
                >
                  {submitting ? "Protocolando OS..." : "Gerar Ordem de Serviço"}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </>
  );
}
