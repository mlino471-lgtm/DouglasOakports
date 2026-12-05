import crypto from "node:crypto";
import type {
  AbandonedCart,
  AbandonedCartItem,
  Brand,
  ContactMessage,
  Coupon,
  DeliveryType,
  EmailLog,
  EmailStatus,
  EmailType,
  Lead,
  MarketingCampaign,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  ProductCategory,
  ProductColor,
  RepairOrder,
  RepairStatus,
  Review,
  ShippingLookupResult,
  TrackingEvent,
} from "@/lib/types";
import {
  calculateCorreiosShipping,
  type PackageSpecInput,
} from "./correios.server";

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
  payment_status?: string;
  installments?: number;
  coupon_code: string | null;
  subtotal: number;
  discount: number;
  shipping_cost: number;
  total: number;
  status: string;
  tracking_code: string | null;
  estimated_delivery_date?: string | null;
  estimated_delivery_days?: number | null;
  package_weight_g?: number;
  package_dimensions?: string | null;
  shipping_provider?: string | null;
  tracking_events_json?: string;
  checkout_url?: string | null;
  infinitepay_slug?: string | null;
  infinitepay_nsu?: string | null;
  infinitepay_receipt_url?: string | null;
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
    paymentStatus: (row.payment_status ?? "aguardando") as PaymentStatus,
    installments: Number(row.installments ?? 1),
    couponCode: row.coupon_code,
    subtotal: Number(row.subtotal),
    discount: Number(row.discount),
    shippingCost: Number(row.shipping_cost),
    total: Number(row.total),
    status: row.status as OrderStatus,
    trackingCode: row.tracking_code,
    estimatedDeliveryDate: row.estimated_delivery_date ?? null,
    estimatedDeliveryDays:
      row.estimated_delivery_days != null
        ? Number(row.estimated_delivery_days)
        : null,
    packageWeightGrams: Number(row.package_weight_g ?? 360),
    packageDimensions: row.package_dimensions ?? null,
    shippingProvider: row.shipping_provider ?? null,
    trackingEvents: safeJsonParse<TrackingEvent[]>(
      row.tracking_events_json,
      [],
    ),
    checkoutUrl: row.checkout_url ?? null,
    infinitepaySlug: row.infinitepay_slug ?? null,
    infinitepayNsu: row.infinitepay_nsu ?? null,
    infinitepayReceiptUrl: row.infinitepay_receipt_url ?? null,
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

export type EmailLogRow = {
  id: string;
  to_email: string;
  to_name: string | null;
  type: string;
  subject: string;
  html_body: string;
  status: string;
  provider_info: string | null;
  related_code: string | null;
  created_at: string;
};

export function mapEmailLogRow(row: EmailLogRow): EmailLog {
  return {
    id: row.id,
    toEmail: row.to_email,
    toName: row.to_name,
    type: row.type as EmailType,
    subject: row.subject,
    htmlBody: row.html_body,
    status: row.status as EmailStatus,
    providerInfo: row.provider_info,
    relatedCode: row.related_code,
    createdAt: row.created_at,
  };
}

export type AbandonedCartRow = {
  id: string;
  session_key: string;
  user_id: string | null;
  email: string | null;
  customer_name: string | null;
  items_json: string;
  subtotal: number;
  recovered: number;
  reminder_sent_at: string | null;
  created_at: string;
  updated_at: string;
};

export function mapAbandonedCartRow(row: AbandonedCartRow): AbandonedCart {
  return {
    id: row.id,
    sessionKey: row.session_key,
    userId: row.user_id,
    email: row.email,
    customerName: row.customer_name,
    items: safeJsonParse<AbandonedCartItem[]>(row.items_json, []),
    subtotal: Number(row.subtotal),
    recovered: Boolean(row.recovered),
    reminderSentAt: row.reminder_sent_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export type MarketingCampaignRow = {
  id: string;
  title: string;
  subject: string;
  headline: string;
  body_text: string;
  coupon_code: string | null;
  recipients_count: number;
  trigger_type: string;
  status: string;
  created_at: string;
};

export function mapMarketingCampaignRow(
  row: MarketingCampaignRow,
): MarketingCampaign {
  return {
    id: row.id,
    title: row.title,
    subject: row.subject,
    headline: row.headline,
    bodyText: row.body_text,
    couponCode: row.coupon_code,
    recipientsCount: Number(row.recipients_count),
    triggerType: (row.trigger_type || "manual") as
      | "manual"
      | "auto_coupon"
      | "auto_promo",
    status: row.status,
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
  items?: PackageSpecInput,
  weightGramsOverride?: number,
): Promise<ShippingLookupResult> {
  return calculateCorreiosShipping({
    cep: rawCep,
    subtotal,
    items,
    weightGramsOverride,
  });
}
