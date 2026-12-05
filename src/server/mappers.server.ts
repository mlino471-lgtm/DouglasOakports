import crypto from "node:crypto";
import type {
  Brand,
  ContactMessage,
  Coupon,
  DeliveryType,
  Lead,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  Product,
  ProductCategory,
  ProductColor,
  RepairOrder,
  RepairStatus,
  Review,
  ShippingLookupResult,
  ShippingOption,
} from "@/lib/types";
import { FREE_SHIPPING_THRESHOLD, RP_FREE_MOTOBOY_THRESHOLD } from "@/lib/site";

export type ProductRow = {
  id: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  model: string | null;
  sku: string;
  price: number;
  compare_price: number | null;
  stock: number;
  active: number;
  featured: number;
  description: string;
  features_json: string;
  colors_json: string;
  image_url: string;
  badge: string | null;
  rating: number;
  reviews_count: number;
  created_at: string;
  updated_at: string;
};

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function mapProductRow(row: ProductRow): Product {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    brand: row.brand as Brand,
    category: row.category as ProductCategory,
    model: row.model,
    sku: row.sku,
    price: Number(row.price),
    comparePrice: row.compare_price != null ? Number(row.compare_price) : null,
    stock: Number(row.stock),
    active: Boolean(row.active),
    featured: Boolean(row.featured),
    description: row.description,
    features: safeJsonParse<string[]>(row.features_json, []),
    colors: safeJsonParse<ProductColor[]>(row.colors_json, []),
    imageUrl: row.image_url,
    badge: row.badge,
    rating: Number(row.rating),
    reviewsCount: Number(row.reviews_count),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export type OrderRow = {
  id: string;
  code: string;
  user_id: string | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  customer_cpf: string | null;
  delivery_type: string;
  cep: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  payment_method: string;
  coupon_code: string | null;
  subtotal: number;
  discount: number;
  shipping_cost: number;
  total: number;
  status: string;
  tracking_code: string | null;
  notes: string | null;
  items_json: string;
  created_at: string;
  updated_at: string;
};

export function mapOrderRow(row: OrderRow): Order {
  return {
    id: row.id,
    code: row.code,
    userId: row.user_id,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    customerPhone: row.customer_phone,
    customerCpf: row.customer_cpf,
    deliveryType: row.delivery_type as DeliveryType,
    cep: row.cep,
    address: row.address,
    city: row.city,
    state: row.state,
    paymentMethod: row.payment_method as PaymentMethod,
    couponCode: row.coupon_code,
    subtotal: Number(row.subtotal),
    discount: Number(row.discount),
    shippingCost: Number(row.shipping_cost),
    total: Number(row.total),
    status: row.status as OrderStatus,
    trackingCode: row.tracking_code,
    notes: row.notes,
    items: safeJsonParse<OrderItem[]>(row.items_json, []),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export type RepairRow = {
  id: string;
  code: string;
  user_id: string | null;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  brand: string;
  model_ref: string;
  services_json: string;
  description: string;
  delivery_mode: string;
  estimated_min: number;
  estimated_max: number;
  quoted_price: number | null;
  status: string;
  technician_notes: string | null;
  created_at: string;
  updated_at: string;
};

export function mapRepairRow(row: RepairRow): RepairOrder {
  return {
    id: row.id,
    code: row.code,
    userId: row.user_id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    customerEmail: row.customer_email,
    brand: row.brand,
    modelRef: row.model_ref,
    services: safeJsonParse<string[]>(row.services_json, []),
    description: row.description,
    deliveryMode: row.delivery_mode === "correios" ? "correios" : "balcao_rp",
    estimatedMin: Number(row.estimated_min),
    estimatedMax: Number(row.estimated_max),
    quotedPrice: row.quoted_price != null ? Number(row.quoted_price) : null,
    status: row.status as RepairStatus,
    technicianNotes: row.technician_notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export type ReviewRow = {
  id: string;
  product_id: string;
  author_name: string;
  city: string;
  rating: number;
  comment: string;
  verified: number;
  created_at: string;
};

export function mapReviewRow(row: ReviewRow): Review {
  return {
    id: row.id,
    productId: row.product_id,
    authorName: row.author_name,
    city: row.city,
    rating: Number(row.rating),
    comment: row.comment,
    verified: Boolean(row.verified),
    createdAt: row.created_at,
  };
}

export type CouponRow = {
  code: string;
  type: string;
  value: number;
  min_order: number;
  max_uses: number | null;
  uses: number;
  active: number;
  description: string;
  expires_at: string | null;
  created_at: string;
};

export function mapCouponRow(row: CouponRow): Coupon {
  return {
    code: row.code,
    type: row.type === "fixed" ? "fixed" : "percent",
    value: Number(row.value),
    minOrder: Number(row.min_order),
    maxUses: row.max_uses != null ? Number(row.max_uses) : null,
    uses: Number(row.uses),
    active: Boolean(row.active),
    description: row.description,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
  };
}

export type LeadRow = {
  id: string;
  email: string;
  source: string;
  coupon_code: string | null;
  created_at: string;
};

export function mapLeadRow(row: LeadRow): Lead {
  return {
    id: row.id,
    email: row.email,
    source: row.source === "exit_intent" ? "exit_intent" : "newsletter",
    couponCode: row.coupon_code,
    createdAt: row.created_at,
  };
}

export type ContactRow = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  status: string;
  created_at: string;
};

export function mapContactRow(row: ContactRow): ContactMessage {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    subject: row.subject,
    message: row.message,
    status: row.status === "respondido" ? "respondido" : "novo",
    createdAt: row.created_at,
  };
}

export function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

export function generateProtocolCode(prefix: "PED" | "OS"): string {
  const year = new Date().getFullYear();
  const num = crypto.randomInt(1100, 9999);
  return `${prefix}-${year}-${num}`;
}

export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function lookupShippingByCep(
  rawCep: string,
  subtotal = 0,
): Promise<ShippingLookupResult> {
  const clean = rawCep.replace(/\D/g, "");
  if (clean.length !== 8) {
    throw new Error("CEP inválido. Informe exatamente 8 dígitos.");
  }

  let city = "";
  let state = "";
  let neighborhood = "";
  let street = "";

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`https://viacep.com.br/ws/${clean}/json/`, {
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
        city = json.localidade;
        state = json.uf ?? "";
        neighborhood = json.bairro ?? "";
        street = json.logradouro ?? "";
      }
    }
  } catch {
    // Graceful fallback based on CEP prefix
  }

  const cepNum = parseInt(clean.slice(0, 5), 10);
  const prefix2 = parseInt(clean.slice(0, 2), 10);
  const isRibeiraoPreto =
    city.toLowerCase().includes("ribeirão preto") ||
    (cepNum >= 14000 && cepNum <= 14119);

  if (!city) {
    if (isRibeiraoPreto) {
      city = "Ribeirão Preto";
      state = "SP";
    } else if (prefix2 === 14) {
      city = "Região de Ribeirão Preto";
      state = "SP";
    } else if (prefix2 >= 1 && prefix2 <= 19) {
      city = "Estado de São Paulo";
      state = "SP";
    } else if (prefix2 >= 20 && prefix2 <= 39) {
      city = "Sudeste";
      state = prefix2 <= 28 ? "RJ" : prefix2 <= 29 ? "ES" : "MG";
    } else if (prefix2 >= 80 && prefix2 <= 99) {
      city = "Região Sul";
      state = prefix2 <= 87 ? "PR" : prefix2 <= 89 ? "SC" : "RS";
    } else {
      city = "Brasil";
      state = "BR";
    }
  }

  const freeShipping = subtotal >= FREE_SHIPPING_THRESHOLD;
  const options: ShippingOption[] = [];

  if (isRibeiraoPreto || prefix2 === 14) {
    options.push({
      id: "retirada_rp",
      label: "Retirada na Oficina — Centro (Ribeirão Preto)",
      subtitle: "Rua Álvares Cabral, 642 · Ajuste fino na hora",
      days: "Pronto em até 2 horas",
      price: 0,
      region: "Ribeirão Preto – SP",
      localRp: true,
    });
  }

  if (isRibeiraoPreto) {
    const freeMotoboy = subtotal >= RP_FREE_MOTOBOY_THRESHOLD;
    options.push({
      id: "motoboy_rp",
      label: "Motoboy Expresso Ribeirão Preto",
      subtitle: freeMotoboy
        ? "Frete grátis para pedidos acima de R$ 400"
        : "Entrega rápida no mesmo dia útil",
      days: "Hoje / até 24h úteis",
      price: freeMotoboy ? 0 : 15,
      region: "Ribeirão Preto – SP",
      localRp: true,
    });
  }

  const isSpOrSudesteSul =
    (prefix2 >= 1 && prefix2 <= 39) || (prefix2 >= 80 && prefix2 <= 99);
  const pacBase = prefix2 === 14 ? 18 : isSpOrSudesteSul ? 24 : 36;
  const sedexBase = prefix2 === 14 ? 26 : isSpOrSudesteSul ? 39 : 59;

  options.push({
    id: "correios_pac",
    label: "Correios PAC",
    subtitle: freeShipping
      ? "Frete grátis em compras acima de R$ 600"
      : "Envio segurado com código de rastreio",
    days:
      prefix2 === 14
        ? "1 a 3 dias úteis"
        : isSpOrSudesteSul
          ? "3 a 5 dias úteis"
          : "5 a 9 dias úteis",
    price: freeShipping ? 0 : pacBase,
    region: `${city}${state ? ` – ${state}` : ""}`,
    localRp: false,
  });

  options.push({
    id: "correios_sedex",
    label: "Correios SEDEX Expresso",
    subtitle: "Prioridade de postagem em Ribeirão Preto",
    days:
      prefix2 === 14
        ? "1 dia útil"
        : isSpOrSudesteSul
          ? "1 a 3 dias úteis"
          : "2 a 4 dias úteis",
    price: freeShipping && isSpOrSudesteSul ? 0 : sedexBase,
    region: `${city}${state ? ` – ${state}` : ""}`,
    localRp: false,
  });

  return {
    cep: `${clean.slice(0, 5)}-${clean.slice(5)}`,
    city,
    state,
    neighborhood: neighborhood || undefined,
    street: street || undefined,
    isRibeiraoPreto,
    options,
  };
}
