import nodemailer from "nodemailer";
import { BUSINESS, DELIVERY_TYPE_LABELS, PAYMENT_METHOD_LABELS, SITE_URL } from "@/lib/site";
import type { AbandonedCart, EmailLog, EmailStatus, EmailType, Order } from "@/lib/types";
import { formatIsoDatePt } from "./correios.server";
import { getDb, getSetting } from "./db.server";
import { mapEmailLogRow, newId } from "./mappers.server";

function formatBRLServer(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getSmtpConfig() {
  const host = process.env.SMTP_HOST || getSetting("smtp_host", "");
  const port = Number(process.env.SMTP_PORT || getSetting("smtp_port", "587"));
  const user = process.env.SMTP_USER || getSetting("smtp_user", "");
  const pass = process.env.SMTP_PASS || getSetting("smtp_pass", "");
  const from =
    process.env.SMTP_FROM ||
    getSetting("smtp_from", `Douglas Oakports <${BUSINESS.email}>`);
  return { host, port, user, pass, from };
}

function wrapEmailLayout(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:24px 12px;background:#f4f4f6;font-family:Inter,Arial,sans-serif;color:#14161a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e4e4e7;">
    <tr>
      <td style="background:#14161a;padding:24px 28px;border-bottom:4px solid #dc2626;">
        <div style="font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#ef4444;font-weight:700;">Douglas Oakports · Ribeirão Preto – SP</div>
        <h1 style="margin:6px 0 0;font-size:22px;line-height:1.25;color:#ffffff;font-weight:700;">${escapeHtml(title)}</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;font-size:14px;line-height:1.65;color:#27272a;">
        ${bodyHtml}
      </td>
    </tr>
    <tr>
      <td style="background:#f9fafb;padding:18px 28px;border-top:1px solid #e4e4e7;font-size:12px;color:#71717a;">
        <strong>Douglas Oakports Ótica &amp; Oficina Especializada</strong><br>
        CNPJ: ${BUSINESS.cnpj} · ${BUSINESS.address.street} · ${BUSINESS.address.city} – ${BUSINESS.address.state}<br>
        WhatsApp: ${BUSINESS.phone} · <a href="${SITE_URL}" style="color:#dc2626;text-decoration:none;">Acessar loja</a>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function dispatchEmail(params: {
  toEmail: string;
  toName?: string | null;
  type: EmailType;
  subject: string;
  htmlBody: string;
  relatedCode?: string | null;
}): Promise<EmailLog> {
  const db = getDb();
  const smtp = getSmtpConfig();

  let status: EmailStatus = "caixa_saida_local";
  let providerInfo = "Caixa de Saída Local (SMTP não configurado)";

  if (smtp.host && smtp.user && smtp.pass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtp.host,
        port: smtp.port || 587,
        secure: smtp.port === 465,
        auth: { user: smtp.user, pass: smtp.pass },
      });
      const info = await transporter.sendMail({
        from: smtp.from,
        to: params.toName
          ? `"${params.toName}" <${params.toEmail}>`
          : params.toEmail,
        subject: params.subject,
        html: params.htmlBody,
      });
      status = "enviado_smtp";
      providerInfo = `SMTP ${smtp.host} (${info.messageId})`;
    } catch (err) {
      status = "erro";
      providerInfo =
        err instanceof Error ? `Erro SMTP: ${err.message}` : "Erro SMTP desconhecido";
    }
  }

  const id = newId("eml");
  db.prepare(
    `INSERT INTO email_logs (
      id, to_email, to_name, type, subject, html_body, status, provider_info, related_code
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    params.toEmail.trim().toLowerCase(),
    params.toName ?? null,
    params.type,
    params.subject,
    params.htmlBody,
    status,
    providerInfo,
    params.relatedCode ?? null,
  );

  const row = db.prepare("SELECT * FROM email_logs WHERE id = ?").get(id) as never;
  return mapEmailLogRow(row);
}

export async function testSmtpConnection(): Promise<{
  ok: boolean;
  message: string;
}> {
  const smtp = getSmtpConfig();
  if (!smtp.host || !smtp.user || !smtp.pass) {
    return {
      ok: false,
      message:
        "SMTP não preenchido. Os e-mails continuam funcionando normalmente via Caixa de Saída Local.",
    };
  }
  try {
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port || 587,
      secure: smtp.port === 465,
      auth: { user: smtp.user, pass: smtp.pass },
    });
    await transporter.verify();
    return { ok: true, message: `Conexão SMTP com ${smtp.host} validada!` };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Falha na verificação SMTP.",
    };
  }
}

export async function sendWelcomeEmail(params: {
  toEmail: string;
  toName?: string | null;
  couponCode?: string;
}) {
  const coupon = params.couponCode || "DOUGLAS10";
  const firstName = params.toName?.split(" ")[0] || "Cliente";
  const subject = `Bem-vindo à Douglas Oakports! Seu cupom ${coupon} (10% OFF)`;
  const htmlBody = wrapEmailLayout(
    "Bem-vindo à Douglas Oakports!",
    `<p>Olá, <strong>${escapeHtml(firstName)}</strong>!</p>
     <p>Seu cadastro foi confirmado com sucesso. Agora você faz parte da nossa lista VIP em Ribeirão Preto – SP e receberá lançamentos Oakley, Ray-Ban e condições exclusivas.</p>
     <div style="margin:20px 0;padding:18px;border-radius:12px;background:#fef2f2;border:1px dashed #dc2626;text-align:center;">
       <div style="font-size:12px;text-transform:uppercase;letter-spacing:2px;color:#991b1b;font-weight:700;">Cupom de Boas-Vindas (10% OFF)</div>
       <div style="margin-top:6px;font-family:monospace;font-size:26px;font-weight:800;color:#dc2626;">${escapeHtml(coupon)}</div>
     </div>
     <p style="text-align:center;margin-top:24px;">
       <a href="${SITE_URL}/loja" style="display:inline-block;background:#dc2626;color:#ffffff;padding:12px 28px;border-radius:999px;font-weight:700;text-decoration:none;">Explorar Catálogo</a>
     </p>`,
  );

  return dispatchEmail({
    toEmail: params.toEmail,
    toName: params.toName,
    type: "welcome",
    subject,
    htmlBody,
    relatedCode: coupon,
  });
}

export async function sendOrderConfirmedEmail(params: {
  order: Order;
  pixCopyPaste?: string | null;
}) {
  const { order, pixCopyPaste } = params;
  const firstName = order.customerName.split(" ")[0] || order.customerName;
  const arrivalText = order.estimatedDeliveryDate
    ? formatIsoDatePt(order.estimatedDeliveryDate)
    : "em até 2 dias úteis";

  const itemsRows = order.items
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 8px;border-bottom:1px solid #e4e4e7;">
          <strong>${escapeHtml(item.name)}</strong><br>
          <span style="font-size:12px;color:#71717a;">${escapeHtml(item.brand)} · Cor: ${escapeHtml(item.color)}</span>
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #e4e4e7;text-align:center;">${item.qty}x</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e4e4e7;text-align:right;font-weight:700;">${formatBRLServer(item.unitPrice * item.qty)}</td>
      </tr>`,
    )
    .join("");

  const paymentLine =
    order.paymentStatus === "aprovado"
      ? `<span style="color:#059669;font-weight:700;">Compra e pagamento confirmados com sucesso!</span>`
      : `<span>Pedido registrado! Conclua o pagamento (${escapeHtml(PAYMENT_METHOD_LABELS[order.paymentMethod] || order.paymentMethod)}) para postagem imediata.</span>`;

  const pixSection = pixCopyPaste
    ? `<div style="margin:18px 0;padding:14px;border-radius:10px;background:#f4f4f5;border:1px solid #d4d4d8;">
         <div style="font-size:12px;font-weight:700;color:#14161a;">Código PIX Copia e Cola:</div>
         <div style="margin-top:6px;font-family:monospace;font-size:11px;word-break:break-all;color:#52525b;">${escapeHtml(pixCopyPaste)}</div>
       </div>`
    : "";

  const subject = `Obrigado por comprar! Pedido ${order.code} confirmado — chegada prevista: ${arrivalText}`;
  const htmlBody = wrapEmailLayout(
    `Obrigado por comprar! Pedido ${order.code}`,
    `<p>Olá, <strong>${escapeHtml(firstName)}</strong>!</p>
     <p>${paymentLine}</p>
     <div style="margin:20px 0;padding:18px;border-radius:12px;background:#ecfdf5;border:1px solid #10b981;">
       <div style="font-size:11px;text-transform:uppercase;letter-spacing:1.5px;color:#047857;font-weight:700;">Previsão Exata de Chegada</div>
       <div style="margin-top:4px;font-size:18px;font-weight:800;color:#065f46;">${escapeHtml(arrivalText)}</div>
       <div style="margin-top:4px;font-size:12px;color:#047857;">
         Modalidade: ${escapeHtml(DELIVERY_TYPE_LABELS[order.deliveryType] || order.deliveryType)}
         ${order.shippingProvider ? ` · ${escapeHtml(order.shippingProvider)}` : ""}
       </div>
     </div>
     <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin:16px 0;">
       <thead>
         <tr style="background:#f4f4f5;font-size:12px;text-transform:uppercase;color:#71717a;">
           <th style="padding:8px;text-align:left;">Produto</th>
           <th style="padding:8px;text-align:center;">Qtd</th>
           <th style="padding:8px;text-align:right;">Subtotal</th>
         </tr>
       </thead>
       <tbody>${itemsRows}</tbody>
     </table>
     <p style="text-align:right;font-size:16px;">
       Frete: <strong>${order.shippingCost === 0 ? "Grátis" : formatBRLServer(order.shippingCost)}</strong><br>
       ${order.discount > 0 ? `Descontos: <strong style="color:#059669;">−${formatBRLServer(order.discount)}</strong><br>` : ""}
       Total do pedido: <strong style="color:#dc2626;font-size:20px;">${formatBRLServer(order.total)}</strong>
     </p>
     ${pixSection}
     <p style="text-align:center;margin-top:24px;">
       <a href="${SITE_URL}/rastrear?codigo=${encodeURIComponent(order.code)}" style="display:inline-block;background:#dc2626;color:#ffffff;padding:12px 26px;border-radius:999px;font-weight:700;text-decoration:none;margin-right:8px;">Rastrear Pedido</a>
       <a href="${SITE_URL}/conta" style="display:inline-block;background:#14161a;color:#ffffff;padding:12px 22px;border-radius:999px;font-weight:700;text-decoration:none;">Minha Conta</a>
     </p>`,
  );

  return dispatchEmail({
    toEmail: order.customerEmail,
    toName: order.customerName,
    type: "order_confirmed",
    subject,
    htmlBody,
    relatedCode: order.code,
  });
}

export async function sendOrderShippedEmail(order: Order) {
  const firstName = order.customerName.split(" ")[0] || order.customerName;
  const arrivalText = order.estimatedDeliveryDate
    ? formatIsoDatePt(order.estimatedDeliveryDate)
    : "nos próximos dias úteis";

  const subject = `Seu pedido ${order.code} foi postado! Rastreio ${order.trackingCode || ""}`.trim();
  const htmlBody = wrapEmailLayout(
    `Pedido ${order.code} a caminho!`,
    `<p>Olá, <strong>${escapeHtml(firstName)}</strong>!</p>
     <p>Boas notícias: seu pedido já foi postado e está a caminho de <strong>${escapeHtml(order.city || "")} – ${escapeHtml(order.state || "")}</strong>.</p>
     <div style="margin:18px 0;padding:16px;border-radius:12px;background:#f4f4f5;border:1px solid #d4d4d8;">
       <div><strong>Código de Rastreio Correios:</strong> <span style="font-family:monospace;color:#dc2626;font-size:16px;font-weight:800;">${escapeHtml(order.trackingCode || "Em atualização")}</span></div>
       <div style="margin-top:6px;"><strong>Previsão de entrega:</strong> ${escapeHtml(arrivalText)}</div>
     </div>
     <p style="text-align:center;margin-top:22px;">
       <a href="${SITE_URL}/rastrear?codigo=${encodeURIComponent(order.code)}" style="display:inline-block;background:#dc2626;color:#ffffff;padding:12px 28px;border-radius:999px;font-weight:700;text-decoration:none;">Acompanhar Entrega</a>
     </p>`,
  );

  return dispatchEmail({
    toEmail: order.customerEmail,
    toName: order.customerName,
    type: "order_shipped",
    subject,
    htmlBody,
    relatedCode: order.code,
  });
}

export async function sendAbandonedCartEmail(cart: AbandonedCart) {
  if (!cart.email) return null;
  const firstName = cart.customerName?.split(" ")[0] || "Cliente";
  const itemsList = cart.items
    .map(
      (i) =>
        `<li style="margin-bottom:6px;"><strong>${i.qty}x ${escapeHtml(i.name)}</strong> (${escapeHtml(i.color)}) — ${formatBRLServer(i.price * i.qty)}</li>`,
    )
    .join("");

  const subject = `${firstName}, seus óculos ainda estão no carrinho na Douglas Oakports`;
  const htmlBody = wrapEmailLayout(
    "Você deixou itens no seu carrinho",
    `<p>Olá, <strong>${escapeHtml(firstName)}</strong>!</p>
     <p>Notamos que você separou os itens abaixo em nossa loja e ainda não concluiu o pedido:</p>
     <ul style="padding-left:18px;margin:16px 0;">${itemsList}</ul>
     <p>Total dos itens: <strong>${formatBRLServer(cart.subtotal)}</strong></p>
     <div style="margin:18px 0;padding:14px;border-radius:10px;background:#fef2f2;border:1px dashed #dc2626;">
       Finalize com <strong>5% OFF no PIX</strong> ou aplique o cupom <strong style="font-family:monospace;color:#dc2626;">DOUGLAS10</strong> para garantir 10% de desconto!
     </div>
     <p style="text-align:center;margin-top:22px;">
       <a href="${SITE_URL}/carrinho" style="display:inline-block;background:#dc2626;color:#ffffff;padding:12px 28px;border-radius:999px;font-weight:700;text-decoration:none;">Voltar para o Carrinho</a>
     </p>`,
  );

  return dispatchEmail({
    toEmail: cart.email,
    toName: cart.customerName,
    type: "abandoned_cart",
    subject,
    htmlBody,
    relatedCode: cart.id,
  });
}

export function getOptedInRecipients(): Array<{ email: string; name: string | null }> {
  const db = getDb();
  const map = new Map<string, string | null>();

  const users = db
    .prepare("SELECT email, name, marketing_opt_in FROM users")
    .all() as Array<{ email: string; name: string; marketing_opt_in: number | null }>;
  for (const u of users) {
    if (u.marketing_opt_in === 0) continue;
    const key = u.email.trim().toLowerCase();
    if (key && key !== "admin@douglasoakports.com.br") {
      map.set(key, u.name);
    }
  }

  const leads = db
    .prepare("SELECT email FROM leads")
    .all() as Array<{ email: string }>;
  for (const l of leads) {
    const key = l.email.trim().toLowerCase();
    if (key && !map.has(key)) map.set(key, null);
  }

  const orderContacts = db
    .prepare("SELECT DISTINCT customer_email, customer_name FROM orders")
    .all() as Array<{ customer_email: string; customer_name: string }>;
  for (const o of orderContacts) {
    const key = o.customer_email.trim().toLowerCase();
    if (key && !map.has(key)) map.set(key, o.customer_name);
  }

  return Array.from(map.entries()).map(([email, name]) => ({ email, name }));
}

export async function sendPromoCampaignToAll(params: {
  title: string;
  subject: string;
  headline: string;
  bodyText: string;
  couponCode?: string | null;
  triggerType?: "manual" | "auto_coupon" | "auto_promo";
}) {
  const db = getDb();
  const recipients = getOptedInRecipients();
  const couponBlock = params.couponCode
    ? `<div style="margin:20px 0;padding:18px;border-radius:12px;background:#fef2f2;border:1px dashed #dc2626;text-align:center;">
         <div style="font-size:11px;text-transform:uppercase;letter-spacing:2px;color:#991b1b;font-weight:700;">Use o Cupom Exclusivo</div>
         <div style="margin-top:6px;font-family:monospace;font-size:24px;font-weight:800;color:#dc2626;">${escapeHtml(params.couponCode)}</div>
       </div>`
    : "";

  for (const rec of recipients) {
    const greeting = rec.name ? `Olá, <strong>${escapeHtml(rec.name.split(" ")[0])}</strong>!` : "Olá!";
    const htmlBody = wrapEmailLayout(
      params.headline,
      `<p>${greeting}</p>
       <p>${escapeHtml(params.bodyText).replace(/\n/g, "<br>")}</p>
       ${couponBlock}
       <p style="text-align:center;margin-top:24px;">
         <a href="${SITE_URL}/loja" style="display:inline-block;background:#dc2626;color:#ffffff;padding:12px 28px;border-radius:999px;font-weight:700;text-decoration:none;">Aproveitar Promoção Agora</a>
       </p>`,
    );

    await dispatchEmail({
      toEmail: rec.email,
      toName: rec.name,
      type: "promo_campaign",
      subject: params.subject,
      htmlBody,
      relatedCode: params.couponCode || null,
    });
  }

  const campaignId = newId("cmp");
  db.prepare(
    `INSERT INTO marketing_campaigns (
      id, title, subject, headline, body_text, coupon_code, recipients_count, trigger_type, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'enviada')`,
  ).run(
    campaignId,
    params.title,
    params.subject,
    params.headline,
    params.bodyText,
    params.couponCode ?? null,
    recipients.length,
    params.triggerType ?? "manual",
  );

  return {
    campaignId,
    recipientsCount: recipients.length,
  };
}
