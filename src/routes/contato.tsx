import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { submitContactFn } from "@/lib/api/leads.functions";
import { whatsappUrl } from "@/lib/products";
import { BUSINESS, SITE_URL } from "@/lib/site";

export const Route = createFileRoute("/contato")({
  head: () => ({
    meta: [
      { title: "Contato e Loja em Ribeirão Preto | Douglas Oakports" },
      {
        name: "description",
        content:
          "Fale com a Douglas Oakports em Ribeirão Preto – SP. Atendimento especializado em óculos Oakley, Ray-Ban, lentes originais e oficina de manutenção.",
      },
      { property: "og:title", content: "Contato — Douglas Oakports" },
      { property: "og:url", content: `${SITE_URL}/contato` },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/contato` }],
  }),
  component: ContatoPage,
});

function ContatoPage() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    subject: "Dúvida sobre óculos / lentes",
    message: "",
  });
  const [loading, setLoading] = useState(false);
  const [ticketId, setTicketId] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await submitContactFn({ data: form });
      setTicketId(res.ticketId);
      setForm({
        name: "",
        email: "",
        phone: "",
        subject: "Dúvida sobre óculos / lentes",
        message: "",
      });
      toast.success("Mensagem recebida pela nossa equipe!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao enviar mensagem.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-12 md:px-8 md:py-16">
      <p className="text-xs uppercase tracking-widest text-primary">
        Atendimento em Ribeirão Preto – SP e Brasil
      </p>
      <h1 className="mt-1 font-display text-4xl font-bold md:text-5xl">Fale com a gente</h1>
      <p className="mt-2 max-w-xl text-muted-foreground">
        Visite nossa ótica e oficina no Centro de Ribeirão Preto, tire dúvidas sobre modelos ou solicite orçamento.
      </p>

      <div className="mt-10 grid gap-8 md:grid-cols-2">
        <div className="space-y-3">
          <ContactCard
            icon="📱"
            title="WhatsApp"
            value={BUSINESS.phone}
            href={BUSINESS.whatsapp}
          />
          <ContactCard
            icon="📷"
            title="Instagram"
            value="@douglasoakports"
            href={BUSINESS.instagram}
          />
          <ContactCard
            icon="📘"
            title="Facebook"
            value="/douglasxports"
            href={BUSINESS.facebook}
          />
          <ContactCard
            icon="📍"
            title="Endereço (Loja & Oficina)"
            value={`${BUSINESS.address.street} · ${BUSINESS.address.city} – ${BUSINESS.address.state}`}
          />
          <ContactCard
            icon="🏛️"
            title="CNPJ Oficial"
            value={BUSINESS.cnpj}
          />
          <ContactCard
            icon="⏰"
            title="Horário de Funcionamento"
            value="Seg a Sex: 9h às 18h30 · Sáb: 9h às 13h"
          />
        </div>

        <div className="rounded-2xl border border-border metal-plate p-6 md:p-8">
          {ticketId ? (
            <div className="py-8 text-center">
              <p className="text-3xl">✅</p>
              <h2 className="mt-3 font-display text-2xl font-bold">Mensagem enviada!</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Protocolo de atendimento: <strong className="font-mono text-primary">{ticketId}</strong>.
                Responderemos em breve por e-mail ou WhatsApp.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <a
                  href={whatsappUrl(`Olá! Enviei uma mensagem pelo site (Protocolo ${ticketId}).`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full bg-gradient-ignition px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-primary-foreground"
                >
                  Agilizar pelo WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => setTicketId(null)}
                  className="rounded-full border border-border px-5 py-2.5 text-xs font-semibold"
                >
                  Enviar outra
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="grid gap-4">
              <h2 className="font-display text-2xl font-bold">Envie uma mensagem</h2>
              <p className="text-sm text-muted-foreground">
                Sua solicitação fica registrada no nosso painel de atendimento.
              </p>
              <input
                required
                placeholder="Seu nome *"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  required
                  type="email"
                  placeholder="Seu e-mail *"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                />
                <input
                  placeholder="WhatsApp (opcional)"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                />
              </div>
              <select
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                className="w-full rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
              >
                <option>Dúvida sobre óculos / lentes</option>
                <option>Orçamento de manutenção / reforma</option>
                <option>Acompanhamento de pedido ou OS</option>
                <option>Troca ou garantia</option>
              </select>
              <textarea
                required
                placeholder="Sua mensagem *"
                rows={4}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                className="w-full resize-none rounded-lg border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                className="rounded-full bg-gradient-ignition px-6 py-3.5 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-glow"
              >
                {loading ? "Enviando..." : "Enviar mensagem"}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Política de Trocas e Garantia (#trocas) */}
      <section id="trocas" className="mt-16 rounded-3xl border border-border bg-card p-6 md:p-10">
        <p className="text-xs uppercase tracking-widest text-primary">Transparência</p>
        <h2 className="mt-1 font-display text-3xl font-bold">
          Política de Trocas, Devoluções e Garantia
        </h2>
        <div className="mt-6 grid gap-6 md:grid-cols-3 text-sm leading-6 text-muted-foreground">
          <div>
            <h3 className="font-display text-lg font-bold text-foreground">
              Arrependimento (7 dias) e Troca (30 dias)
            </h3>
            <p className="mt-2">
              Você pode solicitar devolução em até 7 dias corridos após o recebimento ou troca por
              outro modelo em até 30 dias, desde que o item esteja sem sinais de uso e na embalagem original.
            </p>
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-foreground">
              Garantia de Autenticidade
            </h3>
            <p className="mt-2">
              Todos os óculos e lentes comercializados acompanham nota fiscal e garantia contra defeitos
              de fabricação.
            </p>
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-foreground">
              Garantia da Oficina (90 dias)
            </h3>
            <p className="mt-2">
              Serviços de manutenção, solda, troca de pinos, borrachas e pintura possuem garantia técnica
              de 90 dias na nossa bancada em Ribeirão Preto – SP.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

function ContactCard({
  icon,
  title,
  value,
  href,
}: {
  icon: string;
  title: string;
  value: string;
  href?: string;
}) {
  const inner = (
    <div className="flex items-center gap-4 rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-2xl">
        {icon}
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {title}
        </p>
        <p className="text-sm font-semibold md:text-base">{value}</p>
      </div>
    </div>
  );
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className="block">
      {inner}
    </a>
  ) : (
    inner
  );
}
