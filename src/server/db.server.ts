import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

let _db: DatabaseSync | null = null;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function getDb(): DatabaseSync {
  if (_db) return _db;

  const dataDir = path.resolve(process.cwd(), "data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const dbPath = path.join(dataDir, "douglas-oakports.db");
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");

  initSchema(db);
  seedIfEmpty(db);
  syncImportedCatalog(db);

  _db = db;
  return db;
}

export function getSetting(key: string, fallback = ""): string {
  const db = getDb();
  const row = db
    .prepare("SELECT value FROM store_settings WHERE key = ? LIMIT 1")
    .get(key) as { value: string } | undefined;
  return row ? row.value : fallback;
}

export function getAllSettings(): Record<string, string> {
  const db = getDb();
  const rows = db
    .prepare("SELECT key, value FROM store_settings")
    .all() as Array<{ key: string; value: string }>;
  const out: Record<string, string> = {};
  for (const r of rows) out[r.key] = r.value;
  return out;
}

export function setSettings(entries: Record<string, string>) {
  const db = getDb();
  const stmt = db.prepare(`
    INSERT INTO store_settings (key, value, updated_at)
    VALUES (?, ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
  `);
  for (const [k, v] of Object.entries(entries)) {
    stmt.run(k, v ?? "");
  }
}

function ensureColumn(
  db: DatabaseSync,
  table: string,
  column: string,
  definition: string,
) {
  const cols = db
    .prepare(`PRAGMA table_info(${table})`)
    .all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      brand TEXT NOT NULL,
      category TEXT NOT NULL,
      model TEXT,
      sku TEXT NOT NULL,
      price REAL NOT NULL,
      compare_price REAL,
      stock INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      featured INTEGER NOT NULL DEFAULT 0,
      description TEXT NOT NULL,
      features_json TEXT NOT NULL DEFAULT '[]',
      colors_json TEXT NOT NULL DEFAULT '[]',
      image_url TEXT NOT NULL,
      badge TEXT,
      rating REAL NOT NULL DEFAULT 5.0,
      reviews_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer',
      default_cep TEXT,
      default_address TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS coupons (
      code TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      value REAL NOT NULL,
      min_order REAL NOT NULL DEFAULT 0,
      max_uses INTEGER,
      uses INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      description TEXT NOT NULL DEFAULT '',
      expires_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_cpf TEXT,
      delivery_type TEXT NOT NULL,
      cep TEXT,
      address TEXT,
      city TEXT,
      state TEXT,
      payment_method TEXT NOT NULL,
      coupon_code TEXT,
      subtotal REAL NOT NULL,
      discount REAL NOT NULL DEFAULT 0,
      shipping_cost REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'pendente',
      tracking_code TEXT,
      notes TEXT,
      items_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS repair_orders (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_email TEXT,
      brand TEXT NOT NULL,
      model_ref TEXT NOT NULL,
      services_json TEXT NOT NULL DEFAULT '[]',
      description TEXT NOT NULL,
      delivery_mode TEXT NOT NULL,
      estimated_min REAL NOT NULL DEFAULT 0,
      estimated_max REAL NOT NULL DEFAULT 0,
      quoted_price REAL,
      status TEXT NOT NULL DEFAULT 'recebido',
      technician_notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      author_name TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT 'Ribeirão Preto – SP',
      rating INTEGER NOT NULL,
      comment TEXT NOT NULL,
      verified INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS leads (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      source TEXT NOT NULL,
      coupon_code TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT,
      subject TEXT NOT NULL DEFAULT 'Atendimento geral',
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'novo',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS abandoned_carts (
      id TEXT PRIMARY KEY,
      session_key TEXT NOT NULL UNIQUE,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      email TEXT,
      customer_name TEXT,
      items_json TEXT NOT NULL DEFAULT '[]',
      subtotal REAL NOT NULL DEFAULT 0,
      recovered INTEGER NOT NULL DEFAULT 0,
      reminder_sent_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS email_logs (
      id TEXT PRIMARY KEY,
      to_email TEXT NOT NULL,
      to_name TEXT,
      type TEXT NOT NULL,
      subject TEXT NOT NULL,
      html_body TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'caixa_saida_local',
      provider_info TEXT,
      related_code TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS marketing_campaigns (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      subject TEXT NOT NULL,
      headline TEXT NOT NULL,
      body_text TEXT NOT NULL,
      coupon_code TEXT,
      recipients_count INTEGER NOT NULL DEFAULT 0,
      trigger_type TEXT NOT NULL DEFAULT 'manual',
      status TEXT NOT NULL DEFAULT 'enviada',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS store_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  ensureColumn(db, "users", "cpf", "TEXT");
  ensureColumn(db, "users", "marketing_opt_in", "INTEGER NOT NULL DEFAULT 1");

  ensureColumn(db, "orders", "payment_status", "TEXT NOT NULL DEFAULT 'aguardando'");
  ensureColumn(db, "orders", "installments", "INTEGER NOT NULL DEFAULT 1");
  ensureColumn(db, "orders", "estimated_delivery_date", "TEXT");
  ensureColumn(db, "orders", "estimated_delivery_days", "INTEGER");
  ensureColumn(db, "orders", "package_weight_g", "INTEGER NOT NULL DEFAULT 360");
  ensureColumn(db, "orders", "package_dimensions", "TEXT");
  ensureColumn(db, "orders", "shipping_provider", "TEXT");
  ensureColumn(db, "orders", "tracking_events_json", "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn(db, "orders", "checkout_url", "TEXT");
  ensureColumn(db, "orders", "infinitepay_slug", "TEXT");
  ensureColumn(db, "orders", "infinitepay_nsu", "TEXT");
  ensureColumn(db, "orders", "infinitepay_receipt_url", "TEXT");
}

function syncImportedCatalog(db: DatabaseSync) {
  const seedPath = path.resolve(process.cwd(), "src", "server", "catalog-import.json");
  if (!fs.existsSync(seedPath)) return;

  type ImportedColor = { name: string; hex: string };
  type ImportedUpdated = {
    id: string;
    description: string;
    features: string[];
    colors: ImportedColor[];
    imageUrl: string;
    price: number;
    comparePrice: number | null;
  };
  type ImportedProduct = {
    id: string;
    slug: string;
    name: string;
    brand: string;
    category: string;
    model: string | null;
    sku: string;
    price: number;
    comparePrice: number | null;
    stock: number;
    active: number;
    featured: number;
    description: string;
    features: string[];
    colors: ImportedColor[];
    imageUrl: string;
    badge: string | null;
    rating: number;
    reviewsCount: number;
  };
  type CatalogImportFile = {
    version: string;
    updatedExisting?: ImportedUpdated[];
    importedProducts?: ImportedProduct[];
  };

  let data: CatalogImportFile;
  try {
    data = JSON.parse(fs.readFileSync(seedPath, "utf-8")) as CatalogImportFile;
  } catch {
    return;
  }

  if (!data.version) return;
  const currentRow = db
    .prepare("SELECT value FROM store_settings WHERE key = 'catalog_import_version' LIMIT 1")
    .get() as { value: string } | undefined;
  if (currentRow?.value === data.version) return;

  const updStmt = db.prepare(`
    UPDATE products
    SET description = ?,
        features_json = ?,
        colors_json = ?,
        image_url = ?,
        price = ?,
        compare_price = ?,
        updated_at = datetime('now')
    WHERE id = ?
  `);

  const slugOwnerStmt = db.prepare(
    "SELECT id FROM products WHERE slug = ? AND id != ? LIMIT 1",
  );

  const insStmt = db.prepare(`
    INSERT INTO products (
      id, slug, name, brand, category, model, sku, price, compare_price,
      stock, active, featured, description, features_json, colors_json,
      image_url, badge, rating, reviews_count
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      brand = excluded.brand,
      category = excluded.category,
      model = excluded.model,
      sku = excluded.sku,
      price = excluded.price,
      compare_price = excluded.compare_price,
      stock = excluded.stock,
      active = excluded.active,
      featured = excluded.featured,
      description = excluded.description,
      features_json = excluded.features_json,
      colors_json = excluded.colors_json,
      image_url = excluded.image_url,
      badge = excluded.badge,
      updated_at = datetime('now')
  `);

  db.exec("BEGIN");
  try {
    for (const u of data.updatedExisting ?? []) {
      updStmt.run(
        u.description,
        JSON.stringify(u.features ?? []),
        JSON.stringify(u.colors ?? []),
        u.imageUrl,
        u.price,
        u.comparePrice ?? null,
        u.id,
      );
    }

    for (const p of data.importedProducts ?? []) {
      const conflict = slugOwnerStmt.get(p.slug, p.id) as { id: string } | undefined;
      if (conflict) continue;
      insStmt.run(
        p.id,
        p.slug,
        p.name,
        p.brand,
        p.category,
        p.model ?? null,
        p.sku,
        p.price,
        p.comparePrice ?? null,
        p.stock,
        p.active ?? 1,
        p.featured ?? 0,
        p.description,
        JSON.stringify(p.features ?? []),
        JSON.stringify(p.colors ?? []),
        p.imageUrl,
        p.badge ?? null,
        p.rating ?? 4.8,
        p.reviewsCount ?? 2,
      );
    }

    db.prepare(`
      INSERT INTO store_settings (key, value, updated_at)
      VALUES ('catalog_import_version', ?, datetime('now'))
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
    `).run(data.version);

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

function seedIfEmpty(db: DatabaseSync) {
  const productCountRow = db
    .prepare("SELECT COUNT(*) as cnt FROM products")
    .get() as { cnt: number };

  if (productCountRow.cnt === 0) {
    const insertProduct = db.prepare(`
      INSERT INTO products (
        id, slug, name, brand, category, model, sku, price, compare_price,
        stock, active, featured, description, features_json, colors_json,
        image_url, badge, rating, reviews_count
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const seedProducts = [
      {
        id: "oak-holbrook-prizm",
        slug: "oakley-holbrook-prizm-ruby",
        name: "Holbrook Prizm Ruby",
        brand: "Oakley",
        category: "Óculos",
        model: "OO9102",
        sku: "OAK-OO9102-RB",
        price: 1290,
        comparePrice: 1590,
        stock: 9,
        featured: 1,
        description:
          "Ícone Oakley com lentes Prizm Ruby polarizadas. Estrutura O Matter ultraleve e resistente, com rebites metálicos frontais e encaixe de precisão.",
        features: [
          "Lente Prizm Polarizada",
          "Armação O Matter",
          "Proteção 100% UV400",
          "Nota Fiscal + Certificado",
        ],
        colors: [
          { name: "Matte Black / Ruby", hex: "#0a0a0a" },
          { name: "Polished Brown", hex: "#3a1f0d" },
          { name: "Crystal Clear", hex: "#d8e2eb" },
        ],
        imageUrl: "/images/product-holbrook.jpg",
        badge: "Mais vendido",
        rating: 4.9,
        reviewsCount: 3,
      },
      {
        id: "oak-juliet-x-metal",
        slug: "oakley-juliet-x-metal",
        name: "Juliet X-Metal",
        brand: "Oakley",
        category: "Óculos",
        model: "OO4015",
        sku: "OAK-OO4015-XM",
        price: 2490,
        comparePrice: 2890,
        stock: 2,
        featured: 1,
        description:
          "Edição colecionador X-Metal em liga de titânio fundido com lentes Plutonite Fire Iridium e dobradiças flex coupler originais.",
        features: [
          "Liga X-Metal Titanium",
          "Lente Plutonite Fire Iridium",
          "Tratamento Hidrofóbico",
          "Revisado na Oficina",
        ],
        colors: [
          { name: "Plasma / Fire", hex: "#ff6a00" },
          { name: "Carbon / Black", hex: "#1a1a1a" },
        ],
        imageUrl: "/images/product-juliet.jpg",
        badge: "Edição rara",
        rating: 5.0,
        reviewsCount: 2,
      },
      {
        id: "oak-radar-ev",
        slug: "oakley-radar-ev-path",
        name: "Radar EV Path",
        brand: "Oakley",
        category: "Óculos",
        model: "OO9208",
        sku: "OAK-OO9208-RD",
        price: 1690,
        comparePrice: 1890,
        stock: 6,
        featured: 1,
        description:
          "Performance esportiva com campo de visão superior expandido. Ideal para ciclismo, corrida, triatlo e treino ao ar livre.",
        features: [
          "Prizm Road Shield",
          "Ventilação ativa",
          "Nose pads Unobtainium",
          "Antiembaçante",
        ],
        colors: [
          { name: "Matte Black / Prizm", hex: "#0a0a0a" },
          { name: "Polished White", hex: "#ffffff" },
          { name: "Retina Burn", hex: "#d8ff00" },
        ],
        imageUrl: "/images/product-radar.jpg",
        badge: "Esporte",
        rating: 4.9,
        reviewsCount: 2,
      },
      {
        id: "rb-aviator-classic",
        slug: "rayban-aviator-classic",
        name: "Aviator Classic",
        brand: "Ray-Ban",
        category: "Óculos",
        model: "RB3025",
        sku: "RB-3025-G15",
        price: 990,
        comparePrice: 1190,
        stock: 11,
        featured: 1,
        description:
          "O clássico atemporal Ray-Ban Aviator com lentes em cristal verde G-15 de alta clareza óptica e armação metálica dourada.",
        features: [
          "Lente Cristal G-15",
          "Armação Metal Gold",
          "Proteção UV400",
          "Made in Italy",
        ],
        colors: [
          { name: "Gold / Green G-15", hex: "#cba43c" },
          { name: "Silver / Mirror", hex: "#c0c4c9" },
        ],
        imageUrl: "/images/product-aviator.jpg",
        badge: "Clássico",
        rating: 4.9,
        reviewsCount: 2,
      },
      {
        id: "rb-wayfarer-classic",
        slug: "rayban-wayfarer-classic",
        name: "Wayfarer Classic",
        brand: "Ray-Ban",
        category: "Óculos",
        model: "RB2140",
        sku: "RB-2140-POL",
        price: 890,
        comparePrice: 1050,
        stock: 8,
        featured: 1,
        description:
          "Wayfarer original em acetato italiano polido à mão e lentes polarizadas. Design icônico para qualquer ocasião.",
        features: [
          "Acetato Premium",
          "Lente Polarizada",
          "Proteção UV400",
          "Made in Italy",
        ],
        colors: [
          { name: "Black / G-15", hex: "#0a0a0a" },
          { name: "Tortoise", hex: "#5b3a1e" },
        ],
        imageUrl: "/images/product-wayfarer.jpg",
        badge: "Original Italy",
        rating: 4.8,
        reviewsCount: 1,
      },
      {
        id: "oak-frogskins-matte",
        slug: "oakley-frogskins-prizm-black",
        name: "Frogskins Prizm Black",
        brand: "Oakley",
        category: "Óculos",
        model: "OO9013",
        sku: "OAK-OO9013-FB",
        price: 840,
        comparePrice: 980,
        stock: 5,
        featured: 0,
        description:
          "Silhueta retrô dos anos 80 atualizada com lentes Prizm Black. Leveza extrema para uso urbano e praia.",
        features: [
          "Lente Prizm Black",
          "Armação O Matter",
          "Peso ultraleve",
          "UV400",
        ],
        colors: [
          { name: "Matte Black", hex: "#0a0a0a" },
          { name: "Olive Ink", hex: "#2d5a3d" },
        ],
        imageUrl: "/images/hero-glasses.jpg",
        badge: null,
        rating: 4.8,
        reviewsCount: 1,
      },
      {
        id: "oak-jawbreaker-cycling",
        slug: "oakley-jawbreaker-prizm-road",
        name: "Jawbreaker Prizm Road",
        brand: "Oakley",
        category: "Óculos",
        model: "OO9290",
        sku: "OAK-OO9290-JB",
        price: 1790,
        comparePrice: 2050,
        stock: 3,
        featured: 0,
        description:
          "Desenvolvido para ciclismo de alta performance com sistema Switchlock para troca instantânea de lentes e hastes ajustáveis.",
        features: [
          "Sistema Switchlock",
          "Hastes com 3 ajustes",
          "Prizm Road",
          "Ventilação Surge Port",
        ],
        colors: [
          { name: "Cavendish / Black", hex: "#c41a1a" },
          { name: "Matte Black", hex: "#0a0a0a" },
        ],
        imageUrl: "/images/product-radar.jpg",
        badge: "Pro Cycling",
        rating: 5.0,
        reviewsCount: 1,
      },
      {
        id: "prada-linea-rossa",
        slug: "prada-linea-rossa-impavid",
        name: "Linea Rossa PS01XS",
        brand: "Prada",
        category: "Óculos",
        model: "PS01XS",
        sku: "PRD-PS01XS-BK",
        price: 1850,
        comparePrice: 2190,
        stock: 3,
        featured: 0,
        description:
          "Design italiano esportivo-luxo da linha Prada Linea Rossa com detalhe vermelho emblemático na haste e lentes polarizadas.",
        features: [
          "Linha Prada Linea Rossa",
          "Lentes Polarizadas",
          "Acabamento Soft-Touch",
          "Case Exclusivo",
        ],
        colors: [
          { name: "Rubber Black / Red", hex: "#0a0a0a" },
          { name: "Anthracite", hex: "#383b42" },
        ],
        imageUrl: "/images/hero-glasses.jpg",
        badge: "Luxo",
        rating: 4.9,
        reviewsCount: 1,
      },
      {
        id: "carrera-champion",
        slug: "carrera-champion-1014",
        name: "Carrera 1014/S",
        brand: "Carrera",
        category: "Óculos",
        model: "CA1014",
        sku: "CAR-1014-GD",
        price: 940,
        comparePrice: 1120,
        stock: 4,
        featured: 0,
        description:
          "Aviador geométrico da Carrera com ponte dupla icônica, logotipo C central e lentes degradê com proteção solar total.",
        features: [
          "Ponte Dupla Signature",
          "Lentes Degradê UV400",
          "Acetato + Metal",
          "Original Safilo",
        ],
        colors: [
          { name: "Black / Gold", hex: "#cba43c" },
          { name: "Matte Black", hex: "#0a0a0a" },
        ],
        imageUrl: "/images/product-aviator.jpg",
        badge: null,
        rating: 4.8,
        reviewsCount: 1,
      },
      // Lentes de reposição
      {
        id: "lens-oak-holbrook-prizm-ruby",
        slug: "lente-oakley-holbrook-prizm-ruby",
        name: "Lente Holbrook Prizm Ruby",
        brand: "Oakley",
        category: "Lentes",
        model: "OO9102",
        sku: "LEN-OO9102-RBY",
        price: 390,
        comparePrice: 460,
        stock: 14,
        featured: 1,
        description:
          "Par de lentes de reposição Prizm Ruby polarizadas para Oakley Holbrook OO9102. Realça contraste, reduz brilho e encaixa com precisão milimétrica.",
        features: [
          "Tecnologia Prizm",
          "Polarizada Antirreflexo",
          "Corte de Precisão OO9102",
          "Instalação Grátis na Oficina",
        ],
        colors: [
          { name: "Prizm Ruby", hex: "#a8324a" },
          { name: "Prizm Black", hex: "#1a1a1a" },
          { name: "Prizm Sapphire", hex: "#2a4d8a" },
        ],
        imageUrl: "/images/product-lenses-kit.jpg",
        badge: "Reposição",
        rating: 4.9,
        reviewsCount: 2,
      },
      {
        id: "lens-oak-juliet-fire",
        slug: "lente-oakley-juliet-fire-iridium",
        name: "Lente Juliet Fire Iridium",
        brand: "Oakley",
        category: "Lentes",
        model: "OO4015",
        sku: "LEN-OO4015-FIR",
        price: 490,
        comparePrice: 560,
        stock: 7,
        featured: 1,
        description:
          "Lente Fire Iridium polarizada para Oakley Juliet OO4015. Espelhamento dourado/rubi clássico com proteção balística Plutonite.",
        features: [
          "Iridium Mirror Coating",
          "Polarizada",
          "Plutonite 100% UV",
          "Hidrofóbica",
        ],
        colors: [
          { name: "Fire Iridium", hex: "#ff7a1a" },
          { name: "Ice Iridium", hex: "#8ad0ff" },
          { name: "Ruby Iridium", hex: "#c41a1a" },
        ],
        imageUrl: "/images/product-lenses-kit.jpg",
        badge: "X-Metal",
        rating: 5.0,
        reviewsCount: 2,
      },
      {
        id: "lens-rb-aviator-g15",
        slug: "lente-rayban-aviator-g15",
        name: "Lente Aviator Cristal G-15",
        brand: "Ray-Ban",
        category: "Lentes",
        model: "RB3025",
        sku: "LEN-RB3025-G15",
        price: 290,
        comparePrice: 340,
        stock: 10,
        featured: 1,
        description:
          "Par de lentes em cristal verde G-15 compatível com Ray-Ban Aviator RB3025 (tamanhos 55, 58 e 62mm). Mantém fidelidade natural de cores.",
        features: [
          "Cristal G-15",
          "Tamanhos 55 / 58 / 62",
          "100% UV",
          "Troca Rápida em RP",
        ],
        colors: [
          { name: "G-15 Verde", hex: "#2a4d3a" },
          { name: "B-15 Marrom", hex: "#4d3a2a" },
          { name: "Espelhada Prata", hex: "#c0c4c9" },
        ],
        imageUrl: "/images/product-lenses-kit.jpg",
        badge: null,
        rating: 4.8,
        reviewsCount: 1,
      },
      {
        id: "lens-rb-wayfarer-polarized",
        slug: "lente-rayban-wayfarer-polarizada",
        name: "Lente Wayfarer Polarizada",
        brand: "Ray-Ban",
        category: "Lentes",
        model: "RB2140",
        sku: "LEN-RB2140-POL",
        price: 320,
        comparePrice: 380,
        stock: 8,
        featured: 0,
        description:
          "Lente polarizada de reposição para Ray-Ban Wayfarer RB2140 (50mm e 54mm). Elimina reflexos de asfalto e água.",
        features: [
          "Polarizada HD",
          "Anti-risco",
          "UV400",
          "Encaixe Perfeito",
        ],
        colors: [
          { name: "Verde Clássico", hex: "#1d3a2a" },
          { name: "Marrom B-15", hex: "#3a2a1d" },
        ],
        imageUrl: "/images/product-lenses-kit.jpg",
        badge: null,
        rating: 4.7,
        reviewsCount: 1,
      },
      {
        id: "lens-oak-radar-prizm-road",
        slug: "lente-oakley-radar-prizm-road",
        name: "Lente Radar EV Prizm Road",
        brand: "Oakley",
        category: "Lentes",
        model: "OO9208",
        sku: "LEN-OO9208-PR",
        price: 420,
        comparePrice: 490,
        stock: 6,
        featured: 1,
        description:
          "Lente shield Prizm Road original para Radar EV Path OO9208. Projetada para realçar imperfeições do asfalto e mudanças de sombra.",
        features: [
          "Prizm Road",
          "Revestimento Hidrofóbico",
          "Anti-impacto",
          "Encaixe Rápido",
        ],
        colors: [
          { name: "Prizm Road", hex: "#c44a2a" },
          { name: "Prizm Trail", hex: "#a8843a" },
        ],
        imageUrl: "/images/product-lenses-kit.jpg",
        badge: "Ciclismo",
        rating: 4.9,
        reviewsCount: 1,
      },
      // Acessórios & Kits de manutenção
      {
        id: "acc-borrachas-oakley",
        slug: "kit-borrachas-oakley",
        name: "Kit Borrachas Unobtainium Oakley",
        brand: "Oakley",
        category: "Acessórios",
        model: "OO4015",
        sku: "ACC-UNOB-KIT",
        price: 89,
        comparePrice: 119,
        stock: 22,
        featured: 0,
        description:
          "Kit completo com earsocks, nose pads e orbital gaskets em Unobtainium original para linhas Juliet, Romeo, Penny, Radar e Flak.",
        features: [
          "Unobtainium Original",
          "Alta Aderência ao Suor",
          "Vários Modelos Oakley",
          "Fácil Instalação",
        ],
        colors: [
          { name: "Preta", hex: "#0a0a0a" },
          { name: "Vermelha Ignition", hex: "#c41a1a" },
          { name: "Azul", hex: "#2a4d8a" },
        ],
        imageUrl: "/images/workshop-repair.jpg",
        badge: "Manutenção",
        rating: 4.9,
        reviewsCount: 2,
      },
      {
        id: "acc-parafusos",
        slug: "kit-parafusos-oculos",
        name: "Kit Parafusos & Chaves Inox Pro",
        brand: "Oakley",
        category: "Acessórios",
        model: "OO9102",
        sku: "ACC-SCREW-PRO",
        price: 49,
        comparePrice: 69,
        stock: 30,
        featured: 0,
        description:
          "Kit técnico com parafusos Torx T5/T6 em aço inox, pinos centrais e micro-chaves de precisão para Oakley X-Metal, Ray-Ban e outras marcas.",
        features: [
          "Aço Inox Anti-ferrugem",
          "Chaves Torx T5 / T6",
          "Compatível X-Metal & Ray-Ban",
          "Estojo Organizador",
        ],
        colors: [{ name: "Inox Prata", hex: "#a8acb1" }],
        imageUrl: "/images/workshop-repair.jpg",
        badge: null,
        rating: 4.8,
        reviewsCount: 1,
      },
    ];

    for (const p of seedProducts) {
      insertProduct.run(
        p.id,
        p.slug,
        p.name,
        p.brand,
        p.category,
        p.model,
        p.sku,
        p.price,
        p.comparePrice,
        p.stock,
        p.featured,
        p.description,
        JSON.stringify(p.features),
        JSON.stringify(p.colors),
        p.imageUrl,
        p.badge,
        p.rating,
        p.reviewsCount,
      );
    }
  }

  const couponCount = db
    .prepare("SELECT COUNT(*) as cnt FROM coupons")
    .get() as { cnt: number };
  if (couponCount.cnt === 0) {
    const insCoupon = db.prepare(`
      INSERT INTO coupons (code, type, value, min_order, max_uses, uses, active, description)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?)
    `);
    insCoupon.run("DOUGLAS10", "percent", 10, 0, 500, 14, "10% OFF na primeira compra");
    insCoupon.run("OAKLEY15", "percent", 15, 1500, 100, 4, "15% OFF em compras acima de R$ 1.500");
    insCoupon.run("RIBEIRAO50", "fixed", 50, 350, 200, 7, "R$ 50 OFF para compras acima de R$ 350");
  }

  const usersCount = db
    .prepare("SELECT COUNT(*) as cnt FROM users")
    .get() as { cnt: number };
  if (usersCount.cnt === 0) {
    const insUser = db.prepare(`
      INSERT INTO users (id, name, email, phone, password_hash, role, default_cep, default_address)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insUser.run(
      "usr-admin-douglas",
      "Douglas Silva (Admin)",
      "admin@douglasxports.com.br",
      "(16) 99386-2154",
      hashPassword("Douglas@2026"),
      "admin",
      "14010-170",
      "Rua Garibaldi, 190, Sala 2 — Centro, Ribeirão Preto - SP",
    );
    insUser.run(
      "usr-cliente-demo",
      "Rafael Andrade",
      "cliente@exemplo.com",
      "(16) 99123-4567",
      hashPassword("Cliente@123"),
      "customer",
      "14025-120",
      "Av. Independência, 1850 — Jardim Sumaré, Ribeirão Preto - SP",
    );
  }

  const ordersCount = db
    .prepare("SELECT COUNT(*) as cnt FROM orders")
    .get() as { cnt: number };
  if (ordersCount.cnt === 0) {
    const insOrder = db.prepare(`
      INSERT INTO orders (
        id, code, user_id, customer_name, customer_email, customer_phone,
        delivery_type, cep, address, city, state, payment_method, coupon_code,
        subtotal, discount, shipping_cost, total, status, tracking_code, notes, items_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insOrder.run(
      "ord-seed-1001",
      "PED-2026-1001",
      "usr-cliente-demo",
      "Rafael Andrade",
      "cliente@exemplo.com",
      "(16) 99123-4567",
      "motoboy_rp",
      "14025-120",
      "Av. Independência, 1850 — Jardim Sumaré",
      "Ribeirão Preto",
      "SP",
      "pix",
      "DOUGLAS10",
      1290,
      193.5,
      0,
      1096.5,
      "entregue",
      "MOTOBOY-RP-884",
      "Entregue no período da tarde",
      JSON.stringify([
        {
          productId: "oak-holbrook-prizm",
          slug: "oakley-holbrook-prizm-ruby",
          name: "Holbrook Prizm Ruby",
          brand: "Oakley",
          color: "Matte Black / Ruby",
          qty: 1,
          unitPrice: 1290,
          imageUrl: "/images/product-holbrook.jpg",
        },
      ]),
      "2026-11-18 14:22:00",
    );

    insOrder.run(
      "ord-seed-1002",
      "PED-2026-1002",
      null,
      "Camila Borges",
      "camila.borges@email.com",
      "(16) 98842-1190",
      "correios_sedex",
      "01310-100",
      "Av. Paulista, 1200 — Bela Vista",
      "São Paulo",
      "SP",
      "cartao_credito",
      null,
      890,
      0,
      0,
      890,
      "enviado",
      "BR948271645SP",
      "Postado com seguro total",
      JSON.stringify([
        {
          productId: "rb-wayfarer-classic",
          slug: "rayban-wayfarer-classic",
          name: "Wayfarer Classic",
          brand: "Ray-Ban",
          color: "Black / G-15",
          qty: 1,
          unitPrice: 890,
          imageUrl: "/images/product-wayfarer.jpg",
        },
      ]),
      "2026-12-01 10:15:00",
    );

    insOrder.run(
      "ord-seed-1003",
      "PED-2026-1003",
      "usr-cliente-demo",
      "Rafael Andrade",
      "cliente@exemplo.com",
      "(16) 99123-4567",
      "retirada_rp",
      "14025-120",
      "Retirada na Oficina — Centro, Ribeirão Preto",
      "Ribeirão Preto",
      "SP",
      "pix",
      null,
      479,
      23.95,
      0,
      455.05,
      "preparando",
      null,
      "Lentes já separadas para instalação na retirada",
      JSON.stringify([
        {
          productId: "lens-oak-holbrook-prizm-ruby",
          slug: "lente-oakley-holbrook-prizm-ruby",
          name: "Lente Holbrook Prizm Ruby",
          brand: "Oakley",
          color: "Prizm Ruby",
          qty: 1,
          unitPrice: 390,
          imageUrl: "/images/product-lenses-kit.jpg",
        },
        {
          productId: "acc-borrachas-oakley",
          slug: "kit-borrachas-oakley",
          name: "Kit Borrachas Unobtainium Oakley",
          brand: "Oakley",
          color: "Preta",
          qty: 1,
          unitPrice: 89,
          imageUrl: "/images/workshop-repair.jpg",
        },
      ]),
      "2026-12-04 16:40:00",
    );
  }

  const repairsCount = db
    .prepare("SELECT COUNT(*) as cnt FROM repair_orders")
    .get() as { cnt: number };
  if (repairsCount.cnt === 0) {
    const insRepair = db.prepare(`
      INSERT INTO repair_orders (
        id, code, user_id, customer_name, customer_phone, customer_email,
        brand, model_ref, services_json, description, delivery_mode,
        estimated_min, estimated_max, quoted_price, status, technician_notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insRepair.run(
      "rep-seed-0101",
      "OS-2026-0101",
      "usr-cliente-demo",
      "Rafael Andrade",
      "(16) 99123-4567",
      "cliente@exemplo.com",
      "Oakley",
      "Juliet OO4015",
      JSON.stringify(["troca_lentes", "borrachas_unobtainium", "parafusos_charneira"]),
      "Lentes antigas riscadas e ponte central frouxa precisando de pinos novos e kit de borrachas pretas.",
      "balcao_rp",
      290,
      750,
      580,
      "pronto",
      "Troca do flex coupler central, kit Unobtainium preto e lentes Fire Iridium finalizadas e higienizadas.",
      "2026-12-02 11:00:00",
    );

    insRepair.run(
      "rep-seed-0102",
      "OS-2026-0102",
      null,
      "Diego Martins",
      "(16) 99701-3344",
      "diego.martins@email.com",
      "Oakley",
      "Romeo 2 X-Metal",
      JSON.stringify(["reforma_pintura", "limpeza_polimento"]),
      "Armação X-Metal com oxidação leve e pintura descascando nas hastes.",
      "balcao_rp",
      250,
      510,
      360,
      "em_manutencao",
      "Em processo de jateamento fino e acabamento Titanium.",
      "2026-12-03 15:20:00",
    );

    insRepair.run(
      "rep-seed-0103",
      "OS-2026-0103",
      null,
      "Marcelo Ferreira",
      "(11) 98211-9045",
      "marcelo.f@email.com",
      "Ray-Ban",
      "Aviator RB3025",
      JSON.stringify(["solda_armacao", "parafusos_charneira"]),
      "Charneira direita soltou da ponte superior, necessita solda fina e alinhamento.",
      "correios",
      185,
      440,
      null,
      "em_analise",
      "Recebido via Correios em Ribeirão Preto, em avaliação na bancada.",
      "2026-12-04 09:30:00",
    );
  }

  const reviewsCount = db
    .prepare("SELECT COUNT(*) as cnt FROM reviews")
    .get() as { cnt: number };
  if (reviewsCount.cnt === 0) {
    const insRev = db.prepare(`
      INSERT INTO reviews (id, product_id, author_name, city, rating, comment, verified)
      VALUES (?, ?, ?, ?, ?, ?, 1)
    `);
    insRev.run(
      "rev-1",
      "oak-holbrook-prizm",
      "Rafael Andrade",
      "Ribeirão Preto – SP",
      5,
      "Atendimento impecável e óculos 100% original com nota fiscal. Retirei no mesmo dia em Ribeirão!",
    );
    insRev.run(
      "rev-2",
      "oak-holbrook-prizm",
      "Lucas Oliveira",
      "Sertãozinho – SP",
      5,
      "A lente Prizm Ruby faz muita diferença no sol forte. Entrega por motoboy super rápida.",
    );
    insRev.run(
      "rev-3",
      "oak-holbrook-prizm",
      "Fernando Costa",
      "Campinas – SP",
      5,
      "Chegou muito bem embalado via SEDEX com código de rastreio e garantia.",
    );
    insRev.run(
      "rev-4",
      "oak-juliet-x-metal",
      "Diego Martins",
      "Ribeirão Preto – SP",
      5,
      "Peça de colecionador impecável, alinhamento perfeito e lentes Fire Iridium originais.",
    );
    insRev.run(
      "rev-5",
      "oak-juliet-x-metal",
      "Thiago Rezende",
      "São Paulo – SP",
      5,
      "Difícil achar Juliet revisada e com garantia real. A Douglas Xports é referência!",
    );
    insRev.run(
      "rev-6",
      "oak-radar-ev",
      "Larissa Souza",
      "Ribeirão Preto – SP",
      5,
      "Uso nos pedais na rodovia aqui em Ribeirão, não embaça nada e a leitura do asfalto é absurda.",
    );
    insRev.run(
      "rev-7",
      "rb-aviator-classic",
      "Mariana Alves",
      "Franca – SP",
      5,
      "Lente G-15 em cristal faz toda diferença. Atendimento atencioso pelo WhatsApp.",
    );
    insRev.run(
      "rev-8",
      "rb-wayfarer-classic",
      "Camila Borges",
      "São Paulo – SP",
      5,
      "Comprei o Wayfarer aqui e amei. Embalagem caprichada e preço melhor que nas óticas grandes.",
    );
    insRev.run(
      "rev-9",
      "lens-oak-holbrook-prizm-ruby",
      "Bruno Henrique",
      "Ribeirão Preto – SP",
      5,
      "Levei meu Holbrook na oficina e já colocaram as lentes na hora. Ficou zero bala!",
    );
    insRev.run(
      "rev-10",
      "lens-oak-juliet-fire",
      "Gustavo Mendes",
      "Araraquara – SP",
      5,
      "Encaixe perfeito na minha Juliet, brilho característico Fire Iridium.",
    );
  }

  const leadsCount = db
    .prepare("SELECT COUNT(*) as cnt FROM leads")
    .get() as { cnt: number };
  if (leadsCount.cnt === 0) {
    const insLead = db.prepare(`
      INSERT INTO leads (id, email, source, coupon_code) VALUES (?, ?, ?, ?)
    `);
    insLead.run("lead-1", "carlos.rp@email.com", "newsletter", "DOUGLAS10");
    insLead.run("lead-2", "patricia.lima@email.com", "exit_intent", "DOUGLAS10");
  }

  const msgCount = db
    .prepare("SELECT COUNT(*) as cnt FROM contact_messages")
    .get() as { cnt: number };
  if (msgCount.cnt === 0) {
    db.prepare(`
      INSERT INTO contact_messages (id, name, email, phone, subject, message, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      "msg-1",
      "Eduardo Santos",
      "eduardo.santos@email.com",
      "(16) 99455-2211",
      "Orçamento de reforma",
      "Tenho um Oakley Penny que precisa trocar as borrachas e lentes. Posso levar na loja amanhã?",
      "novo",
    );
  }

  const defaultSettings: Record<string, string> = {
    origin_cep: "14010170",
    abandoned_cart_minutes: "15",
    auto_email_enabled: "1",
    auto_promo_on_coupon: "1",
    correios_api_token: "",
    melhor_envio_token: "",
    infinitepay_handle: "",
    infinitepay_api_key: "",
    infinitepay_site_url: "",
    smtp_host: "",
    smtp_port: "587",
    smtp_user: "",
    smtp_pass: "",
    smtp_from: "Douglas Xports <contato@douglasxports.com.br>",
  };
  const insSetting = db.prepare(`
    INSERT OR IGNORE INTO store_settings (key, value) VALUES (?, ?)
  `);
  for (const [k, v] of Object.entries(defaultSettings)) {
    insSetting.run(k, v);
  }

  // Backfill exact delivery dates & Correios tracking timeline on seeded orders if missing
  db.prepare(`
    UPDATE orders
    SET payment_status = 'aprovado',
        estimated_delivery_date = '2026-11-19',
        estimated_delivery_days = 1,
        package_weight_g = 360,
        package_dimensions = '18x12x8 cm',
        shipping_provider = 'Motoboy Expresso RP',
        tracking_events_json = ?
    WHERE code = 'PED-2026-1001' AND (tracking_events_json = '[]' OR tracking_events_json IS NULL)
  `).run(
    JSON.stringify([
      {
        date: "2026-11-18 14:22",
        location: "Ribeirão Preto – SP",
        status: "Pedido recebido",
        detail: "Pagamento PIX confirmado automaticamente.",
      },
      {
        date: "2026-11-18 16:05",
        location: "Centro, Ribeirão Preto – SP",
        status: "Saiu para entrega (Motoboy)",
        detail: "Entregador local a caminho do Jardim Sumaré.",
      },
      {
        date: "2026-11-18 17:18",
        location: "Ribeirão Preto – SP",
        status: "Objeto entregue ao destinatário",
        detail: "Entregue em mãos com sucesso.",
      },
    ]),
  );

  db.prepare(`
    UPDATE orders
    SET payment_status = 'aprovado',
        installments = 6,
        estimated_delivery_date = '2026-12-08',
        estimated_delivery_days = 2,
        package_weight_g = 360,
        package_dimensions = '18x12x8 cm',
        shipping_provider = 'Correios SEDEX (03220)',
        tracking_events_json = ?
    WHERE code = 'PED-2026-1002' AND (tracking_events_json = '[]' OR tracking_events_json IS NULL)
  `).run(
    JSON.stringify([
      {
        date: "2026-12-01 10:15",
        location: "Ribeirão Preto – SP",
        status: "Pedido confirmado",
        detail: "Pagamento aprovado em 6x sem juros.",
      },
      {
        date: "2026-12-01 15:40",
        location: "AGF Centro — Ribeirão Preto/SP",
        status: "Objeto postado nos Correios",
        detail: "Código de rastreio BR948271645SP · SEDEX segurado.",
      },
      {
        date: "2026-12-02 07:10",
        location: "CTE Ribeirão Preto -> CTE Vila Maria/SP",
        status: "Objeto em trânsito",
        detail: "Encaminhado para unidade de tratamento em São Paulo – SP.",
      },
    ]),
  );

  db.prepare(`
    UPDATE orders
    SET payment_status = 'aprovado',
        estimated_delivery_date = '2026-12-05',
        estimated_delivery_days = 0,
        package_weight_g = 280,
        package_dimensions = '18x12x8 cm',
        shipping_provider = 'Retirada na Oficina — Centro RP',
        tracking_events_json = ?
    WHERE code = 'PED-2026-1003' AND (tracking_events_json = '[]' OR tracking_events_json IS NULL)
  `).run(
    JSON.stringify([
      {
        date: "2026-12-04 16:40",
        location: "Ribeirão Preto – SP",
        status: "Pedido confirmado",
        detail: "Pagamento PIX confirmado.",
      },
      {
        date: "2026-12-04 17:15",
        location: "Oficina Douglas Xports — Centro RP",
        status: "Em separação na bancada",
        detail: "Lentes separadas para instalação na retirada.",
      },
    ]),
  );

  const cartsCount = db
    .prepare("SELECT COUNT(*) as cnt FROM abandoned_carts")
    .get() as { cnt: number };
  if (cartsCount.cnt === 0) {
    db.prepare(`
      INSERT INTO abandoned_carts (
        id, session_key, user_id, email, customer_name, items_json, subtotal, recovered, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, datetime('now', '-2 hours'), datetime('now', '-2 hours'))
    `).run(
      "cart-seed-1",
      "seed-session-carlos",
      null,
      "carlos.rp@email.com",
      "Carlos Henrique",
      JSON.stringify([
        {
          productId: "oak-radar-ev",
          name: "Radar EV Path",
          brand: "Oakley",
          color: "Matte Black / Prizm",
          qty: 1,
          price: 1690,
          imageUrl: "/images/product-radar.jpg",
        },
      ]),
      1690,
    );
  }
}
