import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const subscribeLeadFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      email: z.string().trim().email("Informe um e-mail válido").max(160),
      source: z.enum(["newsletter", "exit_intent"]).default("newsletter"),
    }),
  )
  .handler(async ({ data }) => {
    const { getDb } = await import("@/server/db.server");
    const { sendWelcomeEmail } = await import("@/server/email.server");
    const { newId } = await import("@/server/mappers.server");
    const { checkRateLimit, recordRateLimitHit } = await import(
      "@/server/rate-limit.server"
    );

    const db = getDb();
    const emailLower = data.email.trim().toLowerCase();
    const WINDOW_15M = 15 * 60 * 1000;
    const rl = checkRateLimit(`lead:${emailLower}`, 10, WINDOW_15M);
    if (!rl.allowed) {
      throw new Error("Muitas tentativas seguidas. Tente novamente em instantes.");
    }
    recordRateLimitHit(`lead:${emailLower}`, WINDOW_15M);
    const existing = db
      .prepare("SELECT id, coupon_code FROM leads WHERE LOWER(email) = ? LIMIT 1")
      .get(emailLower) as { id: string; coupon_code: string | null } | undefined;

    if (existing) {
      return {
        alreadySubscribed: true,
        couponCode: existing.coupon_code || "DOUGLAS10",
      };
    }

    const id = newId("lead");
    const couponCode = "DOUGLAS10";
    db.prepare(
      "INSERT INTO leads (id, email, source, coupon_code) VALUES (?, ?, ?, ?)",
    ).run(id, emailLower, data.source, couponCode);

    try {
      await sendWelcomeEmail({
        toEmail: emailLower,
        toName: null,
        couponCode,
      });
    } catch {
      // ignore email errors
    }

    return {
      alreadySubscribed: false,
      couponCode,
    };
  });

export const submitContactFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      name: z.string().trim().min(2, "Informe seu nome").max(120),
      email: z.string().trim().email("Informe um e-mail válido").max(160),
      phone: z.string().trim().max(30).optional(),
      subject: z.string().trim().min(2).max(150).default("Atendimento geral"),
      message: z.string().trim().min(5, "Escreva sua mensagem").max(1500),
    }),
  )
  .handler(async ({ data }) => {
    const { getDb } = await import("@/server/db.server");
    const { newId } = await import("@/server/mappers.server");
    const { checkRateLimit, recordRateLimitHit } = await import(
      "@/server/rate-limit.server"
    );

    const emailLower = data.email.trim().toLowerCase();
    const WINDOW_15M = 15 * 60 * 1000;
    const rl = checkRateLimit(`contact:${emailLower}`, 10, WINDOW_15M);
    if (!rl.allowed) {
      throw new Error("Muitas mensagens enviadas recentemente. Aguarde alguns minutos.");
    }
    recordRateLimitHit(`contact:${emailLower}`, WINDOW_15M);

    const db = getDb();
    const id = newId("msg");
    db.prepare(
      `INSERT INTO contact_messages (id, name, email, phone, subject, message, status)
       VALUES (?, ?, ?, ?, ?, ?, 'novo')`,
    ).run(
      id,
      data.name.trim(),
      data.email.trim(),
      data.phone?.trim() || null,
      data.subject.trim(),
      data.message.trim(),
    );

    return { ticketId: id.toUpperCase() };
  });
