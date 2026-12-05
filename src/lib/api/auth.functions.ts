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
      name: z.string().trim().min(2, "Informe seu nome completo"),
      email: z.string().trim().email("Informe um e-mail válido"),
      phone: z.string().trim().optional(),
      cpf: z.string().trim().optional(),
      defaultCep: z.string().trim().optional(),
      defaultAddress: z.string().trim().optional(),
      marketingOptIn: z.boolean().default(true),
      password: z.string().min(6, "A senha deve ter ao menos 6 caracteres"),
    }),
  )
  .handler(async ({ data }) => {
    const { getDb, hashPassword } = await import("@/server/db.server");
    const { createSession, mapUserRow } = await import("@/server/auth.server");
    const { sendWelcomeEmail } = await import("@/server/email.server");
    const { newId } = await import("@/server/mappers.server");

    const db = getDb();
    const emailLower = data.email.trim().toLowerCase();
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

export const loginFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      email: z.string().trim().email("Informe um e-mail válido"),
      password: z.string().min(1, "Informe sua senha"),
    }),
  )
  .handler(async ({ data }) => {
    const { getDb, verifyPassword } = await import("@/server/db.server");
    const { createSession, mapUserRow } = await import("@/server/auth.server");

    const db = getDb();
    const row = db
      .prepare("SELECT * FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1")
      .get(data.email.trim()) as
      | (Parameters<typeof mapUserRow>[0] & { password_hash: string })
      | undefined;

    if (!row || !verifyPassword(data.password, row.password_hash)) {
      throw new Error("E-mail ou senha incorretos.");
    }

    createSession(row.id);
    return mapUserRow(row);
  });

export const logoutFn = createServerFn({ method: "POST" }).handler(async () => {
  const { destroySession } = await import("@/server/auth.server");
  destroySession();
  return { ok: true };
});

export const updateProfileFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      name: z.string().trim().min(2, "Informe seu nome"),
      phone: z.string().trim().optional(),
      cpf: z.string().trim().optional(),
      defaultCep: z.string().trim().optional(),
      defaultAddress: z.string().trim().optional(),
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
