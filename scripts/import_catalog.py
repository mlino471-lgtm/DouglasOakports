#!/usr/bin/env python3
"""
Importador de catálogo real para a loja Douglas Xports.
Coleta produtos, variações, descrições e fotos em alta resolução de:
- King of Lenses (https://www.kingoflenses.com.br — API pública Shopify)
- Eba Imports (https://www.ebaimports.com.br — API pública Tray)

Execução:
  C:\\Users\\PC\\.gemini\\antigravity\\scratch\\catalogo-scraper\\.venv\\Scripts\\python.exe scripts/import_catalog.py
"""

from __future__ import annotations

import hashlib
import io
import json
import os
import re
import sqlite3
import sys
import time
import unicodedata
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

import requests
from bs4 import BeautifulSoup
from PIL import Image, ImageStat

BASE_DIR = Path(__file__).resolve().parent.parent
IMG_DIR = BASE_DIR / "public" / "images" / "catalogo"
SEED_JSON_PATH = BASE_DIR / "src" / "server" / "catalog-import.json"
DB_PATH = BASE_DIR / "data" / "douglas-oakports.db"
CATALOG_VERSION = "v1-eba-kol"

HEADERS = {
    "User-Agent": "DouglasXportsCatalogImporter/1.0 (+https://douglasxports.com.br)",
    "Accept": "application/json, text/plain, */*",
    "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
}

RATE_DELAY = 0.35
TIMEOUT = 20

SESSION = requests.Session()
SESSION.headers.update(HEADERS)

COLOR_MAP: list[tuple[str, str]] = [
    ("ruby", "#b91c1c"),
    ("rubi", "#b91c1c"),
    ("vermelh", "#dc2626"),
    ("red", "#dc2626"),
    ("ignition", "#dc2626"),
    ("fire", "#ea580c"),
    ("laranja", "#ea580c"),
    ("orange", "#ea580c"),
    ("24k", "#ca8a04"),
    ("gold", "#ca8a04"),
    ("dourad", "#ca8a04"),
    ("amarel", "#eab308"),
    ("yellow", "#eab308"),
    ("ice", "#0284c7"),
    ("sapphire", "#2563eb"),
    ("safira", "#2563eb"),
    ("azul", "#2563eb"),
    ("blue", "#2563eb"),
    ("jade", "#15803d"),
    ("emerald", "#10b981"),
    ("esmeralda", "#10b981"),
    ("g-15", "#2a4d3a"),
    ("g15", "#2a4d3a"),
    ("verde", "#15803d"),
    ("green", "#15803d"),
    ("violet", "#7c3aed"),
    ("roxo", "#7c3aed"),
    ("purple", "#7c3aed"),
    ("rosa", "#db2777"),
    ("pink", "#db2777"),
    ("rose", "#e11d48"),
    ("chrom", "#94a3b8"),
    ("cromad", "#94a3b8"),
    ("prata", "#94a3b8"),
    ("silver", "#94a3b8"),
    ("titanium", "#64748b"),
    ("cinza", "#6b7280"),
    ("grey", "#6b7280"),
    ("gray", "#6b7280"),
    ("fume", "#1f2937"),
    ("fumê", "#1f2937"),
    ("black", "#111827"),
    ("pret", "#111827"),
    ("dark", "#111827"),
    ("marrom", "#78350f"),
    ("brown", "#78350f"),
    ("bronze", "#92400e"),
    ("b15", "#78350f"),
    ("b-15", "#78350f"),
    ("tortoise", "#5b3a1e"),
    ("branc", "#e5e7eb"),
    ("white", "#e5e7eb"),
    ("clear", "#cbd5e1"),
    ("transp", "#cbd5e1"),
    ("foto", "#94a3b8"),
]


def slugify(text: str, max_len: int = 72) -> str:
    norm = unicodedata.normalize("NFD", text or "")
    ascii_text = "".join(ch for ch in norm if unicodedata.category(ch) != "Mn")
    clean = re.sub(r"[^a-zA-Z0-9]+", "-", ascii_text.lower()).strip("-")
    clean = re.sub(r"-{2,}", "-", clean)
    return clean[:max_len].strip("-") or "produto"


def color_hex(name: str) -> str:
    low = (name or "").lower()
    for key, hx in COLOR_MAP:
        if key in low:
            return hx
    return "#1f2937"


def fetch_json(url: str, params: dict[str, Any] | None = None, retries: int = 3) -> Any:
    last_err: Exception | None = None
    for attempt in range(retries):
        try:
            time.sleep(RATE_DELAY)
            resp = SESSION.get(url, params=params, timeout=TIMEOUT)
            if resp.status_code == 429:
                wait = 2.5 * (attempt + 1)
                print(f"[rate-limit] 429 em {url}, aguardando {wait}s...")
                time.sleep(wait)
                continue
            resp.raise_for_status()
            return resp.json()
        except Exception as exc:
            last_err = exc
            time.sleep(1.0 * (attempt + 1))
    raise RuntimeError(f"Falha HTTP ao consultar {url}: {last_err}")


def clean_html_text(html: str | None) -> str:
    if not html:
        return ""
    soup = BeautifulSoup(html, "html.parser")
    for tag in soup(["script", "style", "iframe"]):
        tag.decompose()
    raw = soup.get_text(" ", strip=True)
    # Remove menções nominais e URLs dos sites de origem
    patterns = [
        (r"https?://(?:www\.)?(?:ebaimports|kingoflenses)\.com\.br[^\s]*", "Douglas Xports"),
        (r"\beba\s*imports\b", "Douglas Xports"),
        (r"\bking\s*of\s*lenses\b", "Douglas Xports"),
        (r"\bebaimports\.com\.br\b", "douglasxports.com.br"),
        (r"\bkingoflenses\.com\.br\b", "douglasxports.com.br"),
        (r"\bkingoflenses\b", "Douglas Xports"),
        (r"\bebaimports\b", "Douglas Xports"),
    ]
    text = raw
    for pat, repl in patterns:
        text = re.sub(pat, repl, text, flags=re.IGNORECASE)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def build_description(
    raw_html: str | None,
    title: str,
    brand: str,
    category: str,
    model: str | None,
    colors: list[dict[str, str]],
) -> str:
    cleaned = clean_html_text(raw_html)
    # Remove frases muito genéricas ou repetitivas no começo se houver
    cleaned = re.sub(r"^(descrição|detalhes do produto)\s*[:\-–]*\s*", "", cleaned, flags=re.IGNORECASE).strip()

    color_preview = ", ".join(c["name"] for c in colors[:3]) if colors else "padrão"
    model_txt = f" (Ref. {model})" if model else ""

    if len(cleaned) >= 140:
        if len(cleaned) > 640:
            cut = cleaned[:637]
            if " " in cut:
                cut = cut.rsplit(" ", 1)[0]
            cleaned = cut.rstrip(".,;:- ") + "..."
        return cleaned

    if category == "Lentes":
        extra = (
            f"Par de lentes de reposição compatíveis com {brand} {title}{model_txt}. "
            f"Fabricadas com corte de precisão a laser, proteção solar 100% UV400, alta definição óptica "
            f"e excelente resistência a riscos. Disponível em acabamento {color_preview}, com opção de "
            f"instalação rápida na oficina Douglas Xports."
        )
    else:
        extra = (
            f"{title}{model_txt} compatível com linha {brand}. Componente de reposição selecionado com "
            f"encaixe sob medida e alta durabilidade para restauração e manutenção completa do seu óculos. "
            f"Pronta entrega na Douglas Xports."
        )

    combined = f"{cleaned} {extra}".strip() if cleaned else extra
    if len(combined) > 640:
        combined = combined[:637].rsplit(" ", 1)[0] + "..."
    return combined


def extract_model_code(title: str, brand: str, raw_text: str = "") -> str | None:
    text = f"{title} {raw_text}"
    patterns = [
        r"\b(OO\d{4}[A-Z0-9]{0,3})\b",
        r"\b(OX\d{4}[A-Z0-9]{0,3})\b",
        r"\b(RB\s?\d{4}[A-Z0-9]{0,3})\b",
        r"\b(PR\s?[A-Z0-9]{4,7})\b",
        r"\b(PS\s?[A-Z0-9]{4,7})\b",
        r"\b(CA\s?\d{3,5}[A-Z0-9]{0,2})\b",
    ]
    for pat in patterns:
        m = re.search(pat, text, flags=re.IGNORECASE)
        if m:
            return re.sub(r"\s+", "", m.group(1).upper())

    if brand == "Ray-Ban":
        m = re.search(r"\b(2140|2132|3025|3026|3016|3447|3548|4165|4171|4105|4181|4264|3588|3647)\b", text)
        if m:
            return f"RB{m.group(1)}"
    if brand == "Oakley":
        m = re.search(r"\b(9102|9208|9013|9290|9188|9406|9442|9463|9263|9096|9144|9174|4015)\b", text)
        if m:
            return f"OO{m.group(1)}"
    if brand == "Carrera":
        m = re.search(r"\b(\d{3,4}(?:/S)?)\b", title)
        if m:
            return f"CA{m.group(1).replace('/', '')}"
    return None


def extract_features(title: str, description: str, category: str, brand: str) -> list[str]:
    blob = f"{title} {description}".lower()
    if category == "Lentes":
        feats: list[str] = ["Proteção 100% UV400"]
        if "polariz" in blob:
            feats.append("Lente Polarizada HD")
        else:
            feats.append("Alta Nitidez Óptica")
        if "prizm" in blob or "contraste" in blob:
            feats.append("Realce de Contraste")
        elif "hidrof" in blob or "anti-risco" in blob or "antirrisco" in blob:
            feats.append("Tratamento Antirrisco")
        else:
            feats.append("Corte de Precisão a Laser")
        feats.append(f"Encaixe Sob Medida {brand}")
        return feats[:4]

    feats = []
    if "borracha" in blob or "unobtainium" in blob or "ear" in blob or "nasal" in blob:
        feats.append("Material Antideslizante")
    elif "parafus" in blob or "chave" in blob or "pino" in blob or "mola" in blob:
        feats.append("Aço Inox de Precisão")
    elif "bag" in blob or "microfibra" in blob:
        feats.append("Microfibra Antirrisco")
    elif "limpa" in blob or "spray" in blob:
        feats.append("Fórmula Segura p/ Lentes")
    else:
        feats.append("Peça de Reposição")

    feats.append(f"Compatível Linha {brand}")
    feats.append("Alta Durabilidade")
    feats.append("Suporte Oficina Douglas Xports")
    return feats[:4]


def clean_product_title(title: str, brand: str, category: str) -> str:
    t = re.sub(r"\s+", " ", (title or "").strip())
    t = re.sub(r"\b(eba\s*imports|king\s*of\s*lenses)\b", "", t, flags=re.IGNORECASE).strip(" -|/")
    if category == "Lentes" and "lente" not in t.lower():
        t = f"Lente {t}"
    return t[:110]


def parse_price(val: Any) -> float:
    if val is None or val == "":
        return 0.0
    if isinstance(val, (int, float)):
        return round(float(val), 2)
    s = str(val).strip().replace("R$", "").replace(" ", "")
    if "," in s and "." in s:
        s = s.replace(".", "").replace(",", ".")
    elif "," in s:
        s = s.replace(",", ".")
    try:
        return round(float(s), 2)
    except ValueError:
        return 0.0


def download_and_optimize_image(url: str, slug: str) -> str | None:
    if not url:
        return None
    if url.startswith("//"):
        url = "https:" + url

    IMG_DIR.mkdir(parents=True, exist_ok=True)
    target = IMG_DIR / f"{slug}.jpg"

    try:
        time.sleep(0.18)
        resp = SESSION.get(url, timeout=TIMEOUT)
        resp.raise_for_status()
        img_bytes = resp.content
        if len(img_bytes) < 2500:
            return None

        with Image.open(io.BytesIO(img_bytes)) as im:
            im.load()
            w, h = im.size
            if w < 260 or h < 200:
                return None

            # Converte RGBA/P para RGB usando fundo branco ou amostrado
            if im.mode in ("RGBA", "LA", "P"):
                rgba = im.convert("RGBA")
                bg_sample = (255, 255, 255)
                canvas_src = Image.new("RGBA", rgba.size, (*bg_sample, 255))
                canvas_src.paste(rgba, (0, 0), rgba)
                rgb = canvas_src.convert("RGB")
            else:
                rgb = im.convert("RGB")

            # Amostra cor média dos cantos (8x8px) para preencher tela 800x600 sem cortes
            rw, rh = rgb.size
            pad_sz = max(4, min(12, rw // 20, rh // 20))
            corners = [
                rgb.crop((0, 0, pad_sz, pad_sz)),
                rgb.crop((rw - pad_sz, 0, rw, pad_sz)),
                rgb.crop((0, rh - pad_sz, pad_sz, rh)),
                rgb.crop((rw - pad_sz, rh - pad_sz, rw, rh)),
            ]
            r_vals, g_vals, b_vals = [], [], []
            for c in corners:
                med = ImageStat.Stat(c).median
                r_vals.append(med[0])
                g_vals.append(med[1])
                b_vals.append(med[2])
            bg_color = (
                int(sum(r_vals) / len(r_vals)),
                int(sum(g_vals) / len(g_vals)),
                int(sum(b_vals) / len(b_vals)),
            )

            canvas_w, canvas_h = 800, 600
            margin = 0.92  # mantém o produto inteiro visível e com respiro elegante
            scale = min((canvas_w * margin) / rw, (canvas_h * margin) / rh)
            new_w = max(1, int(round(rw * scale)))
            new_h = max(1, int(round(rh * scale)))
            resized = rgb.resize((new_w, new_h), Image.Resampling.LANCZOS)

            out_img = Image.new("RGB", (canvas_w, canvas_h), bg_color)
            offset_x = (canvas_w - new_w) // 2
            offset_y = (canvas_h - new_h) // 2
            out_img.paste(resized, (offset_x, offset_y))

            out_img.save(target, format="JPEG", quality=82, optimize=True, progressive=True)

        # Verifica arquivo salvo
        with Image.open(target) as check_im:
            check_im.verify()

        return f"/images/catalogo/{slug}.jpg"
    except Exception as exc:
        print(f"  [img-erro] {slug} ({url}): {exc}")
        if target.exists():
            try:
                target.unlink()
            except OSError:
                pass
        return None


def make_sku(prefix: str, model: str | None, slug: str) -> str:
    core = (model or slug[:8]).upper()
    core = re.sub(r"[^A-Z0-9]", "", core)[:8]
    h = hashlib.md5(slug.encode("utf-8")).hexdigest()[:4].upper()
    return f"{prefix}-{core}-{h}"


# ---------------------------------------------------------------------------
# COLETA KING OF LENSES (Shopify)
# ---------------------------------------------------------------------------
def kol_fetch_collection(handle: str) -> list[dict[str, Any]]:
    url = f"https://www.kingoflenses.com.br/collections/{handle}/products.json"
    data = fetch_json(url, params={"limit": 250})
    return data.get("products", [])


def kol_pick_image(item: dict[str, Any]) -> str | None:
    imgs = item.get("images") or []
    for im in imgs:
        src = im.get("src")
        if src and "logo" not in src.lower():
            return src
    for v in item.get("variants") or []:
        fi = v.get("featured_image") or {}
        if fi.get("src"):
            return fi["src"]
    return None


def kol_extract_colors(item: dict[str, Any], category: str) -> list[dict[str, str]]:
    colors: list[dict[str, str]] = []
    seen: set[str] = set()
    options = item.get("options") or []
    for opt in options:
        opt_name = (opt.get("name") or "").lower()
        if any(k in opt_name for k in ("cor", "color", "acabamento", "lente", "varia")):
            for val in opt.get("values") or []:
                v_clean = str(val).strip()
                if not v_clean or v_clean.lower() == "default title":
                    continue
                key = v_clean.lower()
                if key not in seen:
                    seen.add(key)
                    colors.append({"name": v_clean[:40], "hex": color_hex(v_clean)})

    if not colors:
        for v in item.get("variants") or []:
            v_title = (v.get("title") or "").strip()
            if not v_title or v_title.lower() == "default title":
                continue
            part = v_title.split("/")[0].strip()
            key = part.lower()
            if key and key not in seen:
                seen.add(key)
                colors.append({"name": part[:40], "hex": color_hex(part)})

    if not colors:
        colors = (
            [
                {"name": "Preta Fumê", "hex": "#111827"},
                {"name": "Espelhada Azul", "hex": "#2563eb"},
                {"name": "Espelhada Ruby", "hex": "#b91c1c"},
            ]
            if category == "Lentes"
            else [{"name": "Preto", "hex": "#111827"}]
        )
    return colors[:6]


def kol_normalize_product(
    item: dict[str, Any],
    brand: str,
    category: str,
    badge: str | None = None,
    featured: int = 0,
) -> dict[str, Any] | None:
    img_url = kol_pick_image(item)
    if not img_url:
        return None

    variants = item.get("variants") or []
    valid_prices = [parse_price(v.get("price")) for v in variants if parse_price(v.get("price")) > 0]
    if not valid_prices:
        return None
    price = min(valid_prices)

    compare_candidates = [
        parse_price(v.get("compare_at_price"))
        for v in variants
        if parse_price(v.get("compare_at_price")) > price
    ]
    compare_price = max(compare_candidates) if compare_candidates else None

    raw_title = item.get("title") or ""
    name = clean_product_title(raw_title, brand, category)
    slug = slugify(f"{brand}-{item.get('handle') or name}")
    raw_text = clean_html_text(item.get("body_html"))
    model = extract_model_code(raw_title, brand, raw_text)
    colors = kol_extract_colors(item, category)
    desc = build_description(item.get("body_html"), name, brand, category, model, colors)
    features = extract_features(name, desc, category, brand)

    avail_count = sum(1 for v in variants if v.get("available"))
    stock = max(5, min(24, avail_count * 3 + 6))

    sku_prefix = {"Oakley": "OAK", "Ray-Ban": "RB", "Prada": "PRD", "Carrera": "CAR"}.get(brand, "DXP")
    raw_sku = next((str(v.get("sku")).strip() for v in variants if v.get("sku")), "")
    sku = raw_sku[:24] if len(raw_sku) >= 4 else make_sku(sku_prefix, model, slug)

    return {
        "source": "kingoflenses",
        "source_title": raw_title,
        "id": f"kol-{slug[:48]}",
        "slug": slug,
        "name": name,
        "brand": brand,
        "category": category,
        "model": model,
        "sku": sku,
        "price": price,
        "comparePrice": compare_price,
        "stock": stock,
        "active": 1,
        "featured": featured,
        "description": desc,
        "features": features,
        "colors": colors,
        "remoteImageUrl": img_url,
        "badge": badge,
        "rating": 4.9 if featured else 4.8,
        "reviewsCount": 4 if featured else 2,
    }


def select_by_keywords(
    items: list[dict[str, Any]],
    priority_keywords: list[str],
    limit: int,
    exclude_keywords: tuple[str, ...] = (),
) -> list[dict[str, Any]]:
    chosen: list[dict[str, Any]] = []
    seen_handles: set[str] = set()

    def is_excluded(it: dict[str, Any]) -> bool:
        t = (it.get("title") or "").lower()
        return any(ex in t for ex in exclude_keywords)

    # Primeiro pega os prioritários em ordem
    for kw in priority_keywords:
        if len(chosen) >= limit:
            break
        for it in items:
            h = it.get("handle") or ""
            if h in seen_handles or is_excluded(it):
                continue
            t = f"{it.get('title') or ''} {h}".lower()
            if kw.lower() in t and kol_pick_image(it):
                chosen.append(it)
                seen_handles.add(h)
                break

    # Completa até limit com itens variados que tenham imagem
    for it in items:
        if len(chosen) >= limit:
            break
        h = it.get("handle") or ""
        if h in seen_handles or is_excluded(it):
            continue
        if kol_pick_image(it):
            chosen.append(it)
            seen_handles.add(h)

    return chosen


# ---------------------------------------------------------------------------
# COLETA EBA IMPORTS (Tray)
# ---------------------------------------------------------------------------
def eba_collect_category_map() -> dict[int, tuple[str, str]]:
    """Retorna {category_id: (root_group, cat_name)}."""
    tree = fetch_json("https://www.ebaimports.com.br/web_api/categories/tree")
    cats = tree.get("Category") or []
    mapping: dict[int, tuple[str, str]] = {}

    def walk(nodes: list[dict[str, Any]], root_label: str | None = None) -> None:
        for node in nodes:
            c = node.get("Category") if isinstance(node, dict) and "Category" in node else node
            cid = int(c["id"])
            cname = (c.get("name") or "").strip()
            rlabel = root_label or cname
            mapping[cid] = (rlabel, cname)
            children = c.get("children") or []
            if children:
                walk(children, rlabel)

    walk(cats)
    return mapping


def eba_is_valid_image_url(url: str) -> bool:
    if not url:
        return False
    low = url.lower()
    if any(bad in low for bad in ("/thumbs/", "/30_", "/50_", "/90_", "/180_", "cor_", "placeholder")):
        return False
    return low.endswith((".jpg", ".jpeg", ".png", ".webp")) or "images.tcdn.com.br" in low


def eba_fetch_detail_and_variants(prod_id: int) -> tuple[str, str | None, list[dict[str, str]]]:
    detail = fetch_json(f"https://www.ebaimports.com.br/web_api/products/{prod_id}")
    prod = detail.get("Product") or {}
    desc_html = prod.get("description") or prod.get("description_small") or ""

    img_url: str | None = None
    for im in prod.get("ProductImage") or []:
        cand = im.get("https") or im.get("http") or ""
        if eba_is_valid_image_url(cand):
            img_url = cand
            break

    colors: list[dict[str, str]] = []
    seen_colors: set[str] = set()
    try:
        vdata = fetch_json(
            "https://www.ebaimports.com.br/web_api/products/variants",
            params={"product_id": prod_id, "limit": 50},
        )
        for vwrap in vdata.get("Variants") or []:
            var = vwrap.get("Variant") or {}
            if not img_url:
                for vim in var.get("VariantImage") or []:
                    cand = vim.get("https") or vim.get("http") or ""
                    if eba_is_valid_image_url(cand):
                        img_url = cand
                        break
            for sku_obj in var.get("Sku") or []:
                val = (sku_obj.get("value") or "").strip()
                if not val or val.lower() in seen_colors:
                    continue
                seen_colors.add(val.lower())
                colors.append({"name": val[:40], "hex": color_hex(val)})
    except Exception:
        pass

    return desc_html, img_url, colors[:6]


def eba_fetch_catalog_items() -> list[dict[str, Any]]:
    cat_map = eba_collect_category_map()
    all_raw: list[dict[str, Any]] = []
    for page in range(1, 9):
        data = fetch_json(
            "https://www.ebaimports.com.br/web_api/products",
            params={"limit": 50, "page": page},
        )
        prods = data.get("Products") or []
        if not prods:
            break
        for pwrap in prods:
            p = pwrap.get("Product") or pwrap
            if str(p.get("available")) == "1":
                all_raw.append(p)
        paging = data.get("paging") or {}
        total = int(paging.get("total") or 0)
        if page * 50 >= total:
            break

    borrachas_pool: list[dict[str, Any]] = []
    acessorios_pool: list[dict[str, Any]] = []
    lentes_pool: list[dict[str, Any]] = []

    for p in all_raw:
        cid = int(p.get("category_id") or 0)
        root_name, cat_name = cat_map.get(cid, ("", ""))
        rlow = root_name.lower()
        clow = cat_name.lower()
        tlow = (p.get("name") or "").lower()

        if "relógio" in rlow or "relogio" in clow or "pulseira" in tlow:
            continue

        imgs = p.get("ProductImage") or []
        has_img = any(eba_is_valid_image_url(im.get("https") or "") for im in imgs)
        if not has_img:
            continue

        if "borracha" in rlow or "borracha" in tlow or "nasal" in tlow or "orbital" in tlow:
            borrachas_pool.append(p)
        elif "acessór" in rlow or "acessor" in rlow or any(
            k in tlow for k in ("parafuso", "chave", "microbag", "limpa", "pino", "mola", "c ring", "c-ring", "flanela")
        ):
            acessorios_pool.append(p)
        elif "lente" in rlow or "lente" in tlow:
            lentes_pool.append(p)

    # Seleção priorizada na Eba Imports
    selected: list[tuple[dict[str, Any], str, str | None, int]] = []
    used_ids: set[int] = set()

    def pick_from(
        pool: list[dict[str, Any]],
        kws: list[str],
        limit: int,
        cat: str,
        badge: str | None,
        featured_first: int = 0,
    ) -> None:
        count = 0
        for kw in kws:
            if count >= limit:
                break
            for p in pool:
                pid = int(p["id"])
                if pid in used_ids:
                    continue
                if kw in (p.get("name") or "").lower():
                    selected.append((p, cat, badge, 1 if count < featured_first else 0))
                    used_ids.add(pid)
                    count += 1
                    break
        for p in pool:
            if count >= limit:
                break
            pid = int(p["id"])
            if pid in used_ids:
                continue
            selected.append((p, cat, badge, 1 if count < featured_first else 0))
            used_ids.add(pid)
            count += 1

    pick_from(
        borrachas_pool,
        ["juliet", "romeo 2", "penny", "x-squared", "x squared", "mars", "flak 2.0", "flak jacket", "radar", "half jacket", "nasal", "aperto"],
        limit=14,
        cat="Acessórios",
        badge="Borrachas",
        featured_first=2,
    )
    pick_from(
        acessorios_pool,
        ["parafuso", "chave", "microbag", "limpa", "pino", "mola", "romeo", "penny", "badman", "c ring"],
        limit=12,
        cat="Acessórios",
        badge="Oficina X-Metal",
        featured_first=1,
    )
    pick_from(
        lentes_pool,
        ["romeo 1", "romeo 2", "penny", "mars", "double x", "badman", "madman", "half x", "x-squared", "juliet", "holbrook", "radar"],
        limit=12,
        cat="Lentes",
        badge="X-Metal",
        featured_first=1,
    )

    normalized: list[dict[str, Any]] = []
    for p, cat, badge, feat in selected:
        pid = int(p["id"])
        raw_title = p.get("name") or ""
        price = parse_price(p.get("promotional_price")) or parse_price(p.get("price"))
        full_price = parse_price(p.get("price"))
        if price <= 0:
            price = full_price
        if price <= 0:
            continue
        compare_price = full_price if full_price > price else None

        desc_html, img_url, colors = eba_fetch_detail_and_variants(pid)
        if not img_url:
            for im in p.get("ProductImage") or []:
                cand = im.get("https") or im.get("http") or ""
                if eba_is_valid_image_url(cand):
                    img_url = cand
                    break
        if not img_url:
            continue

        brand = "Oakley"
        tlow = raw_title.lower()
        if "ray" in tlow:
            brand = "Ray-Ban"
        elif "prada" in tlow:
            brand = "Prada"
        elif "carrera" in tlow:
            brand = "Carrera"

        name = clean_product_title(raw_title, brand, cat)
        slug = slugify(f"eba-{name}")
        model = extract_model_code(raw_title, brand, desc_html)
        if not colors:
            colors = (
                [{"name": "Preto", "hex": "#111827"}, {"name": "Vermelho", "hex": "#dc2626"}]
                if cat == "Acessórios"
                else [{"name": "Fire Iridium", "hex": "#ea580c"}, {"name": "Black Iridium", "hex": "#111827"}]
            )

        desc = build_description(desc_html, name, brand, cat, model, colors)
        features = extract_features(name, desc, cat, brand)
        sku = make_sku("EBA", model, slug)

        normalized.append(
            {
                "source": "ebaimports",
                "source_title": raw_title,
                "id": f"eba-{pid}",
                "slug": slug,
                "name": name,
                "brand": brand,
                "category": cat,
                "model": model,
                "sku": sku,
                "price": price,
                "comparePrice": compare_price,
                "stock": 14 if cat == "Acessórios" else 10,
                "active": 1,
                "featured": feat,
                "description": desc,
                "features": features,
                "colors": colors,
                "remoteImageUrl": img_url,
                "badge": badge,
                "rating": 4.9 if feat else 4.8,
                "reviewsCount": 3 if feat else 2,
            }
        )

    return normalized


# ---------------------------------------------------------------------------
# SINCRONIZAÇÃO COM OS 7 PRODUTOS EXISTENTES + DEDUPLICAÇÃO + BANCO SQLITE
# ---------------------------------------------------------------------------
EXISTING_MATCH_RULES: list[tuple[str, str, list[str], str]] = [
    ("lens-oak-holbrook-prizm-ruby", "Oakley", ["holbrook", "oo9102"], "Lentes"),
    ("lens-oak-juliet-fire", "Oakley", ["juliet"], "Lentes"),
    ("lens-rb-aviator-g15", "Ray-Ban", ["aviator", "3025"], "Lentes"),
    ("lens-rb-wayfarer-polarized", "Ray-Ban", ["wayfarer", "2140"], "Lentes"),
    ("lens-oak-radar-prizm-road", "Oakley", ["radar ev", "9208", "radar"], "Lentes"),
    ("acc-borrachas-oakley", "Oakley", ["kit borracha juliet", "kit borracha", "borracha"], "Acessórios"),
    ("acc-parafusos", "Oakley", ["parafuso", "chave"], "Acessórios"),
]

EXISTING_SLUG_MAP = {
    "lens-oak-holbrook-prizm-ruby": "lente-oakley-holbrook-prizm-ruby",
    "lens-oak-juliet-fire": "lente-oakley-juliet-fire-iridium",
    "lens-rb-aviator-g15": "lente-rayban-aviator-g15",
    "lens-rb-wayfarer-polarized": "lente-rayban-wayfarer-polarizada",
    "lens-oak-radar-prizm-road": "lente-oakley-radar-prizm-road",
    "acc-borrachas-oakley": "kit-borrachas-oakley",
    "acc-parafusos": "kit-parafusos-oculos",
}


def main() -> int:
    print("== 1. Coletando King of Lenses (Shopify API) ==")
    kol_oakley_raw = kol_fetch_collection("oakley")
    kol_rayban_raw = kol_fetch_collection("ray-ban")
    kol_prada_raw = kol_fetch_collection("prada")
    kol_carrera_raw = kol_fetch_collection("carrera")
    kol_acc_raw = kol_fetch_collection("acessorios") + kol_fetch_collection("acessorios-juliet")

    print(
        f"  Coletados brutos KOL: Oakley={len(kol_oakley_raw)}, Ray-Ban={len(kol_rayban_raw)}, "
        f"Prada={len(kol_prada_raw)}, Carrera={len(kol_carrera_raw)}, Acessórios={len(kol_acc_raw)}"
    )

    oakley_picked = select_by_keywords(
        kol_oakley_raw,
        [
            "holbrook", "juliet", "radar ev", "frogskins", "jawbreaker", "flak 2.0",
            "flak jacket", "fuel cell", "gascan", "sutro", "hstn", "half jacket 2.0",
            "batwolf", "turbine", "mainlink", "sliver", "split shot", "latch",
            "crankshaft", "gibston", "double edge", "monster dog", "straight jacket",
            "valve", "radarlock", "dispatch", "fives squared", "plaintiff",
        ],
        limit=28,
        exclude_keywords=("borracha", "parafuso", "chave", "bag", "limpa"),
    )
    rayban_picked = select_by_keywords(
        kol_rayban_raw,
        [
            "3025", "2140", "2132", "3016", "4165", "4171", "3447", "3548",
            "caravan", "marshal", "balorama", "chris", "cockpit", "predator", "erika", "justin",
        ],
        limit=16,
    )
    prada_picked = select_by_keywords(kol_prada_raw, ["linea", "pr", "ps"], limit=8)
    carrera_picked = select_by_keywords(kol_carrera_raw, ["1014", "champion", "1001", "80"], limit=6)
    acc_picked = select_by_keywords(kol_acc_raw, ["gasket", "t-shock", "bag", "limpa", "chave", "parafuso", "borracha"], limit=8)

    all_candidates: list[dict[str, Any]] = []
    for idx, it in enumerate(oakley_picked):
        norm = kol_normalize_product(it, "Oakley", "Lentes", badge="Reposição" if idx < 6 else None, featured=1 if idx < 3 else 0)
        if norm:
            all_candidates.append(norm)
    for idx, it in enumerate(rayban_picked):
        norm = kol_normalize_product(it, "Ray-Ban", "Lentes", badge="Clássica" if idx < 4 else None, featured=1 if idx < 2 else 0)
        if norm:
            all_candidates.append(norm)
    for idx, it in enumerate(prada_picked):
        norm = kol_normalize_product(it, "Prada", "Lentes", badge="Premium" if idx == 0 else None, featured=0)
        if norm:
            all_candidates.append(norm)
    for idx, it in enumerate(carrera_picked):
        norm = kol_normalize_product(it, "Carrera", "Lentes", badge="Esporte" if idx == 0 else None, featured=0)
        if norm:
            all_candidates.append(norm)
    for idx, it in enumerate(acc_picked):
        norm = kol_normalize_product(it, "Oakley", "Acessórios", badge="Manutenção" if idx < 3 else None, featured=0)
        if norm:
            all_candidates.append(norm)

    print("== 2. Coletando Eba Imports (Tray API) ==")
    eba_items = eba_fetch_catalog_items()
    print(f"  Coletados tratados Eba Imports: {len(eba_items)}")
    all_candidates.extend(eba_items)

    # Vincula os 7 produtos seeded existentes ao melhor candidato real
    used_candidate_ids: set[str] = set()
    updated_existing: list[dict[str, Any]] = []

    for exist_id, req_brand, kws, req_cat in EXISTING_MATCH_RULES:
        match_item: dict[str, Any] | None = None
        for kw in kws:
            for cand in all_candidates:
                if cand["id"] in used_candidate_ids:
                    continue
                if cand["brand"] == req_brand and cand["category"] == req_cat and kw in cand["name"].lower():
                    match_item = cand
                    break
            if match_item:
                break

        if not match_item:
            for cand in all_candidates:
                if cand["id"] not in used_candidate_ids and cand["brand"] == req_brand and cand["category"] == req_cat:
                    match_item = cand
                    break

        if match_item:
            used_candidate_ids.add(match_item["id"])
            slug = EXISTING_SLUG_MAP[exist_id]
            img_local = download_and_optimize_image(match_item["remoteImageUrl"], slug)
            if img_local:
                updated_existing.append(
                    {
                        "id": exist_id,
                        "slug": slug,
                        "description": match_item["description"],
                        "features": match_item["features"],
                        "colors": match_item["colors"],
                        "imageUrl": img_local,
                        "price": match_item["price"],
                        "comparePrice": match_item["comparePrice"],
                    }
                )
                print(f"  [atualizado] {exist_id} -> {img_local}")

    # Deduplica novos produtos por slug e nome normalizado
    imported_products: list[dict[str, Any]] = []
    seen_slugs: set[str] = set(EXISTING_SLUG_MAP.values())
    seen_names: set[str] = set()

    print("== 3. Baixando e otimizando fotos (800x600 JPEG) ==")
    for cand in all_candidates:
        if cand["id"] in used_candidate_ids:
            continue
        slug = cand["slug"]
        name_key = slugify(cand["name"], 50)
        if slug in seen_slugs or name_key in seen_names:
            continue

        img_local = download_and_optimize_image(cand["remoteImageUrl"], slug)
        if not img_local:
            continue

        seen_slugs.add(slug)
        seen_names.add(name_key)

        prod_obj = {
            "id": cand["id"],
            "slug": slug,
            "name": cand["name"],
            "brand": cand["brand"],
            "category": cand["category"],
            "model": cand["model"],
            "sku": cand["sku"],
            "price": cand["price"],
            "comparePrice": cand["comparePrice"],
            "stock": cand["stock"],
            "active": 1,
            "featured": cand["featured"],
            "description": cand["description"],
            "features": cand["features"],
            "colors": cand["colors"],
            "imageUrl": img_local,
            "badge": cand["badge"],
            "rating": cand["rating"],
            "reviewsCount": cand["reviewsCount"],
        }
        imported_products.append(prod_obj)

    payload = {
        "version": CATALOG_VERSION,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "updatedExisting": updated_existing,
        "importedProducts": imported_products,
    }

    SEED_JSON_PATH.parent.mkdir(parents=True, exist_ok=True)
    SEED_JSON_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    # Aplica no SQLite local se existir
    if DB_PATH.exists():
        conn = sqlite3.connect(str(DB_PATH))
        try:
            cur = conn.cursor()
            for upd in updated_existing:
                cur.execute(
                    """
                    UPDATE products
                    SET description = ?,
                        features_json = ?,
                        colors_json = ?,
                        image_url = ?,
                        price = ?,
                        compare_price = ?,
                        updated_at = datetime('now')
                    WHERE id = ?
                    """,
                    (
                        upd["description"],
                        json.dumps(upd["features"], ensure_ascii=False),
                        json.dumps(upd["colors"], ensure_ascii=False),
                        upd["imageUrl"],
                        upd["price"],
                        upd["comparePrice"],
                        upd["id"],
                    ),
                )

            for p in imported_products:
                # Pula caso o slug já esteja ocupado por outro ID
                row = cur.execute("SELECT id FROM products WHERE slug = ? AND id != ?", (p["slug"], p["id"])).fetchone()
                if row:
                    continue
                cur.execute(
                    """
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
                    """,
                    (
                        p["id"],
                        p["slug"],
                        p["name"],
                        p["brand"],
                        p["category"],
                        p["model"],
                        p["sku"],
                        p["price"],
                        p["comparePrice"],
                        p["stock"],
                        p["active"],
                        p["featured"],
                        p["description"],
                        json.dumps(p["features"], ensure_ascii=False),
                        json.dumps(p["colors"], ensure_ascii=False),
                        p["imageUrl"],
                        p["badge"],
                        p["rating"],
                        p["reviewsCount"],
                    ),
                )

            cur.execute(
                """
                INSERT INTO store_settings (key, value, updated_at)
                VALUES ('catalog_import_version', ?, datetime('now'))
                ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
                """,
                (CATALOG_VERSION,),
            )
            conn.commit()
            total_db = cur.execute("SELECT COUNT(*) FROM products").fetchone()[0]
        finally:
            conn.close()
    else:
        total_db = len(imported_products)

    total_bytes = sum(f.stat().st_size for f in IMG_DIR.glob("*.jpg")) if IMG_DIR.exists() else 0
    by_brand: dict[str, int] = {}
    by_cat: dict[str, int] = {}
    for p in imported_products:
        by_brand[p["brand"]] = by_brand.get(p["brand"], 0) + 1
        by_cat[p["category"]] = by_cat.get(p["category"], 0) + 1

    print("\n== RESUMO DA IMPORTAÇÃO ==")
    print(f"Existentes atualizados : {len(updated_existing)}")
    print(f"Novos importados       : {len(imported_products)}")
    print(f"Por categoria          : {by_cat}")
    print(f"Por marca              : {by_brand}")
    print(f"Total no SQLite agora  : {total_db}")
    print(f"Imagens em catalogo/   : {len(list(IMG_DIR.glob('*.jpg')))} arquivos ({total_bytes / (1024*1024):.2f} MB)")
    print(f"JSON gerado em         : {SEED_JSON_PATH}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
