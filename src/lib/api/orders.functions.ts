import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { DELIVERY_TYPE_LABELS, PIX_DISCOUNT_RATE } from "@/lib/site";
import type { OrderItem, TrackingResult } from "@/lib/types";

export const calculateShippingFn = createServerFn({ method: "GET" })
  .inputValidator(
    z.object({
      cep: z.string().min(8),
      subtotal: z.number().min(0).optional(),
      weightGramsOverride: z.number().min(100).optional(),
      items: z
        .array(
          z.object({
            category: z.string().optional(),
            qty: z.number().int().min(1),
          }),
        )
        .optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { calculateCorreiosShipping } = await import(
      "@/server/correios.server"
    );
    return calculateCorreiosShipping({
      cep: data.cep,
      subtotal: data.subtotal ?? 0,
      items: data.items,
      weightGramsOverride: data.weightGramsOverride,
    });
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
      customerName: z.string().trim().min(2, "Informe seu nome completo").max(120),
      customerEmail: z.string().trim().email("Informe um e-mail válido").max(160),
      customerPhone: z.string().trim().min(8, "Informe seu WhatsApp para contato").max(30),
      customerCpf: z.string().trim().max(20).optional(),
      deliveryType: z.enum([
        "retirada_rp",
        "motoboy_rp",
        "correios_pac",
        "correios_sedex",
      ]),
      cep: z.string().trim().max(12).optional(),
      address: z.string().trim().max(240).optional(),
      city: z.string().trim().max(80).optional(),
      state: z.string().trim().max(8).optional(),
      paymentMethod: z.enum([
        "infinitepay_pix",
        "infinitepay_cartao",
        "pix",
        "cartao_credito",
        "boleto",
        "whatsapp",
      ]),
      installments: z.number().int().min(1).max(12).default(1),
      cardLast4: z.string().trim().max(4).optional(),
      cardBrand: z.string().trim().max(30).optional(),
      couponCode: z.string().trim().max(32).optional(),
      notes: z.string().trim().max(600).optional(),
      createAccount: z.boolean().optional(),
      accountPassword: z.string().max(128).optional(),
      sessionKey: z.string().max(100).optional(),
      items: z
        .array(
          z.object({
            productId: z.string().min(1).max(80),
            color: z.string().min(1).max(60),
            qty: z.number().int().min(1).max(20),
          }),
        )
        .min(1, "O carrinho está vazio")
        .max(30),
    }),
  )
  .handler(async ({ data }) => {
    const { getDb, hashPassword } = await import("@/server/db.server");
    const {
      createSession,
      getSessionUser,
      signOrderAccessToken,
    } = await import("@/server/auth.server");
    const {
      addBrazilianBusinessDays,
      appendCorreiosTrackingEvent,
      buildInitialTrackingEvents,
      calculateCorreiosShipping,
      calculatePackageSpecs,
    } = await import("@/server/correios.server");
    const { ensureAutomationScheduler } = await import(
      "@/server/automation.server"
    );
    const { sendOrderConfirmedEmail, sendWelcomeEmail } = await import(
      "@/server/email.server"
    );
    const {
      generateProtocolCode,
      mapCouponRow,
      mapOrderRow,
      mapProductRow,
      newId,
    } = await import("@/server/mappers.server");

    ensureAutomationScheduler();
    const db = getDb();
    let sessionUser = getSessionUser();

    if (data.deliveryType !== "retirada_rp") {
      if (!data.cep || data.cep.replace(/\D/g, "").length !== 8) {
        throw new Error("Informe um CEP válido para calcular o frete Correios.");
      }
      if (!data.address || data.address.trim().length < 5) {
        throw new Error("Informe o endereço completo para entrega.");
      }
    }

    if (data.createAccount && !sessionUser) {
      const emailLower = data.customerEmail.trim().toLowerCase();
      const exists = db
        .prepare("SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1")
        .get(emailLower);
      if (!exists) {
        if (!data.accountPassword || data.accountPassword.length < 6) {
          throw new Error(
            "Para criar conta automática, informe uma senha de pelo menos 6 caracteres.",
          );
        }
        const uid = newId("usr");
        db.prepare(
          `INSERT INTO users (
            id, name, email, phone, cpf, password_hash, role, default_cep, default_address, marketing_opt_in
          ) VALUES (?, ?, ?, ?, ?, ?, 'customer', ?, ?, 1)`,
        ).run(
          uid,
          data.customerName.trim(),
          emailLower,
          data.customerPhone.trim(),
          data.customerCpf?.trim() || null,
          hashPassword(data.accountPassword),
          data.cep?.trim() || null,
          data.address?.trim() || null,
        );
        createSession(uid);
        sessionUser = getSessionUser();
        try {
          await sendWelcomeEmail({
            toEmail: emailLower,
            toName: data.customerName.trim(),
            couponCode: "DOUGLAS10",
          });
        } catch {
          // non-blocking
        }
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
        category: prod.category,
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

    if (data.paymentMethod === "pix" || data.paymentMethod === "infinitepay_pix") {
      const baseAfterCoupon = Math.max(0, subtotal - discount);
      const pixDiscount =
        Math.round(baseAfterCoupon * PIX_DISCOUNT_RATE * 100) / 100;
      discount = Math.round((discount + pixDiscount) * 100) / 100;
    }

    const specs = calculatePackageSpecs(
      resolvedItems.map((i) => ({ category: i.category, qty: i.qty })),
    );

    let shippingCost = 0;
    let resolvedCity = data.city || "Ribeirão Preto";
    let resolvedState = data.state || "SP";
    let estimatedDate = addBrazilianBusinessDays(0).isoDate;
    let estimatedDays = 0;
    let shippingProvider = "Balcão Douglas Oakports RP";

    if (data.deliveryType !== "retirada_rp" && data.cep) {
      const shipInfo = await calculateCorreiosShipping({
        cep: data.cep,
        subtotal,
        items: resolvedItems.map((i) => ({ category: i.category, qty: i.qty })),
      });
      const chosen = shipInfo.options.find((o) => o.id === data.deliveryType);
      if (!chosen) {
        throw new Error("Modalidade de entrega indisponível para o CEP informado.");
      }
      shippingCost = chosen.price;
      resolvedCity = data.city?.trim() || shipInfo.city;
      resolvedState = data.state?.trim() || shipInfo.state;
      estimatedDate = chosen.estimatedDate;
      estimatedDays = chosen.businessDays;
      shippingProvider = chosen.provider;
    }

    const total = Math.max(
      0,
      Math.round((subtotal - discount + shippingCost) * 100) / 100,
    );

    const paymentStatus =
      data.paymentMethod === "cartao_credito" ? "aprovado" : "aguardando";
    const orderStatus =
      paymentStatus === "aprovado" ? "confirmado" : "pendente";

    let trackingEvents = buildInitialTrackingEvents({
      paymentStatus,
      deliveryLabel:
        DELIVERY_TYPE_LABELS[data.deliveryType] || data.deliveryType,
    });
    if (orderStatus === "confirmado") {
      trackingEvents = appendCorreiosTrackingEvent(
        trackingEvents,
        "preparando",
        null,
        resolvedCity,
        resolvedState,
      );
    }

    const extraNotes = [
      data.notes?.trim() || "",
      data.paymentMethod === "cartao_credito" && data.cardLast4
        ? `Cartão ${data.cardBrand || ""} **** ${data.cardLast4} (${data.installments}x)`
        : "",
    ]
      .filter(Boolean)
      .join(" | ");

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
        const couponRes = db
          .prepare(
            "UPDATE coupons SET uses = uses + 1 WHERE code = ? AND active = 1 AND (max_uses IS NULL OR uses < max_uses)",
          )
          .run(appliedCouponCode);
        if (couponRes.changes === 0) {
          throw new Error("Cupom esgotado ou indisponível.");
        }
      }

      db.prepare(
        `INSERT INTO orders (
          id, code, user_id, customer_name, customer_email, customer_phone, customer_cpf,
          delivery_type, cep, address, city, state, payment_method, payment_status, installments,
          coupon_code, subtotal, discount, shipping_cost, total, status,
          estimated_delivery_date, estimated_delivery_days, package_weight_g, package_dimensions,
          shipping_provider, tracking_events_json, notes, items_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        orderId,
        orderCode,
        sessionUser?.id ?? null,
        data.customerName,
        data.customerEmail.trim().toLowerCase(),
        data.customerPhone,
        data.customerCpf || null,
        data.deliveryType,
        data.cep || null,
        data.address ||
          (data.deliveryType === "retirada_rp"
            ? "Retirada na Oficina — Rua Garibaldi, 190, Sala 2, Centro"
            : null),
        resolvedCity,
        resolvedState,
        data.paymentMethod,
        paymentStatus,
        data.installments,
        appliedCouponCode,
        subtotal,
        discount,
        shippingCost,
        total,
        orderStatus,
        estimatedDate,
        estimatedDays,
        specs.billedWeightGrams,
        specs.dimensions,
        shippingProvider,
        JSON.stringify(trackingEvents),
        extraNotes || null,
        JSON.stringify(resolvedItems),
      );

      if (data.sessionKey) {
        db.prepare(
          "UPDATE abandoned_carts SET recovered = 1, updated_at = datetime('now') WHERE session_key = ?",
        ).run(data.sessionKey);
      }
      db.prepare(
        "UPDATE abandoned_carts SET recovered = 1, updated_at = datetime('now') WHERE LOWER(COALESCE(email, '')) = LOWER(?)",
      ).run(data.customerEmail.trim());

      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    const inserted = db
      .prepare("SELECT * FROM orders WHERE id = ?")
      .get(orderId) as never;
    let order = mapOrderRow(inserted);

    const isInfinitePay =
      data.paymentMethod === "infinitepay_pix" ||
      data.paymentMethod === "infinitepay_cartao";

    let checkoutUrl: string | null = null;
    let infinitePayConfigured = false;
    let infinitePayError: string | null = null;

    if (isInfinitePay) {
      const { createInfinitePayCheckoutLink } = await import(
        "@/server/infinitepay.server"
      );
      const ipRes = await createInfinitePayCheckoutLink(order);
      infinitePayConfigured = ipRes.configured;
      checkoutUrl = ipRes.checkoutUrl;
      infinitePayError = ipRes.error ?? null;

      if (ipRes.checkoutUrl || ipRes.slug) {
        db.prepare(
          "UPDATE orders SET checkout_url = ?, infinitepay_slug = ?, updated_at = datetime('now') WHERE id = ?",
        ).run(ipRes.checkoutUrl ?? null, ipRes.slug ?? null, order.id);
        const refreshed = db
          .prepare("SELECT * FROM orders WHERE id = ?")
          .get(order.id) as never;
        order = mapOrderRow(refreshed);
      }
    }

    const pixCopyPaste =
      data.paymentMethod === "pix"
        ? `00020126580014BR.GOV.BCB.PIX0130contato@douglasoakports.com.br5204000053039865406${total.toFixed(2)}5802BR5916DOUGLAS OAKPORTS6014RIBEIRAO PRETO62180514${order.code}6304A1B2`
        : null;

    let emailSent: { id: string; subject: string; toEmail: string } | null = null;
    try {
      const sent = await sendOrderConfirmedEmail({ order, pixCopyPaste });
      emailSent = {
        id: sent.id,
        subject: sent.subject,
        toEmail: sent.toEmail,
      };
    } catch {
      // non-blocking
    }

    const orderAccessToken = signOrderAccessToken(order.id, order.code);

    return {
      order,
      pixCopyPaste,
      checkoutUrl,
      infinitePayConfigured,
      infinitePayError,
      emailSent,
      orderAccessToken,
    };
  });

export const getPaymentConfigPublicFn = createServerFn({ method: "GET" }).handler(
  async () => {
    const { getInfinitePayConfig } = await import("@/server/infinitepay.server");
    const cfg = getInfinitePayConfig();
    return {
      infinitePayConfigured: cfg.configured,
      providerName: "InfinitePay",
    };
  },
);

export const verifyInfinitePayOrderFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      code: z.string().trim().min(3).max(40),
      transactionNsu: z.string().trim().max(120).optional().nullable(),
      slug: z.string().trim().max(120).optional().nullable(),
      receiptUrl: z.string().trim().max(400).optional().nullable(),
      accessToken: z.string().trim().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { getDb } = await import("@/server/db.server");
    const {
      checkInfinitePayPayment,
      markOrderPaidViaInfinitePay,
    } = await import("@/server/infinitepay.server");
    const { mapOrderRow } = await import("@/server/mappers.server");

    const db = getDb();
    const row = db
      .prepare("SELECT * FROM orders WHERE UPPER(code) = UPPER(?) LIMIT 1")
      .get(data.code.trim()) as never;
    if (!row) {
      throw new Error("Pedido não encontrado.");
    }
    const existing = mapOrderRow(row);

    if (existing.paymentStatus === "aprovado") {
      return {
        paid: true,
        order: existing,
        emailSent: null,
        message: "Pagamento já aprovado!",
      };
    }

    const check = await checkInfinitePayPayment({
      orderNsu: existing.code,
      transactionNsu: data.transactionNsu ?? existing.infinitepayNsu,
      slug: data.slug ?? existing.infinitepaySlug,
    });

    if (!check.paid) {
      return {
        paid: false,
        order: existing,
        emailSent: null,
        message:
          check.error ||
          "Pagamento ainda não confirmado na InfinitePay. Se você acabou de pagar, aguarde alguns segundos e clique em verificar novamente.",
      };
    }

    const res = await markOrderPaidViaInfinitePay({
      orderCode: existing.code,
      transactionNsu: data.transactionNsu,
      slug: data.slug ?? existing.infinitepaySlug,
      receiptUrl: check.receiptUrl || data.receiptUrl || null,
      captureMethod: check.captureMethod,
      installments: check.installments,
    });

    return {
      paid: true,
      order: res.order,
      emailSent: res.emailSent,
      message: "Pagamento confirmado via InfinitePay!",
    };
  });

export const confirmOrderPaymentFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      code: z.string().trim().min(3).max(40),
      accessToken: z.string().trim().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { getDb } = await import("@/server/db.server");
    const { getSessionUser, verifyOrderAccessToken } = await import(
      "@/server/auth.server"
    );
    const { appendCorreiosTrackingEvent } = await import(
      "@/server/correios.server"
    );
    const { sendOrderConfirmedEmail } = await import("@/server/email.server");
    const { mapOrderRow } = await import("@/server/mappers.server");

    const db = getDb();
    const row = db
      .prepare("SELECT * FROM orders WHERE UPPER(code) = UPPER(?) LIMIT 1")
      .get(data.code.trim()) as never;
    if (!row) throw new Error("Pedido não encontrado.");

    const existing = mapOrderRow(row);
    const sessionUser = getSessionUser();

    const isAdmin = sessionUser?.role === "admin";
    const isOwner = Boolean(
      sessionUser &&
        ((existing.userId && existing.userId === sessionUser.id) ||
          existing.customerEmail.toLowerCase() === sessionUser.email.toLowerCase()),
    );
    const hasSignedToken = verifyOrderAccessToken(
      existing.id,
      existing.code,
      data.accessToken,
    );

    if (!isAdmin && !isOwner && !hasSignedToken) {
      throw new Error(
        "Sem permissão para confirmar este pedido. Faça login na conta usada na compra.",
      );
    }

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

    db.prepare(
      `UPDATE orders
       SET payment_status = 'aprovado',
           status = CASE WHEN status = 'pendente' THEN 'confirmado' ELSE status END,
           tracking_events_json = ?,
           updated_at = datetime('now')
       WHERE id = ?`,
    ).run(JSON.stringify(nextEvents), existing.id);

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
      // ignore
    }

    return { order, emailSent };
  });

export const syncAbandonedCartFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      sessionKey: z.string().min(8).max(100),
      email: z.string().trim().email().max(160).optional().or(z.literal("")),
      customerName: z.string().trim().max(120).optional(),
      items: z
        .array(
          z.object({
            productId: z.string().max(80),
            name: z.string().max(160),
            brand: z.string().max(60),
            color: z.string().max(60),
            qty: z.number().int().min(1).max(20),
            price: z.number().min(0),
            imageUrl: z.string().max(300).optional(),
          }),
        )
        .max(30),
      subtotal: z.number().min(0),
    }),
  )
  .handler(async ({ data }) => {
    const { getDb } = await import("@/server/db.server");
    const { getSessionUser } = await import("@/server/auth.server");
    const { newId } = await import("@/server/mappers.server");

    const db = getDb();
    const user = getSessionUser();

    const existingCart = db
      .prepare("SELECT user_id FROM abandoned_carts WHERE session_key = ? LIMIT 1")
      .get(data.sessionKey) as { user_id: string | null } | undefined;
    if (existingCart?.user_id && existingCart.user_id !== user?.id) {
      return { ok: false };
    }

    const email = (data.email?.trim() || user?.email || "").toLowerCase() || null;
    const customerName = data.customerName?.trim() || user?.name || null;

    if (data.items.length === 0) {
      db.prepare(
        "UPDATE abandoned_carts SET recovered = 1, updated_at = datetime('now') WHERE session_key = ?",
      ).run(data.sessionKey);
      return { ok: true };
    }

    const id = newId("cart");
    db.prepare(
      `INSERT INTO abandoned_carts (
        id, session_key, user_id, email, customer_name, items_json, subtotal, recovered, reminder_sent_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, NULL, datetime('now'))
      ON CONFLICT(session_key) DO UPDATE SET
        user_id = COALESCE(excluded.user_id, abandoned_carts.user_id),
        email = COALESCE(excluded.email, abandoned_carts.email),
        customer_name = COALESCE(excluded.customer_name, abandoned_carts.customer_name),
        items_json = excluded.items_json,
        subtotal = excluded.subtotal,
        recovered = 0,
        reminder_sent_at = NULL,
        updated_at = datetime('now')`,
    ).run(
      id,
      data.sessionKey,
      user?.id ?? null,
      email,
      customerName,
      JSON.stringify(data.items),
      data.subtotal,
    );

    return { ok: true };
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
      .prepare(
        "SELECT * FROM orders WHERE UPPER(code) = ? OR UPPER(COALESCE(tracking_code, '')) = ? LIMIT 1",
      )
      .get(normalized, normalized) as never;
    if (orderRow) {
      const o = mapOrderRow(orderRow);
      return {
        kind: "order",
        code: o.code,
        status: o.status,
        paymentMethod: o.paymentMethod,
        paymentStatus: o.paymentStatus,
        installments: o.installments,
        customerFirstName: o.customerName.split(" ")[0] || o.customerName,
        city: o.city,
        state: o.state,
        deliveryType: o.deliveryType,
        total: o.total,
        shippingCost: o.shippingCost,
        trackingCode: o.trackingCode,
        estimatedDeliveryDate: o.estimatedDeliveryDate,
        estimatedDeliveryDays: o.estimatedDeliveryDays,
        packageWeightGrams: o.packageWeightGrams,
        packageDimensions: o.packageDimensions,
        shippingProvider: o.shippingProvider,
        trackingEvents: o.trackingEvents,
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
  const { mapEmailLogRow, mapOrderRow, mapRepairRow } = await import(
    "@/server/mappers.server"
  );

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

  const emailRows = db
    .prepare(
      "SELECT * FROM email_logs WHERE LOWER(to_email) = LOWER(?) ORDER BY created_at DESC LIMIT 30",
    )
    .all(user.email) as never[];

  return {
    orders: orderRows.map(mapOrderRow),
    repairs: repairRows.map(mapRepairRow),
    emails: emailRows.map(mapEmailLogRow),
  };
});

export const getEmailPreviewByOrderFn = createServerFn({ method: "GET" })
  .inputValidator(
    z.object({
      code: z.string().min(3).max(40),
      accessToken: z.string().trim().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { getDb } = await import("@/server/db.server");
    const { getSessionUser, verifyOrderAccessToken } = await import(
      "@/server/auth.server"
    );
    const { mapEmailLogRow } = await import("@/server/mappers.server");

    const db = getDb();
    const codeUpper = data.code.trim().toUpperCase();
    const row = db
      .prepare(
        "SELECT * FROM email_logs WHERE UPPER(COALESCE(related_code, '')) = ? ORDER BY created_at DESC LIMIT 1",
      )
      .get(codeUpper) as ({ to_email: string } & Record<string, unknown>) | undefined;
    if (!row) return null;

    const sessionUser = getSessionUser();
    const orderRow = db
      .prepare("SELECT id, code FROM orders WHERE UPPER(code) = ? LIMIT 1")
      .get(codeUpper) as { id: string; code: string } | undefined;

    const isAdmin = sessionUser?.role === "admin";
    const isOwner = Boolean(
      sessionUser && row.to_email.toLowerCase() === sessionUser.email.toLowerCase(),
    );
    const hasSignedToken = Boolean(
      orderRow && verifyOrderAccessToken(orderRow.id, orderRow.code, data.accessToken),
    );

    if (!isAdmin && !isOwner && !hasSignedToken) {
      throw new Error("Acesso negado à prévia deste e-mail.");
    }

    return mapEmailLogRow(row as never);
  });
