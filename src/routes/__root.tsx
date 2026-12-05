import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Toaster } from "sonner";

import appCss from "../styles.css?url";
import { SiteHeader } from "../components/SiteHeader";
import { SiteFooter } from "../components/SiteFooter";
import { WhatsAppFloat } from "../components/WhatsAppFloat";
import { PromoBar } from "../components/PromoBar";
import { Newsletter } from "../components/Newsletter";
import { ExitIntentModal } from "../components/ExitIntentModal";
import { CartProvider } from "../lib/cart";
import { getSiteContentFn } from "../lib/api/cms.functions";
import { SiteContentProvider, type SiteContent } from "../lib/site-content";
import { ThemeProvider, useTheme } from "../lib/theme";
import { BUSINESS, SITE_URL } from "../lib/site";

function NotFoundComponent() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-background px-4 py-16">
      <div className="metal-plate max-w-md rounded-3xl border border-border p-10 text-center">
        <h1 className="font-display text-7xl font-bold text-primary">404</h1>
        <h2 className="mt-4 font-display text-2xl font-bold text-foreground">
          Página não encontrada
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          O endereço que você acessou não existe ou foi movido. Volte para o catálogo da Douglas Oakports.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-full bg-gradient-ignition px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-glow"
          >
            Voltar ao início
          </Link>
          <Link
            to="/loja"
            className="inline-flex items-center justify-center rounded-full border border-border px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-foreground hover:border-primary"
          >
            Ver loja
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-background px-4 py-16">
      <div className="metal-plate max-w-md rounded-3xl border border-border p-10 text-center">
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
          Algo deu errado ao carregar esta página
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Tente atualizar novamente ou retorne para a página inicial.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-full bg-primary px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-primary-foreground"
          >
            Tentar novamente
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-full border border-border bg-background px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-foreground hover:border-primary"
          >
            Ir para o início
          </a>
        </div>
      </div>
    </div>
  );
}

const localBusinessJsonLd = {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  name: BUSINESS.name,
  image: `${SITE_URL}/images/hero-glasses.jpg`,
  "@id": SITE_URL,
  url: SITE_URL,
  telephone: BUSINESS.phone,
  email: BUSINESS.email,
  taxID: BUSINESS.cnpj,
  priceRange: "$$",
  address: {
    "@type": "PostalAddress",
    streetAddress: BUSINESS.address.street,
    addressLocality: BUSINESS.address.city,
    addressRegion: BUSINESS.address.state,
    postalCode: BUSINESS.address.postalCode,
    addressCountry: BUSINESS.address.country,
  },
  areaServed: { "@type": "City", name: "Ribeirão Preto" },
  sameAs: [BUSINESS.instagram, BUSINESS.facebook],
  openingHoursSpecification: [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      opens: "09:00",
      closes: "18:30",
    },
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: "Saturday",
      opens: "09:00",
      closes: "13:00",
    },
  ],
};

const themeInitScript = `(function(){try{var t=localStorage.getItem('do_theme');if(t==='light'){document.documentElement.classList.add('light');document.documentElement.classList.remove('dark');}else{document.documentElement.classList.add('dark');}}catch(e){}})();`;

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  loader: async () => {
    const siteContent = await getSiteContentFn();
    return { siteContent };
  },
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Douglas Oakports | Óculos Oakley, Ray-Ban e Manutenção em Ribeirão Preto" },
      {
        name: "description",
        content:
          "Loja e oficina especializada em óculos Oakley, Ray-Ban e lentes originais em Ribeirão Preto – SP. Manutenção completa: lentes, borrachas, parafusos, pintura e solda.",
      },
      { name: "author", content: "Douglas Oakports" },
      { property: "og:site_name", content: "Douglas Oakports" },
      { property: "og:title", content: "Douglas Oakports | Óculos, Lentes e Manutenção" },
      {
        property: "og:description",
        content:
          "Óculos Oakley, Ray-Ban e lentes originais + oficina profissional em Ribeirão Preto – SP.",
      },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "pt_BR" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Douglas Oakports | Óculos Oakley e Ray-Ban" },
      {
        name: "twitter:description",
        content:
          "Óculos Oakley, Ray-Ban e lentes originais + manutenção profissional em Ribeirão Preto – SP.",
      },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Oswald:wght@500;600;700&display=swap",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
    scripts: [
      {
        children: themeInitScript,
      },
      {
        type: "application/ld+json",
        children: JSON.stringify(localBusinessJsonLd),
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function ThemedShell() {
  const { theme } = useTheme();
  return (
    <CartProvider>
      <div className="flex min-h-screen flex-col bg-background text-foreground transition-colors duration-200">
        <PromoBar />
        <SiteHeader />
        <main className="flex-1">
          <Outlet />
        </main>
        <Newsletter />
        <SiteFooter />
      </div>
      <WhatsAppFloat />
      <ExitIntentModal />
      <Toaster position="bottom-left" richColors theme={theme} />
    </CartProvider>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const { siteContent } = Route.useLoaderData() as { siteContent: SiteContent };

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <SiteContentProvider initialContent={siteContent}>
          <ThemedShell />
        </SiteContentProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
