import crypto from "node:crypto";
import { deleteCookie, getCookie, setCookie } from "@tanstack/react-start/server";
import type { SessionUser, UserRole } from "@/lib/types";
import { getDb, getSetting, setSettings } from "./db.server";

export const SESSION_COOKIE = "do_session";
const SESSION_TTL_DAYS = 14;

export type UserRow = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  cpf: string | null;
  role: string;
  default_cep: string | null;
  default_address: string | null;
  marketing_opt_in: number | null;
};

export function mapUserRow(row: UserRow): SessionUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    cpf: row.cpf ?? null,
    role: (row.role === "admin" ? "admin" : "customer") as UserRole,
    defaultCep: row.default_cep,
    defaultAddress: row.default_address,
    marketingOptIn: row.marketing_opt_in == null ? true : Boolean(row.marketing_opt_in),
  };
}

export function createSession(userId: string): string {
  const db = getDb();
  const token = crypto.randomBytes(32).toString("hex");
  const expires = new Date(
    Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString();

  db.prepare("DELETE FROM sessions WHERE expires_at < datetime('now')").run();
  db.prepare(
    "INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)",
  ).run(token, userId, expires);

  setCookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_DAYS * 24 * 60 * 60,
    secure: process.env.NODE_ENV === "production",
  });

  return token;
}

export function destroySession() {
  try {
    const token = getCookie(SESSION_COOKIE);
    if (token) {
      const db = getDb();
      db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
    }
  } catch {
    // ignore if no active request context
  }
  try {
    deleteCookie(SESSION_COOKIE, { path: "/" });
  } catch {
    // ignore
  }
}

export function getSessionUser(): SessionUser | null {
  let token: string | undefined;
  try {
    token = getCookie(SESSION_COOKIE);
  } catch {
    return null;
  }
  if (!token) return null;

  const db = getDb();
  const row = db
    .prepare(
      `
      SELECT u.id, u.name, u.email, u.phone, u.cpf, u.role, u.default_cep, u.default_address, u.marketing_opt_in, s.expires_at
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token = ?
      LIMIT 1
    `,
    )
    .get(token) as (UserRow & { expires_at: string }) | undefined;

  if (!row) return null;

  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
    return null;
  }

  return mapUserRow(row);
}

export function destroyAllUserSessions(userId: string, exceptToken?: string): void {
  const db = getDb();
  if (exceptToken) {
    db.prepare("DELETE FROM sessions WHERE user_id = ? AND token != ?").run(
      userId,
      exceptToken,
    );
  } else {
    db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
  }
}

export function getOrderHmacSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  const stored = getSetting("order_hmac_secret", "");
  if (stored && stored.length >= 32) {
    return stored;
  }
  const generated = crypto.randomBytes(32).toString("hex");
  setSettings({ order_hmac_secret: generated });
  return generated;
}

export function signOrderAccessToken(orderId: string, orderCode: string): string {
  const payload = `${orderId}:${orderCode.trim().toUpperCase()}`;
  return crypto
    .createHmac("sha256", getOrderHmacSecret())
    .update(payload)
    .digest("hex");
}

export function verifyOrderAccessToken(
  orderId: string,
  orderCode: string,
  token?: string | null,
): boolean {
  if (!token || typeof token !== "string") return false;
  const expected = signOrderAccessToken(orderId, orderCode);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(token.trim(), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function requireAuthUser(): SessionUser {
  const user = getSessionUser();
  if (!user) {
    throw new Error("Autenticação necessária. Faça login para continuar.");
  }
  return user;
}

export function requireAdminUser(): SessionUser {
  const user = requireAuthUser();
  if (user.role !== "admin") {
    throw new Error("Acesso restrito ao administrador da loja.");
  }
  return user;
}
