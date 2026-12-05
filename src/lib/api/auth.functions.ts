import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const getCurrentUserFn = createServerFn({ method: "GET" }).handler(
  async () => {
    const { getSessionUser } = await import("@/server/auth.server");
    const { ensureAutomationScheduler } = await import(
      "@/server/automation.server"
    );
    ensureAutomationScheduler();
    return getSessionUser();
  },
);

export const registerFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      name: z.string().trim().min(2, "Informe seu nome completo").max(120),
      email: z.string().trim().email("Informe um e-mail válido").max(160),
      phone: z.string().trim().max(30).optional(),
      cpf: z.string().trim().max(20).optional(),
      defaultCep: z.string().trim().max(12).optional(),
      defaultAddress: z.string().trim().max(240).optional(),
      marketingOptIn: z.boolean().default(true),
      password: z
        .string()
        .min(6, "A senha deve ter ao menos 6 caracteres")
        .max(128, "A senha deve ter no máximo 128 caracteres"),
    }),
  )
  .handler(async ({ data }) => {
    const { getDb, hashPassword } = await import("@/server/db.server");
    const { createSession, mapUserRow } = await import("@/server/auth.server");
    const { sendWelcomeEmail } = await import("@/server/email.server");
    const { newId } = await import("@/server/mappers.server");
    const { checkRateLimit, recordRateLimitHit } = await import(
      "@/server/rate-limit.server"
    );

    const db = getDb();
    const emailLower = data.email.trim().toLowerCase();
    const WINDOW_15M = 15 * 60 * 1000;
    const globalCheck = checkRateLimit("register:global", 15, WINDOW_15M);
    const emailCheck = checkRateLimit(`register:${emailLower}`, 5, WINDOW_15M);
    if (!globalCheck.allowed || !emailCheck.allowed) {
      throw new Error(
        "Muitas tentativas de cadastro em sequência. Aguarde alguns minutos e tente novamente.",
      );
    }
    recordRateLimitHit("register:global", WINDOW_15M);
    recordRateLimitHit(`register:${emailLower}`, WINDOW_15M);
    const existing = db
      .prepare("SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1")
      .get(emailLower);

    if (existing) {
      throw new Error("Já existe uma conta cadastrada com este e-mail.");
    }

    const id = newId("usr");
    db.prepare(
      `INSERT INTO users (
        id, name, email, phone, cpf, password_hash, role, default_cep, default_address, marketing_opt_in
      ) VALUES (?, ?, ?, ?, ?, ?, 'customer', ?, ?, ?)`,
    ).run(
      id,
      data.name.trim(),
      emailLower,
      data.phone?.trim() || null,
      data.cpf?.trim() || null,
      hashPassword(data.password),
      data.defaultCep?.trim() || null,
      data.defaultAddress?.trim() || null,
      data.marketingOptIn ? 1 : 0,
    );

    createSession(id);

    try {
      await sendWelcomeEmail({
        toEmail: emailLower,
        toName: data.name.trim(),
        couponCode: "DOUGLAS10",
      });
    } catch {
      // email log failure shouldn't block registration
    }

    const userRow = db
      .prepare(
        "SELECT id, name, email, phone, cpf, role, default_cep, default_address, marketing_opt_in FROM users WHERE id = ?",
      )
      .get(id) as never;

    return mapUserRow(userRow);
  });

const DUMMY_SCRYPT_HASH =
  "0123456789abcdef0123456789abcdef:" + "0".repeat(128);

export const loginFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      email: z.string().trim().email("Informe um e-mail válido").max(160),
      password: z.string().min(1, "Informe sua senha").max(128),
    }),
  )
  .handler(async ({ data }) => {
    const { getDb, verifyPassword } = await import("@/server/db.server");
    const { createSession, mapUserRow } = await import("@/server/auth.server");
    const { clearRateLimit, checkRateLimit, recordRateLimitHit } = await import(
      "@/server/rate-limit.server"
    );

    const emailLower = data.email.trim().toLowerCase();
    const failKey = `login-fail:${emailLower}`;
    const WINDOW_15M = 15 * 60 * 1000;
    const rl = checkRateLimit(failKey, 8, WINDOW_15M);
    if (!rl.allowed) {
      throw new Error(
        "Muitas tentativas incorretas. Aguarde alguns minutos e tente novamente.",
      );
    }

    const db = getDb();
    const row = db
      .prepare("SELECT * FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1")
      .get(emailLower) as
      | (Parameters<typeof mapUserRow>[0] & { password_hash: string })
      | undefined;

    if (!row) {
      // Equalize scrypt work factor to prevent timing-based account enumeration
      verifyPassword(data.password, DUMMY_SCRYPT_HASH);
      recordRateLimitHit(failKey, WINDOW_15M);
      throw new Error("E-mail ou senha incorretos.");
    }

    if (!verifyPassword(data.password, row.password_hash)) {
      recordRateLimitHit(failKey, WINDOW_15M);
      throw new Error("E-mail ou senha incorretos.");
    }

    clearRateLimit(failKey);
    createSession(row.id);
    return mapUserRow(row);
  });

export const changePasswordFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      currentPassword: z.string().min(1, "Informe sua senha atual").max(128),
      newPassword: z
        .string()
        .min(6, "A nova senha deve ter ao menos 6 caracteres")
        .max(128, "A senha deve ter no máximo 128 caracteres"),
    }),
  )
  .handler(async ({ data }) => {
    const { getDb, hashPassword, verifyPassword } = await import(
      "@/server/db.server"
    );
    const {
      createSession,
      destroyAllUserSessions,
      requireAuthUser,
    } = await import("@/server/auth.server");

    const user = requireAuthUser();
    const db = getDb();
    const row = db
      .prepare("SELECT id, password_hash FROM users WHERE id = ? LIMIT 1")
      .get(user.id) as { id: string; password_hash: string } | undefined;

    if (!row || !verifyPassword(data.currentPassword, row.password_hash)) {
      throw new Error("A senha atual informada está incorreta.");
    }

    db.prepare(
      "UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?",
    ).run(hashPassword(data.newPassword), user.id);

    destroyAllUserSessions(user.id);
    createSession(user.id);

    return { ok: true };
  });

export const logoutFn = createServerFn({ method: "POST" }).handler(async () => {
  const { destroySession } = await import("@/server/auth.server");
  destroySession();
  return { ok: true };
});

export const updateProfileFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      name: z.string().trim().min(2, "Informe seu nome").max(120),
      phone: z.string().trim().max(30).optional(),
      cpf: z.string().trim().max(20).optional(),
      defaultCep: z.string().trim().max(12).optional(),
      defaultAddress: z.string().trim().max(240).optional(),
      marketingOptIn: z.boolean().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { getDb } = await import("@/server/db.server");
    const { mapUserRow, requireAuthUser } = await import("@/server/auth.server");

    const user = requireAuthUser();
    const db = getDb();
    db.prepare(
      `UPDATE users
       SET name = ?,
           phone = ?,
           cpf = ?,
           default_cep = ?,
           default_address = ?,
           marketing_opt_in = COALESCE(?, marketing_opt_in),
           updated_at = datetime('now')
       WHERE id = ?`,
    ).run(
      data.name.trim(),
      data.phone?.trim() || null,
      data.cpf?.trim() || null,
      data.defaultCep?.trim() || null,
      data.defaultAddress?.trim() || null,
      data.marketingOptIn === undefined ? null : data.marketingOptIn ? 1 : 0,
      user.id,
    );

    const row = db
      .prepare(
        "SELECT id, name, email, phone, cpf, role, default_cep, default_address, marketing_opt_in FROM users WHERE id = ?",
      )
      .get(user.id) as never;
    return mapUserRow(row);
  });
