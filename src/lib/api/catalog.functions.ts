import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Product, Review } from "@/lib/types";

export const listProductsFn = createServerFn({ method: "GET" })
  .inputValidator(
    z
      .object({
        category: z.enum(["Todos", "Óculos", "Lentes", "Acessórios"]).optional(),
        brand: z.enum(["Todas", "Oakley", "Ray-Ban", "Prada", "Carrera"]).optional(),
        q: z.string().optional(),
        sort: z.enum(["destaque", "menor-preco", "maior-preco", "avaliacao"]).optional(),
        onlyActive: z.boolean().optional(),
      })
      .optional(),
  )
  .handler(async ({ data }) => {
    const { getDb } = await import("@/server/db.server");
    const { mapProductRow } = await import("@/server/mappers.server");

    const db = getDb();
    const onlyActive = data?.onlyActive ?? true;
    const clauses: string[] = [];
    const params: (string | number)[] = [];

    if (onlyActive) {
      clauses.push("active = 1");
    }
    if (data?.category && data.category !== "Todos") {
      clauses.push("category = ?");
      params.push(data.category);
    }
    if (data?.brand && data.brand !== "Todas") {
      clauses.push("brand = ?");
      params.push(data.brand);
    }
    if (data?.q && data.q.trim()) {
      const term = `%${data.q.trim().toLowerCase()}%`;
      clauses.push(
        "(LOWER(name) LIKE ? OR LOWER(brand) LIKE ? OR LOWER(COALESCE(model, '')) LIKE ? OR LOWER(sku) LIKE ? OR LOWER(description) LIKE ?)",
      );
      params.push(term, term, term, term, term);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    let orderBy = "ORDER BY featured DESC, rating DESC, created_at DESC";
    if (data?.sort === "menor-preco") orderBy = "ORDER BY price ASC";
    if (data?.sort === "maior-preco") orderBy = "ORDER BY price DESC";
    if (data?.sort === "avaliacao") orderBy = "ORDER BY rating DESC, reviews_count DESC";

    const rows = db
      .prepare(`SELECT * FROM products ${where} ${orderBy}`)
      .all(...params) as never[];

    return rows.map(mapProductRow);
  });

export const getProductBySlugFn = createServerFn({ method: "GET" })
  .inputValidator(z.object({ slug: z.string().min(1) }))
  .handler(async ({ data }): Promise<{
    product: Product | null;
    reviews: Review[];
    related: Product[];
  }> => {
    const { getDb } = await import("@/server/db.server");
    const { mapProductRow, mapReviewRow } = await import("@/server/mappers.server");

    const db = getDb();
    const row = db
      .prepare("SELECT * FROM products WHERE slug = ? OR id = ? LIMIT 1")
      .get(data.slug, data.slug) as never;

    if (!row) {
      return { product: null, reviews: [], related: [] };
    }

    const product = mapProductRow(row);

    const reviewRows = db
      .prepare("SELECT * FROM reviews WHERE product_id = ? ORDER BY created_at DESC")
      .all(product.id) as never[];
    const reviews = reviewRows.map(mapReviewRow);

    const relatedRows = db
      .prepare(
        `SELECT * FROM products
         WHERE active = 1 AND id != ? AND (brand = ? OR category = ? OR model = ?)
         ORDER BY featured DESC, rating DESC
         LIMIT 4`,
      )
      .all(product.id, product.brand, product.category, product.model ?? "") as never[];
    const related = relatedRows.map(mapProductRow);

    return { product, reviews, related };
  });

const MODEL_GUIDE_DICTIONARY: Array<{
  code: string;
  brand: "Oakley" | "Ray-Ban" | "Prada" | "Carrera";
  modelName: string;
  frameMaterial: string;
  fitNotes: string;
  sizes: string;
}> = [
  {
    code: "OO9102",
    brand: "Oakley",
    modelName: "Holbrook",
    frameMaterial: "Acetato O Matter leve com rebites metálicos",
    fitNotes: "Encaixe clássico médio/grande; troca de lentes por pressão frontal.",
    sizes: "55□18-137 (Padrão) / 57□18-137 (XL)",
  },
  {
    code: "OO4015",
    brand: "Oakley",
    modelName: "Juliet X-Metal",
    frameMaterial: "Liga X-Metal Titanium com flex coupler central",
    fitNotes: "Requer chave Torx T6 para troca de lentes e pinos centrais na oficina.",
    sizes: "55□21-130",
  },
  {
    code: "OO9208",
    brand: "Oakley",
    modelName: "Radar EV Path",
    frameMaterial: "O Matter esportivo com borrachas Unobtainium",
    fitNotes: "Lente única tipo shield com ventilação superior e encaixe rápido.",
    sizes: "138□00-128",
  },
  {
    code: "OO9013",
    brand: "Oakley",
    modelName: "Frogskins",
    frameMaterial: "O Matter retrô anos 80",
    fitNotes: "Armação leve quadrada; compatível com lentes Prizm 55mm.",
    sizes: "55□17-139",
  },
  {
    code: "OO9290",
    brand: "Oakley",
    modelName: "Jawbreaker",
    frameMaterial: "O Matter ciclismo com trava Switchlock",
    fitNotes: "Troca instantânea de lente abrindo o nose pad inferior.",
    sizes: "131□00-121",
  },
  {
    code: "RB3025",
    brand: "Ray-Ban",
    modelName: "Aviator Classic",
    frameMaterial: "Metal leve com plaquetas ajustáveis",
    fitNotes: "Verifique sempre o diâmetro gravado na ponte/haste: 55, 58 ou 62mm.",
    sizes: "55□14 / 58□14 / 62□14",
  },
  {
    code: "RB2140",
    brand: "Ray-Ban",
    modelName: "Wayfarer Classic",
    frameMaterial: "Acetato italiano com charneira 7 pinos",
    fitNotes: "Existe nas versões 50mm (padrão) e 54mm (large).",
    sizes: "50□22-150 / 54□18-150",
  },
];

export const lookupModelCodeFn = createServerFn({ method: "GET" })
  .inputValidator(z.object({ query: z.string().trim().min(1) }))
  .handler(async ({ data }) => {
    const { getDb } = await import("@/server/db.server");
    const { mapProductRow } = await import("@/server/mappers.server");

    const q = data.query.trim().toLowerCase();
    const matchedGuide =
      MODEL_GUIDE_DICTIONARY.find(
        (m) =>
          m.code.toLowerCase().includes(q) ||
          m.modelName.toLowerCase().includes(q) ||
          q.includes(m.code.toLowerCase()) ||
          q.includes(m.modelName.toLowerCase()),
      ) ?? null;

    const db = getDb();
    const searchKey = matchedGuide ? matchedGuide.code.toLowerCase() : q;
    const nameKey = matchedGuide ? matchedGuide.modelName.toLowerCase() : q;

    const rows = db
      .prepare(
        `SELECT * FROM products
         WHERE active = 1 AND (
           LOWER(COALESCE(model, '')) LIKE ? OR
           LOWER(name) LIKE ? OR
           LOWER(description) LIKE ?
         )
         ORDER BY CASE WHEN category = 'Lentes' THEN 0 WHEN category = 'Acessórios' THEN 1 ELSE 2 END, featured DESC`,
      )
      .all(`%${searchKey}%`, `%${nameKey}%`, `%${nameKey}%`) as never[];

    return {
      guide: matchedGuide,
      products: rows.map(mapProductRow),
    };
  });

export const createReviewFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      productId: z.string().min(1).max(80),
      authorName: z.string().trim().min(2, "Informe seu nome").max(120),
      city: z.string().trim().min(2).max(80).default("Ribeirão Preto – SP"),
      rating: z.number().int().min(1).max(5),
      comment: z.string().trim().min(5, "Escreva um comentário curto sobre o produto").max(1500),
    }),
  )
  .handler(async ({ data }) => {
    const { getDb } = await import("@/server/db.server");
    const { mapReviewRow, newId } = await import("@/server/mappers.server");

    const db = getDb();
    const prod = db
      .prepare("SELECT id FROM products WHERE id = ? LIMIT 1")
      .get(data.productId) as { id: string } | undefined;
    if (!prod) {
      throw new Error("Produto não encontrado.");
    }

    const id = newId("rev");
    db.prepare(
      `INSERT INTO reviews (id, product_id, author_name, city, rating, comment, verified)
       VALUES (?, ?, ?, ?, ?, ?, 1)`,
    ).run(id, data.productId, data.authorName, data.city, data.rating, data.comment);

    const stats = db
      .prepare(
        "SELECT COUNT(*) as cnt, AVG(rating) as avg_rating FROM reviews WHERE product_id = ?",
      )
      .get(data.productId) as { cnt: number; avg_rating: number };

    db.prepare(
      "UPDATE products SET rating = ?, reviews_count = ?, updated_at = datetime('now') WHERE id = ?",
    ).run(
      Math.round((stats.avg_rating || 5) * 10) / 10,
      stats.cnt || 1,
      data.productId,
    );

    const created = db
      .prepare("SELECT * FROM reviews WHERE id = ?")
      .get(id) as never;
    return mapReviewRow(created);
  });
