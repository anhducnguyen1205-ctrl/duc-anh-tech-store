"""Server-side SEO helpers and routes for product URLs, Open Graph, JSON-LD, sitemap & robots."""

from __future__ import annotations

import html
import json
import os
import re
import unicodedata
from pathlib import Path
from typing import Any, Callable, Dict, Iterable, Mapping, Optional
from xml.sax.saxutils import escape as xml_escape

from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse, PlainTextResponse, RedirectResponse, Response

SITE_NAME = "Đức Anh Tech"
DEFAULT_TITLE = "Đức Anh Tech — Phụ Kiện Công Nghệ, Gear Gaming & Setup AI Thủ Đức"
DEFAULT_DESCRIPTION = (
    "Đức Anh Tech — Bàn phím cơ, chuột gaming, âm thanh, sạc nhanh GaN, phụ kiện setup tối giản. "
    "Giao 2H tùy khu vực TP.HCM & trải nghiệm trực tiếp tại Cửa hàng Thủ Đức."
)
DEFAULT_SHARE_IMAGE = "/store/images/banner-phim-co.jpg"

_TITLE_RE = re.compile(r"<title>.*?</title>", re.IGNORECASE | re.DOTALL)
_DESC_RE = re.compile(r'<meta\s+name="description"\s+content="[^"]*"\s*/?>', re.IGNORECASE)
_VIEWPORT_RE = re.compile(r'(<meta\s+name="viewport"[^>]*>)', re.IGNORECASE)
_INDEX_CACHE: Dict[str, tuple[int, str]] = {}


def slugify(text: str) -> str:
    """Convert Vietnamese product names into clean ASCII URL slugs."""
    normalized = (text or "").replace("đ", "d").replace("Đ", "D")
    normalized = unicodedata.normalize("NFD", normalized)
    ascii_text = "".join(ch for ch in normalized if unicodedata.category(ch) != "Mn")
    slug = re.sub(r"[^a-z0-9]+", "-", ascii_text.lower()).strip("-")
    return slug or "san-pham"


def product_slug(product: Mapping[str, Any]) -> str:
    return slugify(str(product.get("name") or ""))


def product_path(product: Mapping[str, Any]) -> str:
    return f"/store/san-pham/{product_slug(product)}-{int(product['id'])}"


def parse_product_id(slug_and_id: str) -> Optional[int]:
    match = re.fullmatch(r"(?:.+-)?(\d+)", (slug_and_id or "").strip().strip("/"))
    if not match:
        return None
    product_id = int(match.group(1))
    return product_id if product_id > 0 else None


def public_origin(request: Request) -> str:
    configured = os.getenv("PUBLIC_BASE_URL", "").strip().rstrip("/")
    if configured:
        return configured
    proto = (request.headers.get("x-forwarded-proto") or "").split(",")[0].strip().lower()
    host = (request.headers.get("x-forwarded-host") or "").split(",")[0].strip()
    if proto in {"http", "https"} and host and not any(ch in host for ch in "/\\\r\n "):
        return f"{proto}://{host}"
    return str(request.base_url).rstrip("/")


def absolute_asset_url(
    path_or_url: Optional[str],
    origin: str,
    fallback: str = DEFAULT_SHARE_IMAGE,
) -> str:
    raw = (path_or_url or "").strip()
    if not raw:
        return f"{origin}{fallback}"
    if raw.startswith(("http://", "https://")):
        return raw
    if raw.startswith("/"):
        return f"{origin}{raw}"
    return f"{origin}/store/{raw.lstrip('./')}"


def _format_vnd(amount: Any) -> str:
    return f"{int(amount or 0):,}".replace(",", ".") + "đ"


def _truncate_meta(text: str, limit: int = 160) -> str:
    clean = re.sub(r"\s+", " ", (text or "")).strip()
    if len(clean) <= limit:
        return clean
    clipped = clean[: limit - 1].rsplit(" ", 1)[0].rstrip(" ,.;:-")
    return f"{clipped}…"


def _product_warranty_summary(product: Mapping[str, Any]) -> str:
    if product.get("component_ids"):
        return "Bảo hành từng món"
    if product.get("warranty_test_days"):
        return f"Bao test {product['warranty_test_days']} ngày"
    if product.get("warranty_months"):
        return f"Bảo hành {product['warranty_months']} tháng"
    if product.get("warranty"):
        term = str(product["warranty"]).strip()
        return term if term.lower().startswith(("bảo hành", "bao test", "không")) else f"Bảo hành {term}"
    return ""


def build_product_meta(product: Mapping[str, Any], origin: str) -> Dict[str, Any]:
    sku = str(product.get("sku") or f"DAT-{int(product['id']):02d}")
    name = str(product.get("name") or f"Sản phẩm #{product['id']}").strip()
    price = int(product.get("price") or 0)
    price_vnd = _format_vnd(price)
    canonical = f"{origin}{product_path(product)}"

    title = f"{name} ({sku}) — {price_vnd} | {SITE_NAME}"

    parts = []
    desc_text = str(product.get("description") or "").strip()
    if desc_text:
        parts.append(desc_text)
    else:
        specs = [str(s).strip() for s in (product.get("specs") or []) if str(s).strip()]
        if specs:
            parts.append(", ".join(specs[:3]))
    warranty = _product_warranty_summary(product)
    summary_tail = f"Giá {price_vnd}" + (f", {warranty}" if warranty else "") + f" tại {SITE_NAME} Thủ Đức."
    parts.append(summary_tail)
    description = _truncate_meta(" ".join(parts), 160)

    gallery = product.get("images") or ([product.get("image")] if product.get("image") else [])
    images = list(dict.fromkeys(absolute_asset_url(img, origin) for img in gallery if img))
    primary_image = images[0] if images else f"{origin}{DEFAULT_SHARE_IMAGE}"

    stock = int(product.get("stock") or 0)
    offer: Dict[str, Any] = {
        "@type": "Offer",
        "url": canonical,
        "priceCurrency": "VND",
        "price": price,
        "availability": "https://schema.org/InStock" if stock > 0 else "https://schema.org/OutOfStock",
        "itemCondition": "https://schema.org/NewCondition",
        "seller": {"@type": "Organization", "name": SITE_NAME},
    }

    json_ld: Dict[str, Any] = {
        "@context": "https://schema.org",
        "@type": "Product",
        "name": name,
        "sku": sku,
        "image": images or [primary_image],
        "description": description,
        "url": canonical,
        "offers": offer,
    }
    if product.get("category_name"):
        json_ld["category"] = str(product["category_name"])
    if product.get("brand"):
        json_ld["brand"] = {"@type": "Brand", "name": str(product["brand"])}

    review_count = int(product.get("review_count") or 0)
    avg_rating = float(product.get("rating_avg") or product.get("avg_rating") or 0)
    if review_count > 0 and avg_rating > 0:
        json_ld["aggregateRating"] = {
            "@type": "AggregateRating",
            "ratingValue": round(avg_rating, 1),
            "reviewCount": review_count,
        }

    return {
        "title": title,
        "description": description,
        "canonical": canonical,
        "image": primary_image,
        "image_alt": name,
        "price": price,
        "json_ld": json_ld,
    }


def build_store_json_ld(origin: str) -> Dict[str, Any]:
    return {
        "@context": "https://schema.org",
        "@type": "Store",
        "name": SITE_NAME,
        "url": f"{origin}/store/",
        "image": f"{origin}{DEFAULT_SHARE_IMAGE}",
        "description": DEFAULT_DESCRIPTION,
        "telephone": "+84385133564",
        "address": {
            "@type": "PostalAddress",
            "streetAddress": "128 Võ Văn Ngân, P. Bình Thọ",
            "addressLocality": "TP. Thủ Đức",
            "addressRegion": "TP. Hồ Chí Minh",
            "addressCountry": "VN",
        },
    }


def _load_index_template(frontend_dir: Path) -> str:
    index_path = frontend_dir / "index.html"
    key = str(index_path)
    mtime_ns = index_path.stat().st_mtime_ns
    cached = _INDEX_CACHE.get(key)
    if cached and cached[0] == mtime_ns:
        return cached[1]
    content = index_path.read_text(encoding="utf-8")
    _INDEX_CACHE[key] = (mtime_ns, content)
    return content


def render_seo_html(
    frontend_dir: Path,
    *,
    title: str,
    description: str,
    canonical: str,
    og_type: str,
    image: str,
    image_alt: str,
    json_ld: Optional[Dict[str, Any]] = None,
    product_price: Optional[int] = None,
    robots: Optional[str] = None,
) -> str:
    doc = _load_index_template(frontend_dir)
    esc_title = html.escape(title, quote=True)
    esc_desc = html.escape(description, quote=True)
    esc_canonical = html.escape(canonical, quote=True)
    esc_image = html.escape(image, quote=True)
    esc_alt = html.escape(image_alt, quote=True)
    esc_type = html.escape(og_type, quote=True)

    # Ensure all relative CSS/JS/image paths resolve under /store/ even on /store/san-pham/<slug>-<id>.
    if "<base " not in doc.lower():
        doc = _VIEWPORT_RE.sub(r'\1\n  <base href="/store/" />', doc, count=1)

    doc = _TITLE_RE.sub(lambda _: f"<title>{esc_title}</title>", doc, count=1)
    doc = _DESC_RE.sub(lambda _: f'<meta name="description" content="{esc_desc}" />', doc, count=1)

    seo_lines = [
        f'  <link rel="canonical" href="{esc_canonical}" />',
    ]
    if robots:
        seo_lines.append(f'  <meta name="robots" content="{html.escape(robots, quote=True)}" />')
    seo_lines.extend([
        f'  <meta property="og:site_name" content="{html.escape(SITE_NAME, quote=True)}" />',
        '  <meta property="og:locale" content="vi_VN" />',
        f'  <meta property="og:type" content="{esc_type}" />',
        f'  <meta property="og:title" content="{esc_title}" />',
        f'  <meta property="og:description" content="{esc_desc}" />',
        f'  <meta property="og:url" content="{esc_canonical}" />',
        f'  <meta property="og:image" content="{esc_image}" />',
        f'  <meta property="og:image:alt" content="{esc_alt}" />',
    ])
    if product_price is not None:
        seo_lines.extend([
            f'  <meta property="product:price:amount" content="{int(product_price)}" />',
            '  <meta property="product:price:currency" content="VND" />',
        ])
    seo_lines.extend([
        '  <meta name="twitter:card" content="summary_large_image" />',
        f'  <meta name="twitter:title" content="{esc_title}" />',
        f'  <meta name="twitter:description" content="{esc_desc}" />',
        f'  <meta name="twitter:image" content="{esc_image}" />',
    ])
    if json_ld:
        safe_json = json.dumps(json_ld, ensure_ascii=False).replace("</", "<\\/")
        seo_lines.append(f'  <script type="application/ld+json" id="seoStructuredData">{safe_json}</script>')

    seo_block = "\n".join(seo_lines) + "\n"
    return doc.replace("</head>", f"{seo_block}</head>", 1)


def render_sitemap_xml(origin: str, products: Iterable[Mapping[str, Any]]) -> str:
    urls = [
        f"  <url><loc>{xml_escape(f'{origin}/store/')}</loc><changefreq>daily</changefreq><priority>1.0</priority></url>"
    ]
    for product in products:
        loc = f"{origin}{product_path(product)}"
        urls.append(
            f"  <url><loc>{xml_escape(loc)}</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>"
        )
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(urls)
        + "\n</urlset>\n"
    )


def router(
    get_product: Callable[[int], Optional[Dict[str, Any]]],
    get_all_products: Callable[[], Iterable[Dict[str, Any]]],
    frontend_dir: Path,
) -> APIRouter:
    api = APIRouter()

    @api.get("/store", include_in_schema=False)
    def store_redirect(request: Request):
        target = "/store/"
        if request.url.query:
            target = f"{target}?{request.url.query}"
        return RedirectResponse(url=target, status_code=301)

    @api.get("/store/", include_in_schema=False)
    def store_home_page(request: Request):
        origin = public_origin(request)
        body = render_seo_html(
            frontend_dir,
            title=DEFAULT_TITLE,
            description=DEFAULT_DESCRIPTION,
            canonical=f"{origin}/store/",
            og_type="website",
            image=f"{origin}{DEFAULT_SHARE_IMAGE}",
            image_alt=SITE_NAME,
            json_ld=build_store_json_ld(origin),
        )
        return HTMLResponse(content=body, headers={"Cache-Control": "no-cache"})

    @api.get("/store/san-pham/{slug_and_id}", include_in_schema=False)
    def store_product_page(slug_and_id: str, request: Request):
        origin = public_origin(request)
        product_id = parse_product_id(slug_and_id)
        product = get_product(product_id) if product_id else None
        if not product:
            body = render_seo_html(
                frontend_dir,
                title=f"Không tìm thấy sản phẩm | {SITE_NAME}",
                description="Sản phẩm bạn tìm kiếm hiện không tồn tại hoặc đã ngừng kinh doanh tại Đức Anh Tech.",
                canonical=f"{origin}/store/",
                og_type="website",
                image=f"{origin}{DEFAULT_SHARE_IMAGE}",
                image_alt=SITE_NAME,
                robots="noindex, follow",
            )
            return HTMLResponse(content=body, status_code=404, headers={"Cache-Control": "no-store"})

        canonical_slug = f"{product_slug(product)}-{int(product['id'])}"
        if slug_and_id != canonical_slug:
            target = product_path(product)
            if request.url.query:
                target = f"{target}?{request.url.query}"
            return RedirectResponse(url=target, status_code=301)

        meta = build_product_meta(product, origin)
        body = render_seo_html(
            frontend_dir,
            title=meta["title"],
            description=meta["description"],
            canonical=meta["canonical"],
            og_type="product",
            image=meta["image"],
            image_alt=meta["image_alt"],
            json_ld=meta["json_ld"],
            product_price=meta["price"],
        )
        return HTMLResponse(content=body, headers={"Cache-Control": "no-cache"})

    @api.get("/robots.txt", include_in_schema=False)
    def robots_txt(request: Request):
        origin = public_origin(request)
        text = (
            "User-agent: *\n"
            "Allow: /store/\n"
            "Disallow: /api/\n"
            "Disallow: /store/admin.html\n"
            f"Sitemap: {origin}/sitemap.xml\n"
        )
        return PlainTextResponse(content=text)

    @api.get("/sitemap.xml", include_in_schema=False)
    def sitemap_xml(request: Request):
        origin = public_origin(request)
        xml_body = render_sitemap_xml(origin, get_all_products())
        return Response(content=xml_body, media_type="application/xml; charset=utf-8")

    return api
