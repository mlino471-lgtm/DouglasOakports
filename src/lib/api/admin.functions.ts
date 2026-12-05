import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { StoreSettings } from "@/lib/types";

export const getAdminOverviewFn = createServerFn({ method: "GET" }).handler(
  async () => {
    const { getDb } = await import("@/server/db.server");
    const { requireAdminUser } = await import("@/server/auth.server");
    const { ensureAutomationScheduler } = await import(
      "@/server/automation.server"
    );
    const { mapProductRow } = await import("@/server/mappers.server");

    requireAdminUser();
    ensureAutomationScheduler();
    const db = getDb();

    const revRow = db
      .prepare(
        "SELECT COALESCE(SUM(total), 0) as revenue, COUNT(*) as total_orders FROM orders WHERE status != 'cancelado'",
      )
      .get() as { revenue: number; total_orders: number };

    const pendingOrdersRow = db
      .prepare(
        "SELECT COUNT(*) as cnt FROM orders WHERE status IN ('pendente', 'confirmado', 'preparando')",
      )
      .get() as { cnt: number };

    const openRepairsRow = db
      .prepare(
        "SELECT COUNT(*) as cnt FROM repair_orders WHERE status NOT IN ('entregue', 'cancelado')",
      )
      .get() as { cnt: number };

    const leadsRow = db
      .prepare("SELECT COUNT(*) as cnt FROM leads")
      .get() as { cnt: number };

    const unreadContactsRow = db
      .prepare("SELECT COUNT(*) as cnt FROM contact_messages WHERE status = 'novo'")
      .get() as { cnt: number };

    const emailsRow = db
      .prepare("SELECT COUNT(*) as cnt FROM email_logs")
      .get() as { cnt: number };

    const abandonedRow = db
      .prepare("SELECT COUNT(*) as cnt FROM abandoned_carts WHERE recovered = 0")
      .get() as { cnt: number };

    const lowStockRows = db
      .prepare(
        "SELECT * FROM products WHERE active = 1 AND stock <= 3 ORDER BY stock ASC LIMIT 8",
      )
      .all() as never[];

    const ordersByStatus = db
      .prepare(
        "SELECT status, COUNT(*) as count, COALESCE(SUM(total), 0) as total FROM orders GROUP BY status",
      )
      .all() as Array<{ status: string; count: number; total: number }>;

    const repairsByStatus = db
      .prepare(
        "SELECT status, COUNT(*) as count FROM repair_orders GROUP BY status",
      )
      .all() as Array<{ status: string; count: number }>;

    const productsByCategory = db
      .prepare(
        "SELECT category, COUNT(*) as count, COALESCE(SUM(stock), 0) as total_stock FROM products WHERE active = 1 GROUP BY category",
      )
      .all() as Array<{ category: string; count: number; total_stock: number }>;

    return {
      kpis: {
        revenue: Number(revRow.revenue),
        totalOrders: Number(revRow.total_orders),
        pendingOrders: Number(pendingOrdersRow.cnt),
        openRepairs: Number(openRepairsRow.cnt),
        leadsCount: Number(leadsRow.cnt),
        unreadContacts: Number(unreadContactsRow.cnt),
        emailsSent: Number(emailsRow.cnt),
        abandonedCarts: Number(abandonedRow.cnt),
      },
      lowStockProducts: lowStockRows.map(mapProductRow),
      ordersByStatus,
      repairsByStatus,
      productsByCategory,
    };
  },
);

export const adminListProductsFn = createServerFn({ method: "GET" }).handler(
  async () => {
    const { getDb } = await import("@/server/db.server");
    const { requireAdminUser } = await import("@/server/auth.server");
    const { mapProductRow } = await import("@/server/mappers.server");

    requireAdminUser();
    const db = getDb();
    const rows = db
      .prepare("SELECT * FROM products ORDER BY featured DESC, created_at DESC")
      .all() as never[];
    return rows.map(mapProductRow);
  },
);

export const adminUpsertProductFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      id: z.string().optional(),
      name: z.string().trim().min(2),
      slug: z.string().trim().optional(),
      brand: z.enum(["Oakley", "Ray-Ban", "Prada", "Carrera"]),
      category: z.enum(["Óculos", "Lentes", "Acessórios"]),
      model: z.string().trim().optional().nullable(),
      sku: z.string().trim().min(2),
      price: z.number().min(1),
      comparePrice: z.number().optional().nullable(),
      stock: z.number().int().min(0),
      active: z.boolean(),
      featured: z.boolean(),
      description: z.string().trim().min(5),
      features: z.array(z.string()).default([]),
      colors: z.array(z.object({ name: z.string(), hex: z.string() })).min(1),
      imageUrl: z.string().trim().min(1),
      badge: z.string().trim().optional().nullable(),
      notifyPromo: z.boolean().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { getDb } = await import("@/server/db.server");
    const { requireAdminUser } = await import("@/server/auth.server");
    const { sendPromoCampaignToAll } = await import("@/server/email.server");
    const { mapProductRow, newId, slugify } = await import(
      "@/server/mappers.server"
    );

    requireAdminUser();
    const db = getDb();
    const slug = data.slug?.trim() || slugify(`${data.brand}-${data.name}`);

    let savedId = data.id;
    if (data.id) {
      db.prepare(
        `UPDATE products SET
          slug = ?, name = ?, brand = ?, category = ?, model = ?, sku = ?,
          price = ?, compare_price = ?, stock = ?, active = ?, featured = ?,
          description = ?, features_json = ?, colors_json = ?, image_url = ?, badge = ?,
          updated_at = datetime('now')
         WHERE id = ?`,
      ).run(
        slug,
        data.name,
        data.brand,
        data.category,
        data.model || null,
        data.sku,
        data.price,
        data.comparePrice ?? null,
        data.stock,
        data.active ? 1 : 0,
        data.featured ? 1 : 0,
        data.description,
        JSON.stringify(data.features),
        JSON.stringify(data.colors),
        data.imageUrl,
        data.badge || null,
        data.id,
      );
    } else {
      savedId = newId("prod");
      db.prepare(
        `INSERT INTO products (
          id, slug, name, brand, category, model, sku, price, compare_price,
          stock, active, featured, description, features_json, colors_json,
          image_url, badge, rating, reviews_count
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 5.0, 0)`,
      ).run(
        savedId,
        slug,
        data.name,
        data.brand,
        data.category,
        data.model || null,
        data.sku,
        data.price,
        data.comparePrice ?? null,
        data.stock,
        data.active ? 1 : 0,
        data.featured ? 1 : 0,
        data.description,
        JSON.stringify(data.features),
        JSON.stringify(data.colors),
        data.imageUrl,
        data.badge || null,
      );
    }

    const row = db
      .prepare("SELECT * FROM products WHERE id = ?")
      .get(savedId!) as never;
    const product = mapProductRow(row);

    if (data.notifyPromo && product.active) {
      await sendPromoCampaignToAll({
        title: `Oferta: ${product.brand} ${product.name}`,
        subject: `Novidade em oferta: ${product.brand} ${product.name} na Douglas Oakports!`,
        headline: `${product.brand} ${product.name} com condição especial`,
        bodyText: `${product.description}\n\nPreço na loja: R$ ${product.price.toFixed(2).replace(".", ",")} (5% OFF no PIX ou até 12x sem juros).`,
        couponCode: "DOUGLAS10",
        triggerType: "auto_promo",
      });
    }

    return product;
  });

export const adminDeleteProductFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data }) => {
    const { getDb } = await import("@/server/db.server");
    const { requireAdminUser } = await import("@/server/auth.server");

    requireAdminUser();
    const db = getDb();
    db.prepare("DELETE FROM products WHERE id = ?").run(data.id);
    return { ok: true };
  });

export const adminListOrdersFn = createServerFn({ method: "GET" }).handler(
  async () => {
    const { getDb } = await import("@/server/db.server");
    const { requireAdminUser } = await import("@/server/auth.server");
    const { mapOrderRow } = await import("@/server/mappers.server");

    requireAdminUser();
    const db = getDb();
    const rows = db
      .prepare("SELECT * FROM orders ORDER BY created_at DESC")
      .all() as never[];
    return rows.map(mapOrderRow);
  },
);

export const adminUpdateOrderStatusFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      id: z.string().min(1),
      status: z.enum([
        "pendente",
        "confirmado",
        "preparando",
        "enviado",
        "entregue",
        "cancelado",
      ]),
      trackingCode: z.string().trim().optional().nullable(),
      notes: z.string().trim().optional().nullable(),
    }),
  )
  .handler(async ({ data }) => {
    const { getDb } = await import("@/server/db.server");
    const { requireAdminUser } = await import("@/server/auth.server");
    const { appendCorreiosTrackingEvent, generateCorreiosSroCode } =
      await import("@/server/correios.server");
    const { sendOrderConfirmedEmail, sendOrderShippedEmail } = await import(
      "@/server/email.server"
    );
    const { mapOrderRow } = await import("@/server/mappers.server");

    requireAdminUser();
    const db = getDb();
    const existingRow = db
      .prepare("SELECT * FROM orders WHERE id = ? LIMIT 1")
      .get(data.id) as never;
    if (!existingRow) throw new Error("Pedido não encontrado.");
    const existing = mapOrderRow(existingRow);

    let trackingCode = data.trackingCode || existing.trackingCode;
    if (data.status === "enviado" && !trackingCode) {
      trackingCode =
        existing.deliveryType === "motoboy_rp"
          ? `MOTOBOY-RP-${Math.floor(100 + Math.random() * 899)}`
          : generateCorreiosSroCode();
    }

    const nextPaymentStatus = ["confirmado", "preparando", "enviado", "entregue"].includes(
      data.status,
    )
      ? "aprovado"
      : existing.paymentStatus;

    const nextEvents =
      data.status !== existing.status
        ? appendCorreiosTrackingEvent(
            existing.trackingEvents,
            data.status,
            trackingCode,
            existing.city,
            existing.state,
          )
        : existing.trackingEvents;

    db.prepare(
      `UPDATE orders
       SET status = ?,
           payment_status = ?,
           tracking_code = ?,
           tracking_events_json = ?,
           notes = COALESCE(?, notes),
           updated_at = datetime('now')
       WHERE id = ?`,
    ).run(
      data.status,
      nextPaymentStatus,
      trackingCode || null,
      JSON.stringify(nextEvents),
      data.notes ?? null,
      data.id,
    );

    const row = db
      .prepare("SELECT * FROM orders WHERE id = ?")
      .get(data.id) as never;
    const updated = mapOrderRow(row);

    try {
      if (data.status === "enviado" && existing.status !== "enviado") {
        await sendOrderShippedEmail(updated);
      } else if (data.status === "confirmado" && existing.status !== "confirmado") {
        await sendOrderConfirmedEmail({ order: updated, pixCopyPaste: null });
      }
    } catch {
      // non-blocking email error
    }

    return updated;
  });

export const adminListRepairsFn = createServerFn({ method: "GET" }).handler(
  async () => {
    const { getDb } = await import("@/server/db.server");
    const { requireAdminUser } = await import("@/server/auth.server");
    const { mapRepairRow } = await import("@/server/mappers.server");

    requireAdminUser();
    const db = getDb();
    const rows = db
      .prepare("SELECT * FROM repair_orders ORDER BY created_at DESC")
      .all() as never[];
    return rows.map(mapRepairRow);
  },
);

export const adminUpdateRepairFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      id: z.string().min(1),
      status: z.enum([
        "recebido",
        "em_analise",
        "orcamento_enviado",
        "aprovado",
        "em_manutencao",
        "pronto",
        "entregue",
        "cancelado",
      ]),
      quotedPrice: z.number().min(0).optional().nullable(),
      technicianNotes: z.string().trim().optional().nullable(),
    }),
  )
  .handler(async ({ data }) => {
    const { getDb } = await import("@/server/db.server");
    const { requireAdminUser } = await import("@/server/auth.server");
    const { mapRepairRow } = await import("@/server/mappers.server");

    requireAdminUser();
    const db = getDb();
    db.prepare(
      `UPDATE repair_orders
       SET status = ?, quoted_price = ?, technician_notes = ?, updated_at = datetime('now')
       WHERE id = ?`,
    ).run(
      data.status,
      data.quotedPrice ?? null,
      data.technicianNotes || null,
      data.id,
    );

    const row = db
      .prepare("SELECT * FROM repair_orders WHERE id = ?")
      .get(data.id) as never;
    return mapRepairRow(row);
  });

export const adminListCouponsFn = createServerFn({ method: "GET" }).handler(
  async () => {
    const { getDb } = await import("@/server/db.server");
    const { requireAdminUser } = await import("@/server/auth.server");
    const { mapCouponRow } = await import("@/server/mappers.server");

    requireAdminUser();
    const db = getDb();
    const rows = db
      .prepare("SELECT * FROM coupons ORDER BY created_at DESC")
      .all() as never[];
    return rows.map(mapCouponRow);
  },
);

export const adminUpsertCouponFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      code: z.string().trim().min(2).max(24),
      type: z.enum(["percent", "fixed"]),
      value: z.number().positive(),
      minOrder: z.number().min(0).default(0),
      maxUses: z.number().int().positive().optional().nullable(),
      active: z.boolean(),
      description: z.string().trim().default(""),
      notifyAllCustomers: z.boolean().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { getDb } = await import("@/server/db.server");
    const { requireAdminUser } = await import("@/server/auth.server");
    const { sendPromoCampaignToAll } = await import("@/server/email.server");
    const { mapCouponRow } = await import("@/server/mappers.server");

    requireAdminUser();
    const db = getDb();
    const code = data.code.toUpperCase().replace(/\s+/g, "");

    db.prepare(
      `INSERT INTO coupons (code, type, value, min_order, max_uses, active, description)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(code) DO UPDATE SET
         type = excluded.type,
         value = excluded.value,
         min_order = excluded.min_order,
         max_uses = excluded.max_uses,
         active = excluded.active,
         description = excluded.description`,
    ).run(
      code,
      data.type,
      data.value,
      data.minOrder,
      data.maxUses ?? null,
      data.active ? 1 : 0,
      data.description,
    );

    const row = db
      .prepare("SELECT * FROM coupons WHERE code = ?")
      .get(code) as never;
    const coupon = mapCouponRow(row);

    let campaignRecipients = 0;
    if (data.notifyAllCustomers && coupon.active) {
      const discountTxt =
        coupon.type === "percent"
          ? `${coupon.value}% OFF`
          : `R$ ${coupon.value.toFixed(2).replace(".", ",")} OFF`;
      const res = await sendPromoCampaignToAll({
        title: `Novo Cupom ${coupon.code} (${discountTxt})`,
        subject: `Promoção automática Douglas Oakports: ${discountTxt} com o cupom ${coupon.code}!`,
        headline: `Desconto especial de ${discountTxt} liberado!`,
        bodyText: `${coupon.description || "Aproveite condições exclusivas em óculos Oakley, Ray-Ban e lentes originais."}\n\nVálido para pedidos a partir de R$ ${coupon.minOrder.toFixed(2).replace(".", ",")}.`,
        couponCode: coupon.code,
        triggerType: "auto_coupon",
      });
      campaignRecipients = res.recipientsCount;
    }

    return { coupon, campaignRecipients };
  });

export const adminDeleteCouponFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ code: z.string().min(1) }))
  .handler(async ({ data }) => {
    const { getDb } = await import("@/server/db.server");
    const { requireAdminUser } = await import("@/server/auth.server");

    requireAdminUser();
    const db = getDb();
    db.prepare("DELETE FROM coupons WHERE UPPER(code) = UPPER(?)").run(
      data.code.trim(),
    );
    return { ok: true };
  });

export const adminListLeadsFn = createServerFn({ method: "GET" }).handler(
  async () => {
    const { getDb } = await import("@/server/db.server");
    const { requireAdminUser } = await import("@/server/auth.server");
    const { mapContactRow, mapLeadRow } = await import(
      "@/server/mappers.server"
    );

    requireAdminUser();
    const db = getDb();
    const leadRows = db
      .prepare("SELECT * FROM leads ORDER BY created_at DESC")
      .all() as never[];
    const msgRows = db
      .prepare("SELECT * FROM contact_messages ORDER BY created_at DESC")
      .all() as never[];

    return {
      leads: leadRows.map(mapLeadRow),
      messages: msgRows.map(mapContactRow),
    };
  },
);

export const adminMarkMessageRepliedFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      id: z.string().min(1),
      status: z.enum(["novo", "respondido"]),
    }),
  )
  .handler(async ({ data }) => {
    const { getDb } = await import("@/server/db.server");
    const { requireAdminUser } = await import("@/server/auth.server");

    requireAdminUser();
    const db = getDb();
    db.prepare("UPDATE contact_messages SET status = ? WHERE id = ?").run(
      data.status,
      data.id,
    );
    return { ok: true };
  });

export const adminGetMarketingDataFn = createServerFn({ method: "GET" }).handler(
  async () => {
    const { getAllSettings, getDb } = await import("@/server/db.server");
    const { getOptedInRecipients } = await import("@/server/email.server");
    const {
      mapAbandonedCartRow,
      mapEmailLogRow,
      mapMarketingCampaignRow,
    } = await import("@/server/mappers.server");
    const { requireAdminUser } = await import("@/server/auth.server");

    requireAdminUser();
    const db = getDb();

    const emailRows = db
      .prepare("SELECT * FROM email_logs ORDER BY created_at DESC LIMIT 80")
      .all() as never[];
    const cartRows = db
      .prepare("SELECT * FROM abandoned_carts ORDER BY updated_at DESC LIMIT 50")
      .all() as never[];
    const campaignRows = db
      .prepare("SELECT * FROM marketing_campaigns ORDER BY created_at DESC LIMIT 30")
      .all() as never[];

    const rawSettings = getAllSettings();
    const settings: StoreSettings = {
      origin_cep: rawSettings.origin_cep || "14010170",
      abandoned_cart_minutes: rawSettings.abandoned_cart_minutes || "15",
      auto_email_enabled: rawSettings.auto_email_enabled || "1",
      auto_promo_on_coupon: rawSettings.auto_promo_on_coupon || "1",
      correios_api_token: rawSettings.correios_api_token || "",
      melhor_envio_token: rawSettings.melhor_envio_token || "",
      infinitepay_handle: rawSettings.infinitepay_handle || "",
      infinitepay_api_key: rawSettings.infinitepay_api_key ? "••••••••" : "",
      infinitepay_site_url: rawSettings.infinitepay_site_url || "",
      smtp_host: rawSettings.smtp_host || "",
      smtp_port: rawSettings.smtp_port || "587",
      smtp_user: rawSettings.smtp_user || "",
      smtp_pass: rawSettings.smtp_pass ? "••••••••" : "",
      smtp_from:
        rawSettings.smtp_from || "Douglas Oakports <contato@douglasoakports.com.br>",
    };

    return {
      emails: emailRows.map(mapEmailLogRow),
      abandonedCarts: cartRows.map(mapAbandonedCartRow),
      campaigns: campaignRows.map(mapMarketingCampaignRow),
      audienceCount: getOptedInRecipients().length,
      settings,
    };
  },
);

export const adminSendPromoCampaignFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      title: z.string().trim().min(2),
      subject: z.string().trim().min(3),
      headline: z.string().trim().min(3),
      bodyText: z.string().trim().min(5),
      couponCode: z.string().trim().optional().nullable(),
    }),
  )
  .handler(async ({ data }) => {
    const { requireAdminUser } = await import("@/server/auth.server");
    const { sendPromoCampaignToAll } = await import("@/server/email.server");

    requireAdminUser();
    return sendPromoCampaignToAll({
      title: data.title,
      subject: data.subject,
      headline: data.headline,
      bodyText: data.bodyText,
      couponCode: data.couponCode || null,
      triggerType: "manual",
    });
  });

export const adminRunAbandonedCartJobFn = createServerFn({ method: "POST" }).handler(
  async () => {
    const { requireAdminUser } = await import("@/server/auth.server");
    const { processAbandonedCarts } = await import("@/server/automation.server");

    requireAdminUser();
    return processAbandonedCarts({ forceAll: true });
  },
);

export const adminSaveSettingsFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      origin_cep: z.string().trim().min(8),
      abandoned_cart_minutes: z.string().trim(),
      auto_email_enabled: z.string().trim(),
      auto_promo_on_coupon: z.string().trim(),
      correios_api_token: z.string().optional(),
      melhor_envio_token: z.string().optional(),
      infinitepay_handle: z.string().trim().max(80).optional(),
      infinitepay_api_key: z.string().trim().max(240).optional(),
      infinitepay_site_url: z.string().trim().max(240).optional(),
      smtp_host: z.string().optional(),
      smtp_port: z.string().optional(),
      smtp_user: z.string().optional(),
      smtp_pass: z.string().optional(),
      smtp_from: z.string().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { getSetting, setSettings } = await import("@/server/db.server");
    const { requireAdminUser } = await import("@/server/auth.server");

    requireAdminUser();
    const toSave: Record<string, string> = {
      origin_cep: data.origin_cep.replace(/\D/g, ""),
      abandoned_cart_minutes: data.abandoned_cart_minutes,
      auto_email_enabled: data.auto_email_enabled,
      auto_promo_on_coupon: data.auto_promo_on_coupon,
      correios_api_token: data.correios_api_token ?? "",
      melhor_envio_token: data.melhor_envio_token ?? "",
      infinitepay_handle: (data.infinitepay_handle ?? "").replace(/^\$+/, "").trim(),
      infinitepay_site_url: (data.infinitepay_site_url ?? "").trim().replace(/\/+$/, ""),
      smtp_host: data.smtp_host ?? "",
      smtp_port: data.smtp_port ?? "587",
      smtp_user: data.smtp_user ?? "",
      smtp_from: data.smtp_from ?? "",
    };
    if (data.infinitepay_api_key && data.infinitepay_api_key !== "••••••••") {
      toSave.infinitepay_api_key = data.infinitepay_api_key.trim();
    } else {
      toSave.infinitepay_api_key = getSetting("infinitepay_api_key", "");
    }
    if (data.smtp_pass && data.smtp_pass !== "••••••••") {
      toSave.smtp_pass = data.smtp_pass;
    } else {
      toSave.smtp_pass = getSetting("smtp_pass", "");
    }
    setSettings(toSave);
    return { ok: true };
  });

export const adminTestCorreiosFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      cep: z.string().min(8),
      weightGrams: z.number().min(100).max(30000),
      declaredValue: z.number().min(0),
    }),
  )
  .handler(async ({ data }) => {
    const { requireAdminUser } = await import("@/server/auth.server");
    const { calculateCorreiosShipping } = await import(
      "@/server/correios.server"
    );

    requireAdminUser();
    return calculateCorreiosShipping({
      cep: data.cep,
      subtotal: data.declaredValue,
      weightGramsOverride: data.weightGrams,
    });
  });

export const adminTestSmtpFn = createServerFn({ method: "POST" }).handler(
  async () => {
    const { requireAdminUser } = await import("@/server/auth.server");
    const { testSmtpConnection } = await import("@/server/email.server");

    requireAdminUser();
    return testSmtpConnection();
  },
);

export const adminTestInfinitePayFn = createServerFn({ method: "POST" }).handler(
  async () => {
    const { requireAdminUser } = await import("@/server/auth.server");
    const { createInfinitePayCheckoutLink, getInfinitePayConfig } =
      await import("@/server/infinitepay.server");

    requireAdminUser();
    const cfg = getInfinitePayConfig();
    if (!cfg.configured) {
      return {
        ok: false,
        message:
          "Informe sua InfiniteTag (handle) e salve as configurações antes de testar.",
        checkoutUrl: null,
      };
    }

    const res = await createInfinitePayCheckoutLink({
      id: "test-ip",
      code: `TESTE-IP-${Date.now().toString().slice(-4)}`,
      userId: null,
      customerName: "Teste InfinitePay Douglas Oakports",
      customerEmail: "contato@douglasoakports.com.br",
      customerPhone: "16993862154",
      deliveryType: "retirada_rp",
      cep: "14010-170",
      address: "Rua Garibaldi, 190, Sala 2 — Centro",
      city: "Ribeirão Preto",
      state: "SP",
      paymentMethod: "infinitepay_pix",
      paymentStatus: "aguardando",
      installments: 1,
      couponCode: null,
      subtotal: 1,
      discount: 0,
      shippingCost: 0,
      total: 1,
      status: "pendente",
      trackingCode: null,
      estimatedDeliveryDate: null,
      estimatedDeliveryDays: null,
      packageWeightGrams: 300,
      packageDimensions: null,
      shippingProvider: null,
      trackingEvents: [],
      notes: null,
      items: [
        {
          productId: "teste",
          slug: "teste",
          name: "Teste de Conexão Checkout InfinitePay",
          brand: "Oakley",
          color: "Padrão",
          qty: 1,
          unitPrice: 1,
        },
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    if (res.ok && res.checkoutUrl) {
      return {
        ok: true,
        message: `Link InfinitePay gerado com sucesso para @${cfg.handle}!`,
        checkoutUrl: res.checkoutUrl,
      };
    }

    return {
      ok: false,
      message: res.error || "Falha ao conectar com a API da InfinitePay.",
      checkoutUrl: null,
    };
  },
);
