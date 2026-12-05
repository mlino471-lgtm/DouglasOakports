import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { PIX_DISCOUNT_RATE } from "@/lib/site";
import type { OrderItem, TrackingResult } from "@/lib/types";

export const calculateShippingFn = createServerFn({ method: "GET" })
  .inputValidator(
    z.object({
      cep: z.string().min(8),
      subtotal: z.number().min(0).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { lookupShippingByCep } = await import("@/server/mappers.server");
    return lookupShippingByCep(data.cep, data.subtotal ?? 0);
  });

export const validateCouponFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      code: z.string().trim().min(2),
      subtotal: z.number().min(0),
    }),
  )
  .handler(async ({ data }) => {
    const { getDb } = await import("@/server/db.server");
    const { mapCouponRow } = await import("@/server/mappers.server");

    const db = getDb();
    const row = db
      .prepare("SELECT * FROM coupons WHERE UPPER(code) = UPPER(?) LIMIT 1")
      .get(data.code.trim()) as never;

    if (!row) {
      throw new Error("Cupom não encontrado.");
    }
    const coupon = mapCouponRow(row);
    if (!coupon.active) {
      throw new Error("Este cupom não está mais ativo.");
    }
    if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
      throw new Error("Este cupom expirou.");
    }
    if (coupon.maxUses != null && coupon.uses >= coupon.maxUses) {
      throw new Error("Este cupom atingiu o limite máximo de usos.");
    }
    if (data.subtotal < coupon.minOrder) {
      throw new Error(
        `Cupom válido para pedidos a partir de R$ ${coupon.minOrder.toFixed(2).replace(".", ",")}.`,
      );
    }

    const discount =
      coupon.type === "percent"
        ? Math.round(data.subtotal * (coupon.value / 100) * 100) / 100
        : Math.min(data.subtotal, coupon.value);

    return {
      coupon,
      discount,
    };
  });

export const createOrderFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      customerName: z.string().trim().min(2, "Informe seu nome completo"),
      customerEmail: z.string().trim().email("Informe um e-mail válido"),
      customerPhone: z.string().trim().min(8, "Informe seu WhatsApp para contato"),
      customerCpf: z.string().trim().optional(),
      deliveryType: z.enum([
        "retirada_rp",
        "motoboy_rp",
        "correios_pac",
        "correios_sedex",
      ]),
      cep: z.string().trim().optional(),
      address: z.string().trim().optional(),
      city: z.string().trim().optional(),
      state: z.string().trim().optional(),
      paymentMethod: z.enum(["pix", "cartao_credito", "boleto", "whatsapp"]),
      couponCode: z.string().trim().optional(),
      notes: z.string().trim().optional(),
      items: z
        .array(
          z.object({
            productId: z.string().min(1),
            color: z.string().min(1),
            qty: z.number().int().min(1).max(20),
          }),
        )
        .min(1, "O carrinho está vazio"),
    }),
  )
  .handler(async ({ data }) => {
    const { getDb } = await import("@/server/db.server");
    const { getSessionUser } = await import("@/server/auth.server");
    const {
      generateProtocolCode,
      lookupShippingByCep,
      mapCouponRow,
      mapOrderRow,
      mapProductRow,
      newId,
    } = await import("@/server/mappers.server");

    const db = getDb();
    const sessionUser = getSessionUser();

    if (data.deliveryType !== "retirada_rp") {
      if (!data.cep || data.cep.replace(/\D/g, "").length !== 8) {
        throw new Error("Informe um CEP válido para calcular a entrega.");
      }
      if (!data.address || data.address.trim().length < 5) {
        throw new Error("Informe o endereço completo para entrega.");
      }
    }

    const resolvedItems: OrderItem[] = [];
    let subtotal = 0;

    for (const reqItem of data.items) {
      const prodRow = db
        .prepare("SELECT * FROM products WHERE id = ? AND active = 1 LIMIT 1")
        .get(reqItem.productId) as never;
      if (!prodRow) {
        throw new Error(`Produto não disponível (${reqItem.productId}).`);
      }
      const prod = mapProductRow(prodRow);
      if (prod.stock < reqItem.qty) {
        throw new Error(
          `Estoque insuficiente para ${prod.name}. Disponível: ${prod.stock}.`,
        );
      }
      subtotal += prod.price * reqItem.qty;
      resolvedItems.push({
        productId: prod.id,
        slug: prod.slug,
        name: prod.name,
        brand: prod.brand,
        color: reqItem.color,
        qty: reqItem.qty,
        unitPrice: prod.price,
        imageUrl: prod.imageUrl,
      });
    }

    subtotal = Math.round(subtotal * 100) / 100;

    let discount = 0;
    let appliedCouponCode: string | null = null;

    if (data.couponCode && data.couponCode.trim()) {
      const couponRow = db
        .prepare("SELECT * FROM coupons WHERE UPPER(code) = UPPER(?) LIMIT 1")
        .get(data.couponCode.trim()) as never;
      if (!couponRow) {
        throw new Error("Cupom informado não é válido.");
      }
      const coupon = mapCouponRow(couponRow);
      if (
        !coupon.active ||
        (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) ||
        (coupon.maxUses != null && coupon.uses >= coupon.maxUses) ||
        subtotal < coupon.minOrder
      ) {
        throw new Error("Cupom não aplicável para este pedido.");
      }
      appliedCouponCode = coupon.code;
      discount =
        coupon.type === "percent"
          ? Math.round(subtotal * (coupon.value / 100) * 100) / 100
          : Math.min(subtotal, coupon.value);
    }

    if (data.paymentMethod === "pix") {
      const baseAfterCoupon = Math.max(0, subtotal - discount);
      const pixDiscount =
        Math.round(baseAfterCoupon * PIX_DISCOUNT_RATE * 100) / 100;
      discount = Math.round((discount + pixDiscount) * 100) / 100;
    }

    let shippingCost = 0;
    let resolvedCity = data.city || "Ribeirão Preto";
    let resolvedState = data.state || "SP";

    if (data.deliveryType !== "retirada_rp" && data.cep) {
      const shipInfo = await lookupShippingByCep(data.cep, subtotal);
      const chosen = shipInfo.options.find((o) => o.id === data.deliveryType);
      if (!chosen) {
        throw new Error("Modalidade de entrega indisponível para o CEP informado.");
      }
      shippingCost = chosen.price;
      resolvedCity = data.city?.trim() || shipInfo.city;
      resolvedState = data.state?.trim() || shipInfo.state;
    }

    const total = Math.max(0, Math.round((subtotal - discount + shippingCost) * 100) / 100);

    const orderId = newId("ord");
    let orderCode = generateProtocolCode("PED");
    while (db.prepare("SELECT 1 FROM orders WHERE code = ?").get(orderCode)) {
      orderCode = generateProtocolCode("PED");
    }

    db.exec("BEGIN");
    try {
      for (const item of resolvedItems) {
        const res = db
          .prepare(
            "UPDATE products SET stock = stock - ?, updated_at = datetime('now') WHERE id = ? AND stock >= ?",
          )
          .run(item.qty, item.productId, item.qty);
        if (res.changes === 0) {
          throw new Error(`Estoque esgotado durante a finalização: ${item.name}`);
        }
      }

      if (appliedCouponCode) {
        db.prepare("UPDATE coupons SET uses = uses + 1 WHERE code = ?").run(
          appliedCouponCode,
        );
      }

      db.prepare(
        `INSERT INTO orders (
          id, code, user_id, customer_name, customer_email, customer_phone, customer_cpf,
          delivery_type, cep, address, city, state, payment_method, coupon_code,
          subtotal, discount, shipping_cost, total, status, notes, items_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pendente', ?, ?)`,
      ).run(
        orderId,
        orderCode,
        sessionUser?.id ?? null,
        data.customerName,
        data.customerEmail,
        data.customerPhone,
        data.customerCpf || null,
        data.deliveryType,
        data.cep || null,
        data.address ||
          (data.deliveryType === "retirada_rp"
            ? "Retirada na Oficina — Rua Álvares Cabral, 642, Centro"
            : null),
        resolvedCity,
        resolvedState,
        data.paymentMethod,
        appliedCouponCode,
        subtotal,
        discount,
        shippingCost,
        total,
        data.notes || null,
        JSON.stringify(resolvedItems),
      );
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    const inserted = db
      .prepare("SELECT * FROM orders WHERE id = ?")
      .get(orderId) as never;
    const order = mapOrderRow(inserted);

    const pixCopyPaste =
      data.paymentMethod === "pix"
        ? `00020126580014BR.GOV.BCB.PIX0130contato@douglasoakports.com.br5204000053039865406${total.toFixed(2)}5802BR5916DOUGLAS OAKPORTS6014RIBEIRAO PRETO62180514${order.code}6304A1B2`
        : null;

    return { order, pixCopyPaste };
  });

export const trackCodeFn = createServerFn({ method: "GET" })
  .inputValidator(z.object({ code: z.string().trim().min(3) }))
  .handler(async ({ data }): Promise<TrackingResult | null> => {
    const { getDb } = await import("@/server/db.server");
    const { mapOrderRow, mapRepairRow } = await import("@/server/mappers.server");

    const db = getDb();
    const normalized = data.code.trim().toUpperCase();

    if (normalized.startsWith("OS-")) {
      const row = db
        .prepare("SELECT * FROM repair_orders WHERE UPPER(code) = ? LIMIT 1")
        .get(normalized) as never;
      if (!row) return null;
      const r = mapRepairRow(row);
      return {
        kind: "repair",
        code: r.code,
        status: r.status,
        customerFirstName: r.customerName.split(" ")[0] || r.customerName,
        brand: r.brand,
        modelRef: r.modelRef,
        services: r.services,
        deliveryMode: r.deliveryMode,
        estimatedMin: r.estimatedMin,
        estimatedMax: r.estimatedMax,
        quotedPrice: r.quotedPrice,
        technicianNotes: r.technicianNotes,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      };
    }

    const orderRow = db
      .prepare("SELECT * FROM orders WHERE UPPER(code) = ? LIMIT 1")
      .get(normalized) as never;
    if (orderRow) {
      const o = mapOrderRow(orderRow);
      return {
        kind: "order",
        code: o.code,
        status: o.status,
        customerFirstName: o.customerName.split(" ")[0] || o.customerName,
        city: o.city,
        state: o.state,
        deliveryType: o.deliveryType,
        paymentMethod: o.paymentMethod,
        total: o.total,
        trackingCode: o.trackingCode,
        items: o.items.map((i) => ({
          name: i.name,
          color: i.color,
          qty: i.qty,
          unitPrice: i.unitPrice,
        })),
        createdAt: o.createdAt,
        updatedAt: o.updatedAt,
      };
    }

    const fallbackRepairRow = db
      .prepare("SELECT * FROM repair_orders WHERE UPPER(code) = ? LIMIT 1")
      .get(normalized) as never;
    if (!fallbackRepairRow) return null;
    const r = mapRepairRow(fallbackRepairRow);
    return {
      kind: "repair",
      code: r.code,
      status: r.status,
      customerFirstName: r.customerName.split(" ")[0] || r.customerName,
      brand: r.brand,
      modelRef: r.modelRef,
      services: r.services,
      deliveryMode: r.deliveryMode,
      estimatedMin: r.estimatedMin,
      estimatedMax: r.estimatedMax,
      quotedPrice: r.quotedPrice,
      technicianNotes: r.technicianNotes,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    };
  });

export const listMyOrdersFn = createServerFn({ method: "GET" }).handler(async () => {
  const { getDb } = await import("@/server/db.server");
  const { requireAuthUser } = await import("@/server/auth.server");
  const { mapOrderRow, mapRepairRow } = await import("@/server/mappers.server");

  const user = requireAuthUser();
  const db = getDb();

  const orderRows = db
    .prepare(
      "SELECT * FROM orders WHERE user_id = ? OR LOWER(customer_email) = LOWER(?) ORDER BY created_at DESC",
    )
    .all(user.id, user.email) as never[];

  const repairRows = db
    .prepare(
      "SELECT * FROM repair_orders WHERE user_id = ? OR LOWER(COALESCE(customer_email, '')) = LOWER(?) ORDER BY created_at DESC",
    )
    .all(user.id, user.email) as never[];

  return {
    orders: orderRows.map(mapOrderRow),
    repairs: repairRows.map(mapRepairRow),
  };
});
