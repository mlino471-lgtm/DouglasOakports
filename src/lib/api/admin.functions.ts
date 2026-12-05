import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const getAdminOverviewFn = createServerFn({ method: "GET" }).handler(
  async () => {
    const { getDb } = await import("@/server/db.server");
    const { requireAdminUser } = await import("@/server/auth.server");
    const { mapProductRow } = await import("@/server/mappers.server");

    requireAdminUser();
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
      colors: z
        .array(z.object({ name: z.string(), hex: z.string() }))
        .min(1),
      imageUrl: z.string().trim().min(1),
      badge: z.string().trim().optional().nullable(),
    }),
  )
  .handler(async ({ data }) => {
    const { getDb } = await import("@/server/db.server");
    const { requireAdminUser } = await import("@/server/auth.server");
    const { mapProductRow, newId, slugify } = await import(
      "@/server/mappers.server"
    );

    requireAdminUser();
    const db = getDb();
    const slug = data.slug?.trim() || slugify(`${data.brand}-${data.name}`);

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
      const row = db
        .prepare("SELECT * FROM products WHERE id = ?")
        .get(data.id) as never;
      return mapProductRow(row);
    }

    const id = newId("prod");
    db.prepare(
      `INSERT INTO products (
        id, slug, name, brand, category, model, sku, price, compare_price,
        stock, active, featured, description, features_json, colors_json,
        image_url, badge, rating, reviews_count
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 5.0, 0)`,
    ).run(
      id,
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

    const row = db
      .prepare("SELECT * FROM products WHERE id = ?")
      .get(id) as never;
    return mapProductRow(row);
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
    const { mapOrderRow } = await import("@/server/mappers.server");

    requireAdminUser();
    const db = getDb();
    db.prepare(
      `UPDATE orders
       SET status = ?, tracking_code = ?, notes = COALESCE(?, notes), updated_at = datetime('now')
       WHERE id = ?`,
    ).run(data.status, data.trackingCode || null, data.notes ?? null, data.id);

    const row = db
      .prepare("SELECT * FROM orders WHERE id = ?")
      .get(data.id) as never;
    return mapOrderRow(row);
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
    }),
  )
  .handler(async ({ data }) => {
    const { getDb } = await import("@/server/db.server");
    const { requireAdminUser } = await import("@/server/auth.server");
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
    return mapCouponRow(row);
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
