import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const getCurrentUserFn = createServerFn({ method: "GET" }).handler(
  async () => {
    const { getSessionUser } = await import("@/server/auth.server");
    return getSessionUser();
  },
);

export const registerFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      name: z.string().trim().min(2, "Informe seu nome completo"),
      email: z.string().trim().email("Informe um e-mail válido"),
      phone: z.string().trim().optional(),
      password: z.string().min(6, "A senha deve ter ao menos 6 caracteres"),
    }),
  )
  .handler(async ({ data }) => {
    const { getDb, hashPassword } = await import("@/server/db.server");
    const { createSession, getSessionUser } = await import("@/server/auth.server");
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
      `INSERT INTO users (id, name, email, phone, password_hash, role)
       VALUES (?, ?, ?, ?, ?, 'customer')`,
    ).run(id, data.name.trim(), emailLower, data.phone?.trim() || null, hashPassword(data.password));

    createSession(id);
    const user = db
      .prepare(
        "SELECT id, name, email, phone, role, default_cep, default_address FROM users WHERE id = ?",
      )
      .get(id) as {
      id: string;
      name: string;
      email: string;
      phone: string | null;
      role: string;
      default_cep: string | null;
      default_address: string | null;
    };

    return (
      getSessionUser() ?? {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: "customer" as const,
        defaultCep: user.default_cep,
        defaultAddress: user.default_address,
      }
    );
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
    const { createSession } = await import("@/server/auth.server");

    const db = getDb();
    const row = db
      .prepare("SELECT * FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1")
      .get(data.email.trim()) as
      | {
          id: string;
          name: string;
          email: string;
          phone: string | null;
          password_hash: string;
          role: string;
          default_cep: string | null;
          default_address: string | null;
        }
      | undefined;

    if (!row || !verifyPassword(data.password, row.password_hash)) {
      throw new Error("E-mail ou senha incorretos.");
    }

    createSession(row.id);

    return {
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      role: (row.role === "admin" ? "admin" : "customer") as "admin" | "customer",
      defaultCep: row.default_cep,
      defaultAddress: row.default_address,
    };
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
      defaultCep: z.string().trim().optional(),
      defaultAddress: z.string().trim().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { getDb } = await import("@/server/db.server");
    const { requireAuthUser } = await import("@/server/auth.server");

    const user = requireAuthUser();
    const db = getDb();
    db.prepare(
      `UPDATE users
       SET name = ?, phone = ?, default_cep = ?, default_address = ?, updated_at = datetime('now')
       WHERE id = ?`,
    ).run(
      data.name.trim(),
      data.phone?.trim() || null,
      data.defaultCep?.trim() || null,
      data.defaultAddress?.trim() || null,
      user.id,
    );

    return {
      ...user,
      name: data.name.trim(),
      phone: data.phone?.trim() || null,
      defaultCep: data.defaultCep?.trim() || null,
      defaultAddress: data.defaultAddress?.trim() || null,
    };
  });
