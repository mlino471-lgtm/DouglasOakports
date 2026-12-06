import { createContext, createElement, useContext, useEffect, useState, type ReactNode } from "react";
import { BUSINESS } from "./site";

export type SiteContent = {
  promoBar: {
    enabled: boolean;
    messages: string[];
  };
  hero: {
    badge: string;
    titleLine1: string;
    titleHighlight: string;
    subtitle: string;
    ctaPrimaryText: string;
    ctaPrimaryLink: string;
    ctaSecondaryText: string;
    ctaSecondaryLink: string;
    backgroundImage: string;
    featuredProductSlug: string;
    featuredBadge: string;
    expressTitle: string;
    expressSubtitle: string;
    expressTag: string;
    stats: Array<{ value: string; label: string }>;
  };
  trustBar: {
    enabled: boolean;
    items: Array<{ title: string; desc: string }>;
  };
  beforeAfter: {
    enabled: boolean;
    kicker: string;
    title: string;
    subtitle: string;
    beforeImage: string;
    afterImage: string;
    beforeLabel: string;
    beforeTitle: string;
    beforeDesc: string;
    afterLabel: string;
    afterTitle: string;
    afterDesc: string;
    cardBadge: string;
    cardTitle: string;
    cardDesc: string;
    servicesApplied: string;
    turnaround: string;
    warranty: string;
    ctaText: string;
  };
  categories: {
    enabled: boolean;
    items: Array<{
      label: string;
      desc: string;
      image: string;
      categoria: "Óculos" | "Lentes" | "Acessórios";
    }>;
  };
  identifyBanner: {
    enabled: boolean;
    badge: string;
    title: string;
    titleHighlight: string;
    subtitle: string;
    ctaText: string;
  };
  workshopSection: {
    enabled: boolean;
    kicker: string;
    title: string;
    titleHighlight: string;
    subtitle: string;
    ctaPrimaryText: string;
    ctaSecondaryText: string;
  };
  recentRepairs: {
    enabled: boolean;
    kicker: string;
    title: string;
    items: Array<{
      model: string;
      desc: string;
      time: string;
      image: string;
      servico: string;
    }>;
  };
  testimonials: {
    enabled: boolean;
    kicker: string;
    title: string;
    subtitle: string;
    items: Array<{
      name: string;
      initials: string;
      model: string;
      rating: number;
      text: string;
    }>;
  };
  faqs: {
    enabled: boolean;
    kicker: string;
    title: string;
    subtitle: string;
    items: Array<{ q: string; a: string }>;
  };
  business: {
    name: string;
    phone: string;
    phoneRaw: string;
    email: string;
    pixKey: string;
    instagram: string;
    facebook: string;
    street: string;
    city: string;
    state: string;
    postalCode: string;
    cnpj: string;
    footerTagline: string;
    hours: Array<{ days: string; time: string }>;
  };
};

export const DEFAULT_SITE_CONTENT: SiteContent = {
  promoBar: {
    enabled: true,
    messages: [
      "🔧 Manutenção com peças originais",
      "📦 Frete expresso para todo o Brasil",
      "✅ 12 anos de experiência em Ribeirão Preto – SP",
      "🎁 Use o cupom DOUGLAS10 e ganhe 10% OFF na primeira compra",
    ],
  },
  hero: {
    badge: "Ótica & Oficina em Ribeirão Preto – SP",
    titleLine1: "Performance em",
    titleHighlight: "cada detalhe.",
    subtitle:
      "Óculos Oakley, Ray-Ban, Prada e Carrera, lentes de reposição originais e oficina especializada em Ribeirão Preto para devolver seu óculos como zero km.",
    ctaPrimaryText: "Ver catálogo",
    ctaPrimaryLink: "/loja",
    ctaSecondaryText: "Abrir manutenção (OS)",
    ctaSecondaryLink: "/manutencao",
    backgroundImage: "/images/hero-glasses.jpg",
    featuredProductSlug: "oakley-holbrook-prizm-ruby",
    featuredBadge: "🔥 Mais vendido",
    expressTitle: "⚡ Retirada hoje ou Motoboy em Ribeirão Preto",
    expressSubtitle: "e envio segurado para todo o Brasil",
    expressTag: "Centro · RP",
    stats: [
      { value: "100%", label: "Originais + NF" },
      { value: "+5 mil", label: "Reformas feitas" },
      { value: "12 anos", label: "Em Ribeirão Preto" },
    ],
  },
  trustBar: {
    enabled: true,
    items: [
      { title: "Produto Original", desc: "100% autêntico com nota fiscal" },
      { title: "Garantia 30 dias", desc: "Troca e devolução garantidas" },
      { title: "Compra Segura", desc: "Site protegido e pagamento criptografado" },
      { title: "Frete para todo Brasil", desc: "Envio rápido e rastreado" },
    ],
  },
  beforeAfter: {
    enabled: true,
    kicker: "Diferencial exclusivo",
    title: "Antes & Depois da reforma",
    subtitle:
      "Arraste para comparar uma restauração completa feita na nossa oficina em Ribeirão Preto – SP.",
    beforeImage: "/images/workshop-repair.jpg",
    afterImage: "/images/product-juliet.jpg",
    beforeLabel: "Antes · Desgastado",
    beforeTitle: "Armação solta e riscada",
    beforeDesc: "Folga no nariz, borrachas gastas e riscos",
    afterLabel: "Depois · Restaurado",
    afterTitle: "Como zero km",
    afterDesc: "Lentes Fire Iridium + pinos centrais + jateamento",
    cardBadge: "Caso real de bancada",
    cardTitle: "Restauração Oakley X-Metal & Acetato",
    cardDesc:
      "Não aposente seu óculos favorito. Na nossa oficina no Centro de Ribeirão Preto realizamos reforma completa com peças originais.",
    servicesApplied: "Lentes + Pinos + Borrachas",
    turnaround: "1 a 3 dias úteis",
    warranty: "90 dias na oficina",
    ctaText: "Abrir orçamento / OS",
  },
  categories: {
    enabled: true,
    items: [
      {
        label: "Óculos",
        desc: "Oakley, Ray-Ban, Prada e Carrera",
        image: "/images/product-aviator.jpg",
        categoria: "Óculos",
      },
      {
        label: "Lentes",
        desc: "Prizm, Iridium, G-15 e Polarizadas",
        image: "/images/product-lenses-kit.jpg",
        categoria: "Lentes",
      },
      {
        label: "Acessórios",
        desc: "Borrachas Unobtainium e parafusos inox",
        image: "/images/workshop-repair.jpg",
        categoria: "Acessórios",
      },
    ],
  },
  identifyBanner: {
    enabled: true,
    badge: "Não sabe seu modelo?",
    title: "Buscador de referência",
    titleHighlight: "Oakley & Ray-Ban",
    subtitle:
      "Digite o código gravado na haste (ex: OO9102, OO4015, RB3025) e descubra na hora as lentes de reposição e kits compatíveis no nosso estoque.",
    ctaText: "Identificar modelo",
  },
  workshopSection: {
    enabled: true,
    kicker: "Oficina em Ribeirão Preto",
    title: "Manutenção completa em",
    titleHighlight: "Oakley e outras marcas",
    subtitle:
      "Abra sua Ordem de Serviço (OS) online, calcule o orçamento estimado e acompanhe cada etapa pela internet ou traga direto na nossa loja no Centro de Ribeirão Preto.",
    ctaPrimaryText: "Solicitar orçamento / OS",
    ctaSecondaryText: "Acompanhar OS",
  },
  recentRepairs: {
    enabled: true,
    kicker: "Oficina em Ribeirão Preto",
    title: "Reformas e serviços recentes",
    items: [
      {
        model: "Oakley Juliet X-Metal",
        desc: "Troca de lentes Fire Iridium + pinos centrais",
        time: "2 dias úteis",
        image: "/images/product-juliet.jpg",
        servico: "troca_lentes",
      },
      {
        model: "Bancada de Precisão",
        desc: "Reaperto Torx, alinhamento e limpeza ultrassônica",
        time: "Mesmo dia",
        image: "/images/workshop-repair.jpg",
        servico: "limpeza_polimento",
      },
      {
        model: "Ray-Ban Wayfarer",
        desc: "Polimento de acetato + lentes polarizadas novas",
        time: "1 dia útil",
        image: "/images/product-wayfarer.jpg",
        servico: "reforma_pintura",
      },
      {
        model: "Oakley Radar EV",
        desc: "Lente Prizm Road + kit Unobtainium completo",
        time: "Mesmo dia",
        image: "/images/product-radar.jpg",
        servico: "borrachas_unobtainium",
      },
      {
        model: "Ray-Ban Aviator",
        desc: "Solda fina na ponte + troca de plaquetas",
        time: "2 dias úteis",
        image: "/images/product-aviator.jpg",
        servico: "solda_armacao",
      },
      {
        model: "Oakley Holbrook",
        desc: "Substituição de lentes Prizm Ruby + parafusos",
        time: "1 dia útil",
        image: "/images/product-holbrook.jpg",
        servico: "troca_lentes",
      },
    ],
  },
  testimonials: {
    enabled: true,
    kicker: "Avaliações verificadas",
    title: "O que dizem nossos clientes",
    subtitle:
      "Mais de 5 mil reformas e centenas de óculos originais entregues em Ribeirão Preto e todo o Brasil.",
    items: [
      {
        name: "Rafael Andrade",
        initials: "RA",
        model: "Oakley Holbrook Prizm Ruby",
        rating: 5,
        text: "Atendimento impecável e óculos original com nota fiscal. Chegou rapidinho em Ribeirão.",
      },
      {
        name: "Camila Borges",
        initials: "CB",
        model: "Ray-Ban Wayfarer Classic",
        rating: 5,
        text: "Comprei o Wayfarer aqui e amei. Embalagem caprichada e preço melhor que nas óticas grandes.",
      },
      {
        name: "Diego Martins",
        initials: "DM",
        model: "Manutenção Oakley Juliet",
        rating: 5,
        text: "Restauraram meu Juliet que eu já tinha dado como perdido. Voltou parecendo zero!",
      },
      {
        name: "Larissa Souza",
        initials: "LS",
        model: "Lente Radar EV Prizm Road",
        rating: 5,
        text: "Lente original, encaixou perfeito. Recomendo o pessoal da Douglas Xports demais.",
      },
    ],
  },
  faqs: {
    enabled: true,
    kicker: "Dúvidas frequentes",
    title: "Perguntas frequentes",
    subtitle: "Tudo o que você precisa saber antes de comprar",
    items: [
      {
        q: "Como identifico o modelo do meu óculos Oakley ou Ray-Ban?",
        a: "A referência costuma estar gravada na parte interna da haste, próxima à dobradiça. Modelos Oakley começam com 'OO' (ex: OO9102) e Ray-Ban com 'RB' (ex: RB2140). Temos um guia visual completo na página Identificar Modelo — ou mande uma foto no nosso WhatsApp que identificamos para você.",
      },
      {
        q: "Os óculos e lentes são originais?",
        a: "Sim. Trabalhamos apenas com produtos 100% originais Oakley, Ray-Ban e demais marcas oficiais. Toda compra acompanha nota fiscal e certificado de autenticidade.",
      },
      {
        q: "Qual o prazo de entrega?",
        a: "Em Ribeirão Preto e região: 1 a 3 dias úteis. Capitais: 2 a 5 dias úteis. Demais cidades do Brasil: 4 a 10 dias úteis. Você recebe o código de rastreio assim que o pedido é despachado.",
      },
      {
        q: "Como funciona a política de troca e devolução?",
        a: "Você tem até 30 dias após o recebimento para solicitar troca ou devolução, desde que o produto esteja em perfeito estado, sem uso e na embalagem original. Reembolso ou troca por outro modelo à sua escolha.",
      },
      {
        q: "Vocês fazem manutenção em qualquer modelo?",
        a: "Sim. Atendemos manutenção em Oakley, Ray-Ban e principais marcas: troca de lentes, borrachas, parafusos, reforma de pintura e soldas. Envie fotos pelo WhatsApp para orçamento sem compromisso.",
      },
      {
        q: "Quais formas de pagamento são aceitas?",
        a: "Pix (com 5% de desconto), cartões Visa, Master, Elo, Amex e Hipercard em até 12x sem juros, boleto bancário e transferência.",
      },
    ],
  },
  business: {
    name: BUSINESS.name,
    phone: BUSINESS.phone,
    phoneRaw: BUSINESS.phoneRaw,
    email: BUSINESS.email,
    pixKey: BUSINESS.pixKey,
    instagram: BUSINESS.instagram,
    facebook: BUSINESS.facebook,
    street: BUSINESS.address.street,
    city: BUSINESS.address.city,
    state: BUSINESS.address.state,
    postalCode: BUSINESS.address.postalCode,
    cnpj: BUSINESS.cnpj,
    footerTagline:
      "Especialistas em óculos e lentes Oakley, Ray-Ban, Prada e Carrera em Ribeirão Preto – SP. Manutenção completa: troca de lentes, borrachas Unobtainium, parafusos, reformas de pintura e soldas X-Metal.",
    hours: BUSINESS.hours,
  },
};

export function mergeSiteContent(partial?: Partial<SiteContent> | null): SiteContent {
  if (!partial || typeof partial !== "object") return DEFAULT_SITE_CONTENT;
  return {
    promoBar: {
      ...DEFAULT_SITE_CONTENT.promoBar,
      ...(partial.promoBar || {}),
      messages:
        Array.isArray(partial.promoBar?.messages) && partial.promoBar.messages.length > 0
          ? partial.promoBar.messages
          : DEFAULT_SITE_CONTENT.promoBar.messages,
    },
    hero: {
      ...DEFAULT_SITE_CONTENT.hero,
      ...(partial.hero || {}),
      stats:
        Array.isArray(partial.hero?.stats) && partial.hero.stats.length > 0
          ? partial.hero.stats
          : DEFAULT_SITE_CONTENT.hero.stats,
    },
    trustBar: {
      ...DEFAULT_SITE_CONTENT.trustBar,
      ...(partial.trustBar || {}),
      items:
        Array.isArray(partial.trustBar?.items) && partial.trustBar.items.length > 0
          ? partial.trustBar.items
          : DEFAULT_SITE_CONTENT.trustBar.items,
    },
    beforeAfter: {
      ...DEFAULT_SITE_CONTENT.beforeAfter,
      ...(partial.beforeAfter || {}),
    },
    categories: {
      ...DEFAULT_SITE_CONTENT.categories,
      ...(partial.categories || {}),
      items:
        Array.isArray(partial.categories?.items) && partial.categories.items.length > 0
          ? partial.categories.items
          : DEFAULT_SITE_CONTENT.categories.items,
    },
    identifyBanner: {
      ...DEFAULT_SITE_CONTENT.identifyBanner,
      ...(partial.identifyBanner || {}),
    },
    workshopSection: {
      ...DEFAULT_SITE_CONTENT.workshopSection,
      ...(partial.workshopSection || {}),
    },
    recentRepairs: {
      ...DEFAULT_SITE_CONTENT.recentRepairs,
      ...(partial.recentRepairs || {}),
      items: Array.isArray(partial.recentRepairs?.items)
        ? partial.recentRepairs.items
        : DEFAULT_SITE_CONTENT.recentRepairs.items,
    },
    testimonials: {
      ...DEFAULT_SITE_CONTENT.testimonials,
      ...(partial.testimonials || {}),
      items: Array.isArray(partial.testimonials?.items)
        ? partial.testimonials.items
        : DEFAULT_SITE_CONTENT.testimonials.items,
    },
    faqs: {
      ...DEFAULT_SITE_CONTENT.faqs,
      ...(partial.faqs || {}),
      items: Array.isArray(partial.faqs?.items)
        ? partial.faqs.items
        : DEFAULT_SITE_CONTENT.faqs.items,
    },
    business: {
      ...DEFAULT_SITE_CONTENT.business,
      ...(partial.business || {}),
      name:
        partial.business?.name &&
        partial.business.name.trim() !== "" &&
        partial.business.name !== "Douglas Oakports"
          ? partial.business.name
          : DEFAULT_SITE_CONTENT.business.name,
      email:
        partial.business?.email &&
        partial.business.email.trim() !== "" &&
        partial.business.email !== "contato@douglasoakports.com.br"
          ? partial.business.email
          : DEFAULT_SITE_CONTENT.business.email,
      pixKey:
        partial.business?.pixKey &&
        partial.business.pixKey.trim() !== "" &&
        partial.business.pixKey !== "contato@douglasoakports.com.br"
          ? partial.business.pixKey
          : DEFAULT_SITE_CONTENT.business.pixKey,
      instagram:
        partial.business?.instagram &&
        partial.business.instagram.trim() !== "" &&
        partial.business.instagram !== "https://www.instagram.com/douglasoakports"
          ? partial.business.instagram
          : DEFAULT_SITE_CONTENT.business.instagram,
      street:
        partial.business?.street &&
        partial.business.street.trim() !== "" &&
        partial.business.street !== "Rua Álvares Cabral, 642 — Centro"
          ? partial.business.street
          : DEFAULT_SITE_CONTENT.business.street,
      postalCode:
        partial.business?.postalCode &&
        partial.business.postalCode.trim() !== "" &&
        partial.business.postalCode !== "14010-080"
          ? partial.business.postalCode
          : DEFAULT_SITE_CONTENT.business.postalCode,
      cnpj:
        partial.business?.cnpj &&
        partial.business.cnpj.trim() !== "" &&
        partial.business.cnpj !== "00.000.000/0001-00"
          ? partial.business.cnpj
          : DEFAULT_SITE_CONTENT.business.cnpj,
      hours:
        Array.isArray(partial.business?.hours) && partial.business.hours.length > 0
          ? partial.business.hours
          : DEFAULT_SITE_CONTENT.business.hours,
    },
  };
}

type SiteContentContextValue = {
  content: SiteContent;
  setContent: (next: SiteContent) => void;
};

const SiteContentContext = createContext<SiteContentContextValue>({
  content: DEFAULT_SITE_CONTENT,
  setContent: () => {},
});

export function SiteContentProvider({
  initialContent,
  children,
}: {
  initialContent?: SiteContent;
  children: ReactNode;
}) {
  const [content, setContent] = useState<SiteContent>(
    initialContent ?? DEFAULT_SITE_CONTENT,
  );

  useEffect(() => {
    if (initialContent) {
      setContent(initialContent);
    }
  }, [initialContent]);

  return createElement(
    SiteContentContext.Provider,
    { value: { content, setContent } },
    children,
  );
}

export function useSiteContent() {
  return useContext(SiteContentContext);
}
