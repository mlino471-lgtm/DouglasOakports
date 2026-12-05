export const SITE_URL =
  import.meta.env.VITE_SITE_URL || "https://douglasoakports.com.br";

export function abs(path: string) {
  if (!path) return SITE_URL;
  if (path.startsWith("http")) return path;
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export const PIX_DISCOUNT_RATE = 0.05;
export const INSTALLMENTS_MAX = 12;
export const FREE_SHIPPING_THRESHOLD = 600;
export const RP_FREE_MOTOBOY_THRESHOLD = 400;

export const BUSINESS = {
  name: "Douglas Oakports",
  shortBrand: "Douglas X-Ports",
  legalName: "Douglas Oakports Ótica & Oficina Especializada",
  cnpj: "66.488.387/0001-85",
  phone: "+55 16 99386-2154",
  phoneRaw: "5516993862154",
  email: "contato@douglasoakports.com.br",
  pixKey: "contato@douglasoakports.com.br",
  whatsapp: "https://wa.me/5516993862154",
  instagram: "https://www.instagram.com/douglasoakports",
  facebook: "https://www.facebook.com/douglasxports/",
  address: {
    street: "Rua Garibaldi, 190, Sala 2 — Centro",
    neighborhood: "Centro",
    city: "Ribeirão Preto",
    state: "SP",
    postalCode: "14010-170",
    country: "BR",
  },
  hours: [
    { days: "Segunda a sexta", time: "09:00 — 18:30" },
    { days: "Sábado", time: "09:00 — 13:00" },
    { days: "Domingo", time: "Fechado" },
  ],
};

export type RepairServiceSpec = {
  id: string;
  icon: string;
  title: string;
  desc: string;
  minPrice: number;
  maxPrice: number;
  turnaround: string;
};

export const REPAIR_SERVICES_CATALOG: RepairServiceSpec[] = [
  {
    id: "troca_lentes",
    icon: "🔍",
    title: "Troca de lentes",
    desc: "Substituição de lentes originais e compatíveis Prizm, Iridium, G-15 e polarizadas.",
    minPrice: 180,
    maxPrice: 490,
    turnaround: "1 a 2 dias úteis",
  },
  {
    id: "borrachas_unobtainium",
    icon: "🧷",
    title: "Kit de borrachas",
    desc: "Troca completa de nose pads e earsocks Unobtainium para conforto e fixação total.",
    minPrice: 65,
    maxPrice: 140,
    turnaround: "No mesmo dia",
  },
  {
    id: "parafusos_charneira",
    icon: "🔩",
    title: "Parafusos e pinos",
    desc: "Reposição de parafusos em aço inox, pinos centrais X-Metal e aperto técnico.",
    minPrice: 45,
    maxPrice: 120,
    turnaround: "No mesmo dia",
  },
  {
    id: "reforma_pintura",
    icon: "🎨",
    title: "Reforma de pintura",
    desc: "Recuperação de pintura original, jateamento X-Metal ou customização especial.",
    minPrice: 190,
    maxPrice: 380,
    turnaround: "3 a 5 dias úteis",
  },
  {
    id: "solda_armacao",
    icon: "⚡",
    title: "Solda especializada",
    desc: "Solda de precisão em armações metálicas, titânio e X-Metal com acabamento limpo.",
    minPrice: 140,
    maxPrice: 320,
    turnaround: "2 a 4 dias úteis",
  },
  {
    id: "limpeza_polimento",
    icon: "✨",
    title: "Limpeza ultrassônica e polimento",
    desc: "Higienização profunda por ultrassom, polimento de acetato/metal e alinhamento fino.",
    minPrice: 60,
    maxPrice: 130,
    turnaround: "No mesmo dia",
  },
];

export const ORDER_STATUS_META: Record<
  string,
  { label: string; colorClass: string; stepIndex: number }
> = {
  pendente: {
    label: "Aguardando confirmação",
    colorClass: "border-amber-500/40 bg-amber-500/10 text-amber-300",
    stepIndex: 0,
  },
  confirmado: {
    label: "Confirmado",
    colorClass: "border-sky-500/40 bg-sky-500/10 text-sky-300",
    stepIndex: 1,
  },
  preparando: {
    label: "Em separação / oficina",
    colorClass: "border-indigo-500/40 bg-indigo-500/10 text-indigo-300",
    stepIndex: 2,
  },
  enviado: {
    label: "Enviado / em rota",
    colorClass: "border-orange-500/40 bg-orange-500/10 text-orange-300",
    stepIndex: 3,
  },
  entregue: {
    label: "Entregue",
    colorClass: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
    stepIndex: 4,
  },
  cancelado: {
    label: "Cancelado",
    colorClass: "border-red-500/40 bg-red-500/10 text-red-300",
    stepIndex: -1,
  },
};

export const REPAIR_STATUS_META: Record<
  string,
  { label: string; colorClass: string; stepIndex: number }
> = {
  recebido: {
    label: "Recebido / Protocolado",
    colorClass: "border-amber-500/40 bg-amber-500/10 text-amber-300",
    stepIndex: 0,
  },
  em_analise: {
    label: "Em análise técnica",
    colorClass: "border-sky-500/40 bg-sky-500/10 text-sky-300",
    stepIndex: 1,
  },
  orcamento_enviado: {
    label: "Orçamento enviado",
    colorClass: "border-purple-500/40 bg-purple-500/10 text-purple-300",
    stepIndex: 2,
  },
  aprovado: {
    label: "Aprovado",
    colorClass: "border-cyan-500/40 bg-cyan-500/10 text-cyan-300",
    stepIndex: 3,
  },
  em_manutencao: {
    label: "Em bancada (manutenção)",
    colorClass: "border-orange-500/40 bg-orange-500/10 text-orange-300",
    stepIndex: 4,
  },
  pronto: {
    label: "Pronto para retirada/envio",
    colorClass: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
    stepIndex: 5,
  },
  entregue: {
    label: "Entregue",
    colorClass: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
    stepIndex: 6,
  },
  cancelado: {
    label: "Cancelado",
    colorClass: "border-red-500/40 bg-red-500/10 text-red-300",
    stepIndex: -1,
  },
};

export const DELIVERY_TYPE_LABELS: Record<string, string> = {
  retirada_rp: "Retirada na Oficina (Ribeirão Preto)",
  motoboy_rp: "Motoboy Expresso (Ribeirão Preto)",
  correios_pac: "Correios PAC",
  correios_sedex: "Correios SEDEX",
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  infinitepay_pix: "InfinitePay · PIX (5% OFF)",
  infinitepay_cartao: "InfinitePay · Cartão até 12x",
  pix: "PIX (5% de desconto)",
  cartao_credito: "Cartão de Crédito (até 12x sem juros)",
  boleto: "Boleto Bancário",
  whatsapp: "Finalizar / Combinar no WhatsApp",
};
