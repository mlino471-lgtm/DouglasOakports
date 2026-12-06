import { Link, useLocation } from "@tanstack/react-router";
import { Logo } from "./Logo";
import { useSiteContent } from "@/lib/site-content";

function PaymentBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex h-7 items-center rounded-md border border-border bg-background px-2 text-[10px] font-bold uppercase tracking-wider text-foreground">
      {label}
    </span>
  );
}

export function SiteFooter() {
  const { content } = useSiteContent();
  const { pathname } = useLocation();
  const biz = content.business;
  const waHref = `https://wa.me/${biz.phoneRaw}`;
  const isAdmin = pathname.startsWith("/admin");

  const mapQuery = encodeURIComponent(
    `${biz.street}, ${biz.city} - ${biz.state}, ${biz.postalCode}, Brasil`,
  );
  const mapEmbedUrl = `https://maps.google.com/maps?q=${mapQuery}&t=&z=17&ie=UTF8&iwloc=&output=embed`;
  const mapOpenUrl = `https://www.google.com/maps/search/?api=1&query=${mapQuery}`;
  const mapDirectionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${mapQuery}`;

  return (
    <footer className="mt-20 border-t border-border bg-card">
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-12 md:grid-cols-4 md:px-8">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-4 max-w-md text-sm leading-6 text-muted-foreground">
            {biz.footerTagline}
          </p>

          <div className="mt-5 space-y-1.5 text-sm text-muted-foreground">
            <p className="flex items-start gap-2">
              <span aria-hidden="true">📍</span>
              <span>
                {biz.street}
                <br />
                {biz.city} – {biz.state}, CEP {biz.postalCode}
              </span>
            </p>
            <p className="flex items-center gap-2">
              <span aria-hidden="true">📞</span>
              <a href={`tel:+${biz.phoneRaw}`} className="hover:text-primary">
                {biz.phone}
              </a>
            </p>
            <p className="flex items-center gap-2">
              <span aria-hidden="true">✉️</span>
              <a href={`mailto:${biz.email}`} className="hover:text-primary">
                {biz.email}
              </a>
            </p>
            <p className="flex items-center gap-2">
              <span aria-hidden="true">🏛️</span>
              <span>CNPJ: {biz.cnpj}</span>
            </p>
          </div>

          <div className="mt-5 flex items-center gap-3">
            <a
              href={biz.instagram}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-border transition-colors hover:border-primary hover:text-primary"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17.5" cy="6.5" r="1" fill="currentColor" />
              </svg>
            </a>
            <a
              href={biz.facebook}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-border transition-colors hover:border-primary hover:text-primary"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
                <path d="M13 22v-8h3l1-4h-4V7.5c0-1.1.5-2 2-2h2V2h-3c-3 0-5 1.8-5 5v3H6v4h3v8h4z" />
              </svg>
            </a>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-border transition-colors hover:border-primary hover:text-primary"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
                <path d="M20.5 3.5A11.9 11.9 0 0012 0C5.4 0 0 5.4 0 12c0 2.1.6 4.2 1.6 6L0 24l6.2-1.6c1.7.9 3.7 1.5 5.8 1.5 6.6 0 12-5.4 12-12 0-3.2-1.2-6.2-3.5-8.4zM12 21.8c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A9.86 9.86 0 012.1 12 9.9 9.9 0 0112 2.1c2.7 0 5.1 1 7 2.9a9.85 9.85 0 012.9 7c0 5.4-4.5 9.8-9.9 9.8z" />
              </svg>
            </a>
          </div>
        </div>

        <div>
          <h4 className="text-sm font-semibold uppercase tracking-wider text-foreground">Loja</h4>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
            <li><Link to="/loja" className="hover:text-primary">Todos os produtos</Link></li>
            <li><Link to="/loja" search={{ categoria: "Óculos" } as never} className="hover:text-primary">Óculos</Link></li>
            <li><Link to="/loja" search={{ categoria: "Lentes" } as never} className="hover:text-primary">Lentes de reposição</Link></li>
            <li><Link to="/loja" search={{ categoria: "Acessórios" } as never} className="hover:text-primary">Acessórios &amp; Kits</Link></li>
            <li><Link to="/rastrear" className="hover:text-primary">Rastrear Pedido / OS</Link></li>
          </ul>

          <h4 className="mt-6 text-sm font-semibold uppercase tracking-wider text-foreground">
            Horário ({biz.city})
          </h4>
          <ul className="mt-3 space-y-1.5 text-sm text-muted-foreground">
            {biz.hours.map((h) => (
              <li key={h.days} className="flex justify-between gap-3">
                <span>{h.days}</span>
                <span className="text-foreground">{h.time}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold uppercase tracking-wider text-foreground">Atendimento</h4>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
            <li><Link to="/manutencao" className="hover:text-primary">Manutenção &amp; OS</Link></li>
            <li><Link to="/identificar-modelo" className="hover:text-primary">Identificar modelo</Link></li>
            <li><Link to="/contato" className="hover:text-primary">Contato &amp; Localização</Link></li>
            <li>
              <Link to="/contato" hash="trocas" className="hover:text-primary">
                Política de trocas e garantia
              </Link>
            </li>
            <li>
              <Link to="/admin" className="hover:text-primary">
                Painel Administrativo
              </Link>
            </li>
          </ul>

          <h4 className="mt-6 text-sm font-semibold uppercase tracking-wider text-foreground">
            Formas de pagamento
          </h4>
          <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Formas de pagamento aceitas">
            <PaymentBadge label="InfinitePay" />
            <PaymentBadge label="PIX 5% OFF" />
            <PaymentBadge label="Visa" />
            <PaymentBadge label="Master" />
            <PaymentBadge label="Elo" />
            <PaymentBadge label="Amex" />
            <PaymentBadge label="Boleto" />
            <PaymentBadge label="12x" />
          </div>
        </div>
      </div>

      {!isAdmin && (
        <div className="border-t border-border bg-background/40">
          <div className="mx-auto w-full max-w-7xl px-4 py-10 md:px-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-primary">
                  Localização Exata — Visite Nossa Loja e Oficina
                </p>
                <h3 className="mt-1 font-display text-xl font-bold text-foreground md:text-2xl">
                  {biz.street} · {biz.city} – {biz.state} · CEP {biz.postalCode}
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={mapOpenUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full border border-border bg-card px-4 py-2 text-xs font-bold uppercase tracking-wider text-foreground transition-colors hover:border-primary hover:text-primary"
                >
                  📍 Abrir no Google Maps
                </a>
                <a
                  href={mapDirectionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full bg-gradient-ignition px-4 py-2 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-glow hover:opacity-95"
                >
                  🧭 Traçar Rota
                </a>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-border bg-background shadow-sm">
              <iframe
                title={`Localização ${biz.name} — ${biz.street}, ${biz.city} - ${biz.state}`}
                src={mapEmbedUrl}
                className="h-[340px] w-full border-0 md:h-[380px]"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}

      <div className="border-t border-border">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-3 px-4 py-5 text-xs text-muted-foreground md:flex-row md:px-8">
          <p>© {new Date().getFullYear()} {biz.name}. Todos os direitos reservados. · {biz.city} – {biz.state}</p>
          <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
            <span>
              Ótica &amp; Oficina Especializada ·{" "}
              <Link to="/rastrear" className="underline hover:text-primary">
                Acompanhe seu pedido ou OS
              </Link>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Criado por{" "}
              <a
                href="https://hightechsolutionsit.com.br/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-foreground underline hover:text-primary"
              >
                High Tech Solutions
              </a>
            </span>
          </p>
        </div>
      </div>
    </footer>
  );
}
