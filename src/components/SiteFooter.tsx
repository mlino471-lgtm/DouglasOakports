import { Link } from "@tanstack/react-router";
import { Logo } from "./Logo";
import { BUSINESS } from "@/lib/site";

function PaymentBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex h-7 items-center rounded-md border border-border bg-background px-2 text-[10px] font-bold uppercase tracking-wider text-foreground">
      {label}
    </span>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-border bg-card">
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-12 md:grid-cols-4 md:px-8">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-4 max-w-md text-sm leading-6 text-muted-foreground">
            Especialistas em óculos e lentes Oakley, Ray-Ban, Prada e Carrera em{" "}
            <strong className="text-foreground">Ribeirão Preto – SP</strong>. Manutenção
            completa: troca de lentes, borrachas Unobtainium, parafusos, reformas de pintura e soldas X-Metal.
          </p>

          <div className="mt-5 space-y-1.5 text-sm text-muted-foreground">
            <p className="flex items-start gap-2">
              <span aria-hidden="true">📍</span>
              <span>
                {BUSINESS.address.street}
                <br />
                {BUSINESS.address.city} – {BUSINESS.address.state}, CEP {BUSINESS.address.postalCode}
              </span>
            </p>
            <p className="flex items-center gap-2">
              <span aria-hidden="true">📞</span>
              <a href={`tel:+${BUSINESS.phoneRaw}`} className="hover:text-primary">
                {BUSINESS.phone}
              </a>
            </p>
            <p className="flex items-center gap-2">
              <span aria-hidden="true">✉️</span>
              <a href={`mailto:${BUSINESS.email}`} className="hover:text-primary">
                {BUSINESS.email}
              </a>
            </p>
            <p className="flex items-center gap-2">
              <span aria-hidden="true">🏛️</span>
              <span>CNPJ: {BUSINESS.cnpj}</span>
            </p>
          </div>

          <div className="mt-5 flex items-center gap-3">
            <a
              href={BUSINESS.instagram}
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
              href={BUSINESS.facebook}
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
              href={BUSINESS.whatsapp}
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
            Horário (Ribeirão Preto)
          </h4>
          <ul className="mt-3 space-y-1.5 text-sm text-muted-foreground">
            {BUSINESS.hours.map((h) => (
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

      <div className="border-t border-border">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-3 px-4 py-5 text-xs text-muted-foreground md:flex-row md:px-8">
          <p>© {new Date().getFullYear()} Douglas Oakports. Todos os direitos reservados. · Ribeirão Preto – SP</p>
          <p>
            Ótica &amp; Oficina Especializada ·{" "}
            <Link to="/rastrear" className="underline hover:text-primary">
              Acompanhe seu pedido ou OS
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
