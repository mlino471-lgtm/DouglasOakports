import { DELIVERY_TYPE_LABELS } from "@/lib/site";
import type { Order } from "@/lib/types";
import { appendCorreiosTrackingEvent } from "./correios.server";
import { getDb, getSetting } from "./db.server";
import { sendOrderConfirmedEmail } from "./email.server";
import { mapOrderRow } from "./mappers.server";

export type InfinitePayConfig = {
  handle: string;
  apiKey: string;
  siteUrl: string;
  configured: boolean;
};

export type InfinitePayLineItem = {
  description: string;
  price: number;
  quantity: number;
};

export function getInfinitePayConfig(): InfinitePayConfig {
  const rawHandle =
    process.env.INFINITEPAY_HANDLE || getSetting("infinitepay_handle", "");
  const handle = rawHandle.trim().replace(/^\$+/, "");
  const apiKey = (
    process.env.INFINITEPAY_API_KEY || getSetting("infinitepay_api_key", "")
  ).trim();
  const rawSiteUrl =
    process.env.VITE_SITE_URL ||
    getSetting("infinitepay_site_url", "") ||
    "http://localhost:3000";
  const siteUrl = rawSiteUrl.trim().replace(/\/+$/, "");

  return {
    handle,
    apiKey,
    siteUrl,
    configured: Boolean(handle),
  };
}

function formatBrPhone(phone: string): string | undefined {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return undefined;
  if (digits.startsWith("55") && digits.length >= 12) return `+${digits}`;
  if (digits.length === 10 || digits.length === 11) return `+55${digits}`;
  return `+${digits}`;
}

/**
 * Converts order lines + shipping + discounts into exact integer centavo items
 * whose sum equals Math.round(order.total * 100) to avoid invoice mismatches.
 */
export function buildInfinitePayItems(order: Order): InfinitePayLineItem[] {
  const totalCents = Math.max(1, Math.round(order.total * 100));

  if (order.discount <= 0) {
    const items: InfinitePayLineItem[] = order.items.map((it) => ({
      description: `${it.brand} ${it.name} (${it.color})`.slice(0, 120),
      price: Math.max(1, Math.round(it.unitPrice * 100)),
      quantity: it.qty,
    }));

    const shippingCents = Math.round(order.shippingCost * 100);
    if (shippingCents > 0) {
      const deliveryName =
        DELIVERY_TYPE_LABELS[order.deliveryType] || order.deliveryType;
      items.push({
        description: `Frete — ${deliveryName}`.slice(0, 120),
        price: shippingCents,
        quantity: 1,
      });
    }

    const sumCents = items.reduce((acc, i) => acc + i.price * i.quantity, 0);
    if (sumCents === totalCents) {
      return items;
    }
  }

  const summary = order.items
    .map((i) => `${i.qty}x ${i.name}`)
    .join(", ")
    .slice(0, 110);

  return [
    {
      description: `Pedido ${order.code}: ${summary}`.slice(0, 140),
      price: totalCents,
      quantity: 1,
    },
  ];
}

async function postInfinitePayJson(
  endpoints: string[],
  apiKey: string,
  payload: Record<string, unknown>,
): Promise<{ status: number; json: Record<string, unknown> | null; error?: string }> {
  let lastError = "Falha de comunicação com InfinitePay.";

  for (const url of endpoints) {
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Accept: "application/json",
      };
      if (apiKey) {
        headers["X-Api-Key"] = apiKey;
      }

      const res = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000),
      });

      const text = await res.text();
      let parsed: Record<string, unknown> | null = null;
      try {
        parsed = JSON.parse(text) as Record<string, unknown>;
      } catch {
        parsed = null;
      }

      if (res.ok && parsed) {
        return { status: res.status, json: parsed };
      }

      const msg =
        (parsed?.message as string | undefined) ||
        (parsed?.error as string | undefined) ||
        `HTTP ${res.status} (${text.slice(0, 160)})`;
      lastError = msg;

      if (res.status !== 404 && res.status !== 502 && res.status !== 503) {
        return { status: res.status, json: parsed, error: msg };
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : "Erro de rede.";
    }
  }

  return { status: 0, json: null, error: lastError };
}

export async function createInfinitePayCheckoutLink(order: Order): Promise<{
  ok: boolean;
  configured: boolean;
  checkoutUrl: string | null;
  slug: string | null;
  error?: string;
}> {
  const config = getInfinitePayConfig();
  if (!config.configured) {
    return {
      ok: false,
      configured: false,
      checkoutUrl: null,
      slug: null,
      error:
        "Configure sua InfiniteTag (handle) no Painel Admin em Pagamentos, Correios & SMTP.",
    };
  }

  const payload = {
    handle: config.handle,
    order_nsu: order.code,
    redirect_url: `${config.siteUrl}/carrinho?infinitepay_return=1&order_nsu=${encodeURIComponent(order.code)}`,
    webhook_url: `${config.siteUrl}/api/webhooks/infinitepay`,
    customer: {
      name: order.customerName,
      email: order.customerEmail,
      phone_number: formatBrPhone(order.customerPhone),
    },
    items: buildInfinitePayItems(order),
  };

  const res = await postInfinitePayJson(
    [
      "https://api.infinitepay.io/invoices/public/checkout/links",
      "https://api.checkout.infinitepay.io/links",
    ],
    config.apiKey,
    payload,
  );

  const dataObj =
    (res.json?.data as Record<string, unknown> | undefined) || undefined;
  const checkoutUrl =
    (res.json?.url as string | undefined) ||
    (res.json?.checkout_url as string | undefined) ||
    (res.json?.link as string | undefined) ||
    (dataObj?.url as string | undefined) ||
    (dataObj?.checkout_url as string | undefined) ||
    null;

  const slug =
    (res.json?.slug as string | undefined) ||
    (res.json?.invoice_slug as string | undefined) ||
    (dataObj?.slug as string | undefined) ||
    null;

  if (!checkoutUrl) {
    return {
      ok: false,
      configured: true,
      checkoutUrl: null,
      slug,
      error:
        res.error ||
        "Não foi possível gerar o link InfinitePay. Verifique sua InfiniteTag.",
    };
  }

  return {
    ok: true,
    configured: true,
    checkoutUrl,
    slug,
  };
}

export async function checkInfinitePayPayment(params: {
  orderNsu: string;
  transactionNsu?: string | null;
  slug?: string | null;
}): Promise<{
  paid: boolean;
  configured: boolean;
  amount?: number;
  paidAmount?: number;
  installments?: number;
  captureMethod?: string | null;
  receiptUrl?: string | null;
  error?: string;
}> {
  const config = getInfinitePayConfig();
  if (!config.configured) {
    return {
      paid: false,
      configured: false,
      error: "InfinitePay não configurada.",
    };
  }

  const payload: Record<string, unknown> = {
    handle: config.handle,
    order_nsu: params.orderNsu,
  };
  if (params.transactionNsu) payload.transaction_nsu = params.transactionNsu;
  if (params.slug) payload.slug = params.slug;

  const res = await postInfinitePayJson(
    [
      "https://api.infinitepay.io/invoices/public/checkout/payment_check",
      "https://api.checkout.infinitepay.io/payment_check",
    ],
    config.apiKey,
    payload,
  );

  if (!res.json) {
    return {
      paid: false,
      configured: true,
      error: res.error || "Não foi possível consultar o pagamento na InfinitePay.",
    };
  }

  return {
    paid: Boolean(res.json.paid),
    configured: true,
    amount:
      typeof res.json.amount === "number" ? res.json.amount : undefined,
    paidAmount:
      typeof res.json.paid_amount === "number"
        ? res.json.paid_amount
        : undefined,
    installments:
      typeof res.json.installments === "number"
        ? res.json.installments
        : undefined,
    captureMethod:
      typeof res.json.capture_method === "string"
        ? res.json.capture_method
        : null,
    receiptUrl:
      typeof res.json.receipt_url === "string" ? res.json.receipt_url : null,
  };
}

export async function markOrderPaidViaInfinitePay(params: {
  orderCode: string;
  transactionNsu?: string | null;
  slug?: string | null;
  receiptUrl?: string | null;
  captureMethod?: string | null;
  installments?: number | null;
}): Promise<{
  order: Order;
  emailSent: { id: string; subject: string; toEmail: string } | null;
}> {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM orders WHERE UPPER(code) = UPPER(?) LIMIT 1")
    .get(params.orderCode.trim()) as never;
  if (!row) {
    throw new Error("Pedido não encontrado.");
  }

  const existing = mapOrderRow(row);
  if (existing.status === "cancelado") {
    throw new Error("Pedido cancelado não pode ser confirmado.");
  }

  if (existing.paymentStatus === "aprovado") {
    return { order: existing, emailSent: null };
  }

  const nextEvents = appendCorreiosTrackingEvent(
    existing.trackingEvents,
    "confirmado",
    existing.trackingCode,
    existing.city,
    existing.state,
  );

  if (nextEvents.length > 0) {
    const methodLabel =
      params.captureMethod === "pix"
        ? "PIX InfinitePay"
        : params.captureMethod === "credit_card"
          ? `Cartão InfinitePay (${params.installments ?? existing.installments}x)`
          : "InfinitePay";
    nextEvents[nextEvents.length - 1] = {
      ...nextEvents[nextEvents.length - 1],
      detail: `Pagamento aprovado via ${methodLabel}. Pedido liberado para preparação.`,
    };
  }

  db.prepare(
    `UPDATE orders
     SET payment_status = 'aprovado',
         status = CASE WHEN status = 'pendente' THEN 'confirmado' ELSE status END,
         installments = COALESCE(?, installments),
         infinitepay_nsu = COALESCE(?, infinitepay_nsu),
         infinitepay_slug = COALESCE(?, infinitepay_slug),
         infinitepay_receipt_url = COALESCE(?, infinitepay_receipt_url),
         tracking_events_json = ?,
         updated_at = datetime('now')
     WHERE id = ?`,
  ).run(
    params.installments ?? null,
    params.transactionNsu ?? null,
    params.slug ?? null,
    params.receiptUrl ?? null,
    JSON.stringify(nextEvents),
    existing.id,
  );

  const updatedRow = db
    .prepare("SELECT * FROM orders WHERE id = ?")
    .get(existing.id) as never;
  const order = mapOrderRow(updatedRow);

  let emailSent: { id: string; subject: string; toEmail: string } | null = null;
  try {
    const sent = await sendOrderConfirmedEmail({ order, pixCopyPaste: null });
    emailSent = {
      id: sent.id,
      subject: sent.subject,
      toEmail: sent.toEmail,
    };
  } catch {
    // non-blocking
  }

  return { order, emailSent };
}

export async function processInfinitePayWebhook(
  payload: Record<string, unknown>,
): Promise<{
  ok: boolean;
  paid: boolean;
  orderCode: string | null;
  reason?: string;
}> {
  const orderNsu =
    typeof payload.order_nsu === "string" ? payload.order_nsu.trim() : "";
  const transactionNsu =
    typeof payload.transaction_nsu === "string"
      ? payload.transaction_nsu.trim()
      : null;
  const slug =
    typeof payload.invoice_slug === "string"
      ? payload.invoice_slug.trim()
      : typeof payload.slug === "string"
        ? payload.slug.trim()
        : null;
  const receiptUrl =
    typeof payload.receipt_url === "string" ? payload.receipt_url.trim() : null;
  const captureMethod =
    typeof payload.capture_method === "string"
      ? payload.capture_method.trim()
      : null;
  const installments =
    typeof payload.installments === "number" ? payload.installments : null;

  if (!orderNsu) {
    return {
      ok: true,
      paid: false,
      orderCode: null,
      reason: "missing_order_nsu",
    };
  }

  const db = getDb();
  const row = db
    .prepare("SELECT id, code, infinitepay_slug FROM orders WHERE UPPER(code) = UPPER(?) LIMIT 1")
    .get(orderNsu) as
    | { id: string; code: string; infinitepay_slug: string | null }
    | undefined;

  if (!row) {
    return {
      ok: true,
      paid: false,
      orderCode: orderNsu,
      reason: "order_not_found",
    };
  }

  // Server-to-server truth verification via InfinitePay payment_check API
  const check = await checkInfinitePayPayment({
    orderNsu: row.code,
    transactionNsu,
    slug: slug || row.infinitepay_slug,
  });

  if (!check.paid) {
    return {
      ok: true,
      paid: false,
      orderCode: row.code,
      reason: check.error || "payment_not_confirmed",
    };
  }

  await markOrderPaidViaInfinitePay({
    orderCode: row.code,
    transactionNsu,
    slug: slug || row.infinitepay_slug,
    receiptUrl: check.receiptUrl || receiptUrl,
    captureMethod: check.captureMethod || captureMethod,
    installments: check.installments ?? installments,
  });

  return {
    ok: true,
    paid: true,
    orderCode: row.code,
  };
}
