import crypto from "node:crypto";
import {
  FREE_SHIPPING_THRESHOLD,
  RP_FREE_MOTOBOY_THRESHOLD,
} from "@/lib/site";
import type {
  ShippingLookupResult,
  ShippingOption,
  TrackingEvent,
} from "@/lib/types";
import { getSetting } from "./db.server";

export type PackageSpecInput = Array<{
  category?: string;
  qty: number;
}>;

export type PackageSpecs = {
  weightGrams: number;
  cubicWeightGrams: number;
  billedWeightGrams: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  dimensions: string;
};

const BR_FIXED_HOLIDAYS = new Set([
  "01-01",
  "04-21",
  "05-01",
  "09-07",
  "10-12",
  "11-02",
  "11-15",
  "11-20",
  "12-25",
]);

const WEEKDAYS_PT = [
  "domingo",
  "segunda-feira",
  "terça-feira",
  "quarta-feira",
  "quinta-feira",
  "sexta-feira",
  "sábado",
];

export function formatIsoDatePt(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const [y, m, d] = parts.map(Number);
  const dt = new Date(y, m - 1, d);
  const weekday = WEEKDAYS_PT[dt.getDay()];
  return `${weekday}, ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`;
}

export function addBrazilianBusinessDays(
  businessDays: number,
  fromDate = new Date(),
): { isoDate: string; formattedDate: string } {
  const cur = new Date(
    fromDate.getFullYear(),
    fromDate.getMonth(),
    fromDate.getDate(),
  );
  let remaining = Math.max(0, businessDays);

  while (remaining > 0) {
    cur.setDate(cur.getDate() + 1);
    const day = cur.getDay();
    const mmdd = `${String(cur.getMonth() + 1).padStart(2, "0")}-${String(
      cur.getDate(),
    ).padStart(2, "0")}`;
    if (day !== 0 && day !== 6 && !BR_FIXED_HOLIDAYS.has(mmdd)) {
      remaining--;
    }
  }

  const y = cur.getFullYear();
  const m = String(cur.getMonth() + 1).padStart(2, "0");
  const d = String(cur.getDate()).padStart(2, "0");
  const isoDate = `${y}-${m}-${d}`;
  return {
    isoDate,
    formattedDate: formatIsoDatePt(isoDate),
  };
}

export function calculatePackageSpecs(
  items?: PackageSpecInput,
  weightOverrideGrams?: number,
): PackageSpecs {
  let totalQty = 0;
  let contentWeight = 0;

  if (items && items.length > 0) {
    for (const item of items) {
      const q = Math.max(1, item.qty);
      totalQty += q;
      if (item.category === "Lentes") contentWeight += 90 * q;
      else if (item.category === "Acessórios") contentWeight += 110 * q;
      else contentWeight += 280 * q;
    }
  } else {
    totalQty = 1;
    contentWeight = 280;
  }

  const boxTare = 80;
  const weightGrams = Math.max(
    300,
    weightOverrideGrams && weightOverrideGrams > 0
      ? weightOverrideGrams
      : contentWeight + boxTare,
  );

  let lengthCm = 18;
  let widthCm = 12;
  let heightCm = 8;
  if (totalQty >= 2 && totalQty <= 3) {
    lengthCm = 22;
    widthCm = 16;
    heightCm = 10;
  } else if (totalQty >= 4) {
    lengthCm = 28;
    widthCm = 20;
    heightCm = 14;
  }

  // Correios cubic weight formula: (L * W * H) / 6000 kg -> * 1000 g
  const cubicWeightGrams = Math.round(((lengthCm * widthCm * heightCm) / 6000) * 1000);
  const billedWeightGrams = Math.max(weightGrams, cubicWeightGrams);

  return {
    weightGrams,
    cubicWeightGrams,
    billedWeightGrams,
    lengthCm,
    widthCm,
    heightCm,
    dimensions: `${lengthCm}x${widthCm}x${heightCm} cm`,
  };
}

type DestinationInfo = {
  city: string;
  state: string;
  neighborhood: string;
  street: string;
};

async function lookupDestinationAddress(cleanCep: string): Promise<DestinationInfo> {
  // 1. ViaCEP
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const json = (await res.json()) as {
        erro?: boolean;
        localidade?: string;
        uf?: string;
        bairro?: string;
        logradouro?: string;
      };
      if (!json.erro && json.localidade) {
        return {
          city: json.localidade,
          state: json.uf ?? "",
          neighborhood: json.bairro ?? "",
          street: json.logradouro ?? "",
        };
      }
    }
  } catch {
    // fallback to BrasilAPI
  }

  // 2. BrasilAPI
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`https://brasilapi.com.br/api/cep/v2/${cleanCep}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const json = (await res.json()) as {
        city?: string;
        state?: string;
        neighborhood?: string;
        street?: string;
      };
      if (json.city) {
        return {
          city: json.city,
          state: json.state ?? "",
          neighborhood: json.neighborhood ?? "",
          street: json.street ?? "",
        };
      }
    }
  } catch {
    // fallback to deterministic CEP ranges
  }

  const cepNum = parseInt(cleanCep.slice(0, 5), 10);
  const prefix2 = parseInt(cleanCep.slice(0, 2), 10);
  if (cepNum >= 14000 && cepNum <= 14119) {
    return { city: "Ribeirão Preto", state: "SP", neighborhood: "", street: "" };
  }
  if (prefix2 === 14) {
    return { city: "Região de Ribeirão Preto", state: "SP", neighborhood: "", street: "" };
  }
  if (prefix2 >= 1 && prefix2 <= 19) {
    return {
      city: prefix2 <= 9 ? "São Paulo" : "Interior de São Paulo",
      state: "SP",
      neighborhood: "",
      street: "",
    };
  }
  if (prefix2 >= 20 && prefix2 <= 28) return { city: "Rio de Janeiro", state: "RJ", neighborhood: "", street: "" };
  if (prefix2 === 29) return { city: "Espírito Santo", state: "ES", neighborhood: "", street: "" };
  if (prefix2 >= 30 && prefix2 <= 39) return { city: "Minas Gerais", state: "MG", neighborhood: "", street: "" };
  if (prefix2 >= 40 && prefix2 <= 48) return { city: "Bahia", state: "BA", neighborhood: "", street: "" };
  if (prefix2 >= 70 && prefix2 <= 73) return { city: "Brasília", state: "DF", neighborhood: "", street: "" };
  if (prefix2 >= 80 && prefix2 <= 87) return { city: "Paraná", state: "PR", neighborhood: "", street: "" };
  if (prefix2 >= 88 && prefix2 <= 89) return { city: "Santa Catarina", state: "SC", neighborhood: "", street: "" };
  if (prefix2 >= 90 && prefix2 <= 99) return { city: "Rio Grande do Sul", state: "RS", neighborhood: "", street: "" };
  return { city: "Brasil", state: "BR", neighborhood: "", street: "" };
}

type TariffZone = "L1" | "L2" | "N1" | "N2" | "N3" | "N4" | "N5";

function getZoneFromOriginRP(cleanCep: string, state: string): TariffZone {
  const cep5 = parseInt(cleanCep.slice(0, 5), 10);
  const p2 = parseInt(cleanCep.slice(0, 2), 10);
  if (cep5 >= 14000 && cep5 <= 14199) return "L1";
  if ((p2 >= 1 && p2 <= 19) || state === "SP") return "L2";
  if (["MG", "PR", "RJ", "GO", "MS"].includes(state)) return "N1";
  if (["SC", "RS", "ES", "DF"].includes(state)) return "N2";
  if (["BA", "MT", "TO"].includes(state)) return "N3";
  if (["SE", "AL", "PE", "PB", "RN", "CE", "PI", "MA"].includes(state)) return "N4";
  return "N5";
}

// Reference Correios 2025/2026 national tariff matrix (Origin: Ribeirão Preto - SP)
const PAC_TABLE: Record<
  TariffZone,
  { base300g: number; perExtraKg: number; days: number }
> = {
  L1: { base300g: 18.4, perExtraKg: 2.2, days: 2 },
  L2: { base300g: 22.9, perExtraKg: 3.4, days: 4 },
  N1: { base300g: 27.6, perExtraKg: 4.9, days: 5 },
  N2: { base300g: 31.8, perExtraKg: 6.2, days: 6 },
  N3: { base300g: 37.9, perExtraKg: 8.5, days: 8 },
  N4: { base300g: 45.4, perExtraKg: 11.4, days: 10 },
  N5: { base300g: 53.8, perExtraKg: 14.2, days: 13 },
};

const SEDEX_TABLE: Record<
  TariffZone,
  { base300g: number; perExtraKg: number; days: number }
> = {
  L1: { base300g: 23.9, perExtraKg: 2.9, days: 1 },
  L2: { base300g: 29.8, perExtraKg: 4.8, days: 2 },
  N1: { base300g: 41.5, perExtraKg: 7.9, days: 2 },
  N2: { base300g: 49.2, perExtraKg: 9.8, days: 3 },
  N3: { base300g: 62.4, perExtraKg: 13.6, days: 4 },
  N4: { base300g: 74.9, perExtraKg: 17.5, days: 5 },
  N5: { base300g: 89.6, perExtraKg: 21.8, days: 6 },
};

function computeExactTariffPrice(
  table: { base300g: number; perExtraKg: number },
  billedWeightGrams: number,
  declaredValue: number,
): number {
  const extraKg = Math.max(0, Math.ceil((billedWeightGrams - 300) / 1000));
  const adValorem =
    declaredValue > 24.5 ? Math.min(18, (declaredValue - 24.5) * 0.008) : 0;
  return Math.round((table.base300g + extraKg * table.perExtraKg + adValorem) * 100) / 100;
}

async function tryOfficialCorreiosApi(
  serviceCode: "03298" | "03220",
  originCep: string,
  destCep: string,
  specs: PackageSpecs,
  token: string,
): Promise<{ price: number; days: number } | null> {
  if (!token) return null;
  try {
    const params = new URLSearchParams({
      cepOrigem: originCep,
      cepDestino: destCep,
      psObjeto: String(specs.weightGrams),
      tpObjeto: "2",
      comprimento: String(specs.lengthCm),
      largura: String(specs.widthCm),
      altura: String(specs.heightCm),
    });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const [priceRes, daysRes] = await Promise.all([
      fetch(`https://api.correios.com.br/preco/v1/nacional/${serviceCode}?${params.toString()}`, {
        headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
        signal: controller.signal,
      }),
      fetch(
        `https://api.correios.com.br/prazo/v1/nacional/${serviceCode}?cepOrigem=${originCep}&cepDestino=${destCep}`,
        {
          headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
          signal: controller.signal,
        },
      ),
    ]);
    clearTimeout(timer);
    if (!priceRes.ok || !daysRes.ok) return null;
    const priceJson = (await priceRes.json()) as { pcFinal?: string | number };
    const daysJson = (await daysRes.json()) as { prazoEntrega?: number };
    const rawPrice = String(priceJson.pcFinal ?? "").replace(",", ".");
    const price = parseFloat(rawPrice);
    const days = Number(daysJson.prazoEntrega);
    if (!Number.isFinite(price) || !Number.isFinite(days)) return null;
    return { price, days };
  } catch {
    return null;
  }
}

async function tryMelhorEnvioApi(
  originCep: string,
  destCep: string,
  specs: PackageSpecs,
  token: string,
): Promise<{ pac?: { price: number; days: number }; sedex?: { price: number; days: number } } | null> {
  if (!token) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch("https://melhorenvio.com.br/api/v2/me/shipment/calculate", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        from: { postal_code: originCep },
        to: { postal_code: destCep },
        package: {
          weight: Number((specs.weightGrams / 1000).toFixed(2)),
          width: specs.widthCm,
          height: specs.heightCm,
          length: specs.lengthCm,
        },
        services: "1,2",
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const list = (await res.json()) as Array<{
      id?: number;
      price?: string;
      delivery_time?: number;
      error?: string;
    }>;
    const pacRow = list.find((x) => x.id === 1 && !x.error && x.price);
    const sedexRow = list.find((x) => x.id === 2 && !x.error && x.price);
    if (!pacRow && !sedexRow) return null;
    return {
      pac: pacRow
        ? { price: Number(pacRow.price), days: Number(pacRow.delivery_time || 5) }
        : undefined,
      sedex: sedexRow
        ? { price: Number(sedexRow.price), days: Number(sedexRow.delivery_time || 2) }
        : undefined,
    };
  } catch {
    return null;
  }
}

export async function calculateCorreiosShipping(params: {
  cep: string;
  subtotal?: number;
  items?: PackageSpecInput;
  weightGramsOverride?: number;
}): Promise<ShippingLookupResult> {
  const clean = params.cep.replace(/\D/g, "");
  if (clean.length !== 8) {
    throw new Error("CEP inválido. Informe exatamente 8 dígitos.");
  }

  const originCep = (
    process.env.CORREIOS_ORIGIN_CEP ||
    getSetting("origin_cep", "14010170")
  ).replace(/\D/g, "");

  const subtotal = params.subtotal ?? 0;
  const specs = calculatePackageSpecs(params.items, params.weightGramsOverride);
  const dest = await lookupDestinationAddress(clean);

  const cep5 = parseInt(clean.slice(0, 5), 10);
  const isRibeiraoPreto =
    dest.city.toLowerCase().includes("ribeirão preto") ||
    (cep5 >= 14000 && cep5 <= 14119);

  const zone = getZoneFromOriginRP(clean, dest.state);
  const pacMeta = PAC_TABLE[zone];
  const sedexMeta = SEDEX_TABLE[zone];

  let pacPrice = computeExactTariffPrice(pacMeta, specs.billedWeightGrams, subtotal);
  let pacDays = pacMeta.days;
  let pacProvider = "Correios Tabela Oficial (03298)";

  let sedexPrice = computeExactTariffPrice(sedexMeta, specs.billedWeightGrams, subtotal);
  let sedexDays = sedexMeta.days;
  let sedexProvider = "Correios Tabela Oficial (03220)";

  const correiosToken =
    process.env.CORREIOS_API_TOKEN || getSetting("correios_api_token", "");
  const melhorEnvioToken =
    process.env.MELHOR_ENVIO_TOKEN || getSetting("melhor_envio_token", "");

  if (correiosToken) {
    const [livePac, liveSedex] = await Promise.all([
      tryOfficialCorreiosApi("03298", originCep, clean, specs, correiosToken),
      tryOfficialCorreiosApi("03220", originCep, clean, specs, correiosToken),
    ]);
    if (livePac) {
      pacPrice = livePac.price;
      pacDays = livePac.days;
      pacProvider = "Correios API CWS (Ao Vivo)";
    }
    if (liveSedex) {
      sedexPrice = liveSedex.price;
      sedexDays = liveSedex.days;
      sedexProvider = "Correios API CWS (Ao Vivo)";
    }
  } else if (melhorEnvioToken) {
    const me = await tryMelhorEnvioApi(originCep, clean, specs, melhorEnvioToken);
    if (me?.pac) {
      pacPrice = me.pac.price;
      pacDays = me.pac.days;
      pacProvider = "Correios via Melhor Envio";
    }
    if (me?.sedex) {
      sedexPrice = me.sedex.price;
      sedexDays = me.sedex.days;
      sedexProvider = "Correios via Melhor Envio";
    }
  }

  const freeShipping = subtotal >= FREE_SHIPPING_THRESHOLD;
  const options: ShippingOption[] = [];

  if (isRibeiraoPreto || clean.startsWith("14")) {
    const today = addBrazilianBusinessDays(0);
    options.push({
      id: "retirada_rp",
      label: "Retirada na Oficina — Centro (Ribeirão Preto)",
      subtitle: "Rua Garibaldi, 190, Sala 2 — Centro · Ajuste fino gratuito na retirada",
      days: "Pronto em até 2 horas",
      businessDays: 0,
      estimatedDate: today.isoDate,
      estimatedDateFormatted: today.formattedDate,
      price: 0,
      region: "Ribeirão Preto – SP",
      localRp: true,
      provider: "Balcão Douglas Oakports RP",
      weightGrams: specs.weightGrams,
      dimensions: specs.dimensions,
    });
  }

  if (isRibeiraoPreto) {
    const freeMotoboy = subtotal >= RP_FREE_MOTOBOY_THRESHOLD;
    const motoDate = addBrazilianBusinessDays(1);
    options.push({
      id: "motoboy_rp",
      label: "Motoboy Expresso Ribeirão Preto",
      subtitle: freeMotoboy
        ? "Frete grátis para pedidos a partir de R$ 400"
        : "Entrega expressa em toda Ribeirão Preto",
      days: "Hoje ou 1 dia útil",
      businessDays: 1,
      estimatedDate: motoDate.isoDate,
      estimatedDateFormatted: motoDate.formattedDate,
      price: freeMotoboy ? 0 : 15,
      region: "Ribeirão Preto – SP",
      localRp: true,
      provider: "Motoboy Próprio RP",
      weightGrams: specs.weightGrams,
      dimensions: specs.dimensions,
    });
  }

  const pacEta = addBrazilianBusinessDays(pacDays);
  const sedexEta = addBrazilianBusinessDays(sedexDays);

  options.push({
    id: "correios_pac",
    serviceCode: "03298",
    label: "Correios PAC (03298)",
    subtitle: freeShipping
      ? `Frete grátis acima de R$ ${FREE_SHIPPING_THRESHOLD} · Rastreio SRO`
      : `Peso tarificado ${(specs.billedWeightGrams / 1000).toFixed(2)} kg · ${specs.dimensions}`,
    days: `${pacDays} ${pacDays === 1 ? "dia útil" : "dias úteis"}`,
    businessDays: pacDays,
    estimatedDate: pacEta.isoDate,
    estimatedDateFormatted: pacEta.formattedDate,
    price: freeShipping ? 0 : pacPrice,
    region: `${dest.city}${dest.state ? ` – ${dest.state}` : ""}`,
    localRp: false,
    provider: pacProvider,
    weightGrams: specs.billedWeightGrams,
    dimensions: specs.dimensions,
  });

  const freeRegionalSedex = freeShipping && ["L1", "L2", "N1"].includes(zone);
  options.push({
    id: "correios_sedex",
    serviceCode: "03220",
    label: "Correios SEDEX (03220)",
    subtitle: freeRegionalSedex
      ? "SEDEX Grátis Sudeste/SP acima de R$ 600 · Seguro incluso"
      : `Prioridade expressa · ${(specs.billedWeightGrams / 1000).toFixed(2)} kg · ${specs.dimensions}`,
    days: `${sedexDays} ${sedexDays === 1 ? "dia útil" : "dias úteis"}`,
    businessDays: sedexDays,
    estimatedDate: sedexEta.isoDate,
    estimatedDateFormatted: sedexEta.formattedDate,
    price: freeRegionalSedex ? 0 : sedexPrice,
    region: `${dest.city}${dest.state ? ` – ${dest.state}` : ""}`,
    localRp: false,
    provider: sedexProvider,
    weightGrams: specs.billedWeightGrams,
    dimensions: specs.dimensions,
  });

  return {
    cep: `${clean.slice(0, 5)}-${clean.slice(5)}`,
    originCep: `${originCep.slice(0, 5)}-${originCep.slice(5)}`,
    city: dest.city,
    state: dest.state,
    neighborhood: dest.neighborhood || undefined,
    street: dest.street || undefined,
    isRibeiraoPreto,
    weightGrams: specs.weightGrams,
    cubicWeightGrams: specs.cubicWeightGrams,
    billedWeightGrams: specs.billedWeightGrams,
    dimensions: specs.dimensions,
    options,
  };
}

export function generateCorreiosSroCode(): string {
  const digits = crypto.randomInt(100000000, 999999999);
  return `BR${digits}SP`;
}

export function formatNowPt(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${day} ${hh}:${mm}`;
}

export function buildInitialTrackingEvents(params: {
  paymentStatus: "aguardando" | "aprovado" | "recusado";
  deliveryLabel: string;
}): TrackingEvent[] {
  const now = formatNowPt();
  const events: TrackingEvent[] = [
    {
      date: now,
      location: "Ribeirão Preto – SP",
      status: "Pedido registrado no sistema",
      detail: `Modalidade selecionada: ${params.deliveryLabel}.`,
    },
  ];
  if (params.paymentStatus === "aprovado") {
    events.push({
      date: now,
      location: "Douglas Oakports — Centro RP",
      status: "Pagamento aprovado",
      detail: "Pedido liberado para separação e conferência óptica.",
    });
  }
  return events;
}

export function appendCorreiosTrackingEvent(
  existing: TrackingEvent[],
  status: string,
  trackingCode: string | null,
  city?: string | null,
  state?: string | null,
): TrackingEvent[] {
  const now = formatNowPt();
  const destLabel = city ? `${city}${state ? ` – ${state}` : ""}` : "Destino";

  const map: Record<string, TrackingEvent> = {
    confirmado: {
      date: now,
      location: "Douglas Oakports — Ribeirão Preto/SP",
      status: "Pagamento confirmado",
      detail: "Pedido validado e encaminhado para separação de estoque.",
    },
    preparando: {
      date: now,
      location: "Centro de Expedição — Ribeirão Preto/SP",
      status: "Em preparação e embalagem",
      detail: "Armação/lentes revisadas e acondicionadas com proteção.",
    },
    enviado: {
      date: now,
      location: "AGF Centro — Ribeirão Preto/SP",
      status: "Objeto postado nos Correios",
      detail: trackingCode
        ? `Código de rastreio ${trackingCode} — em rota para ${destLabel}.`
        : `Pedido despachado para ${destLabel}.`,
    },
    entregue: {
      date: now,
      location: destLabel,
      status: "Objeto entregue ao destinatário",
      detail: "Entrega concluída com sucesso.",
    },
    cancelado: {
      date: now,
      location: "Douglas Oakports — Ribeirão Preto/SP",
      status: "Pedido cancelado",
      detail: "Pedido cancelado no sistema.",
    },
  };

  const next = map[status];
  return next ? [...existing, next] : existing;
}
