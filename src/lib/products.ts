import { INSTALLMENTS_MAX, PIX_DISCOUNT_RATE } from "./site";
import type { Product } from "./types";

export type { Product };

export function formatBRL(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function calcPixPrice(price: number) {
  return Math.round(price * (1 - PIX_DISCOUNT_RATE) * 100) / 100;
}

export function calcInstallment(price: number, count = INSTALLMENTS_MAX) {
  return price / count;
}

export function whatsappUrl(message: string) {
  return `https://wa.me/5516993862154?text=${encodeURIComponent(message)}`;
}
