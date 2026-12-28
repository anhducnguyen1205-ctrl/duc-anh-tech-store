"""Download and normalize product photos for the local Đức Anh Tech catalog."""
import argparse
import hashlib
import io
import json
import re
import sys
import time
from contextlib import closing
import unicodedata
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.parse import unquote, urljoin, urlsplit

import requests
from ddgs import DDGS
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from backend.main import get_db, parse_json_list
from backend.product_images import GALLERY_SLOTS, image_filename, managed_image_url, available_image_url

CANDIDATES = ROOT / "scripts" / "image_candidates"
PRODUCT_IMAGES = ROOT / "frontend" / "images" / "products"
REVIEWS = ROOT / "scripts" / "image_reviews.json"
VERIFIED = ROOT / "scripts" / "image_verified.json"
REVISION = ROOT / "scripts" / ".image_revision"
MAX_BYTES = 15 * 1024 * 1024
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Accept-Language": "vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7",
}
GEAR_SHOPS = ("gearvn.com", "kicap.vn", "soigear.vn", "memoryzone.com.vn")
# Both the downloader and picker use the same catalog model and combo definitions.
from backend.seed import PRODUCTS_DATA

CATALOG = {item["sku"]: item for item in PRODUCTS_DATA}
MODELS = {
    item["model"]: (
        item["model"],
        item["model"] + " product",
        tuple(re.findall(r"[a-z0-9]+", item["model"].casefold().replace("10.000", "10000").replace("20.000", "20000"))),
    )
    for item in PRODUCTS_DATA if "components" not in item
}
# Search-result matching normalizes punctuation and units. Use distinctive tokens.
MODELS["Baseus Crystal Shine USB-C to C 100W"] = (
    "Baseus Crystal Shine 100W", "Baseus Crystal Shine 100W USB-C cable", ("baseus", "crystal", "shine", "100w")
)
MODELS["Anker 322 USB-C to C 60W"] = (
    "Anker 322 USB-C 60W", "Anker 322 USB-C cable 60W", ("anker", "322", "60w")
)
MODELS["Ugreen USB-C sang 3.5mm & Sạc PD 60W"] = (
    "Ugreen USB C 3.5mm PD 60W", "Ugreen USB C 3.5mm PD 60W adapter", ("ugreen", "3", "5mm", "60w")
)
MODELS["HyperWork Desk Shelf"] = (
    "HyperWork DS02", "HyperWork DS02 wooden monitor shelf", ("hyperwork", "ds02")
)
COMBOS = {item["model"]: [CATALOG[sku]["model"] for sku in item["components"]]
          for item in PRODUCTS_DATA if "components" in item}


def match_fragment(name, mapping):
    return next((key for key in mapping if key.casefold() in name.casefold()), None)


def search_spec(product):
    model = match_fragment(product["name"], MODELS)
    return MODELS[model] if model and product["category"] != "combo-setup" else None


def search_query(product):
    spec = search_spec(product)
    return spec[0] if spec else model_keyword(product)


def model_keyword(product):
    if product["category"] == "combo-setup":
        combo = match_fragment(product["name"], COMBOS)
        if combo:
            return " + ".join(COMBOS[combo])
    model = match_fragment(product["name"], MODELS)
    if model:
        return MODELS[model][0]
    return " ".join(product["name"].split()[:8])


def folded_text(text):
    text = unicodedata.normalize("NFKD", unquote(str(text or "")).casefold().replace("đ", "d"))
    text = "".join(char for char in text if not unicodedata.combining(char))
    # Normalize model formats such as "100 W", "90 x 40 cm", and "10.000 mAh".
    text = re.sub(r"(?<=\d)[.,](?=\d{3}\b)", "", text)
    text = re.sub(r"(?<=\d)\s*x\s*(?=\d)", "x", text)
    text = re.sub(r"(?<=\d)\s+(?=mah\b|cm\b|w\b)", "", text)
    return " ".join(re.findall(r"[a-z0-9]+", text))


def folded_words(text):
    return set(folded_text(text).split())


TOKEN_ALIASES = {
    "ii": {"ii", "2"}, "iii": {"iii", "3"}, "2": {"2", "ii"}, "3": {"3", "iii"},
    "90x40": {"90x40", "90x40cm"},
    "keyboard": {"keyboard", "ban"}, "wrist": {"wrist", "ke"}, "walnut": {"walnut", "oc"},
}

MODEL_PHRASES = {
    ("logitech", "g", "pro", "x", "superlight", "2"): ("superlight 2", "superlight ii"),
    ("hyperx", "cloud", "iii"): ("cloud iii", "cloud 3"),
    ("hyperx", "cloud", "earbuds", "ii"): ("earbuds ii", "earbuds 2"),
    ("moondrop", "chu", "ii"): ("chu ii", "chu 2"),
    ("jbl", "go", "4"): ("go 4",),
    ("logitech", "g", "pro", "x", "2", "lightspeed"): ("pro x 2", "pro x ii"),
}


def matches_model(text, required_tokens):
    text = folded_text(text)
    words = set(text.split())
    if not required_tokens or not all(TOKEN_ALIASES.get(token, {token}) & words for token in required_tokens):
        return False
    phrases = MODEL_PHRASES.get(tuple(required_tokens), ())
    return not phrases or any(f" {phrase} " in f" {text} " for phrase in phrases)


BLOCKED = {"youtube", "youtu", "tiktok", "facebook", "fbcdn", "pinterest", "pinimg", "openai", "chatgpt",
           "wallpaper", "logo", "sticker", "template", "memes"}


def clean_result(*fields):
    words = set().union(*(folded_words(field) for field in fields))
    if words & BLOCKED:
        return False
    for field in fields:
        text = folded_text(field)
        if any(phrase in text for phrase in ("hoa hong", "chuc mung nam moi", "new year", "ban tuong trinh",
                                             "replacement parts", "protective case", "bao da", "vo bao ve")):
            return False
    return True


MODEL_EXCLUSIONS = {
    ("hyperx", "cloud", "iii"): ("earbud", "earbuds", "earphones", "wireless", "cloud iii s"),
    ("logitech", "g", "pro", "x", "2", "lightspeed"): ("mouse", "superlight", "chuot"),
    ("logitech", "g", "pro", "x", "superlight", "2"): ("dex", "headset"),
    ("aula", "f75"): ("f75 pro", "f75 max"),
    ("razer", "deathadder", "v3"): ("deathadder v3 pro", "deathadder v3 hyperspeed"),
    ("razer", "viper", "v3", "hyperspeed"): ("viper v3 pro",),
}


def relevant_result(title, page, url, tokens, require_title=False):
    if not clean_result(title, page, url):
        return False
    title_matches = matches_model(title, tokens)
    if require_title and not title_matches:
        return False
    if not title_matches:
        if not any(matches_model(field, tokens) for field in (page, url)):
            return False
        # A model in an article URL alone may lead to a generic comparison thumbnail.
        if folded_words(title) & {"best", "top", "vs", "comparison", "ranking"}:
            return False
    combined = " " + " ".join(folded_text(field) for field in (title, page, url)) + " "
    excluded = MODEL_EXCLUSIONS.get(tuple(tokens), ())
    return not any(f" {phrase} " in combined for phrase in (*excluded, "keycap set", "keyboard cover", "replacement cable", "protective case"))


def products():
    with closing(get_db()) as conn, conn.cursor() as cur:
        cur.execute("SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='products'")
        columns = {row["column_name"] for row in cur.fetchall()}
        sku = "COALESCE(NULLIF(TRIM(sku::text), ''), 'DAT-' || LPAD(id::text, GREATEST(2, LENGTH(id::text)), '0'))" if "sku" in columns else "'DAT-' || LPAD(id::text, GREATEST(2, LENGTH(id::text)), '0')"
        image_url = "image_url" if "image_url" in columns else "image AS image_url"
        gallery = "gallery_images" if "gallery_images" in columns else "'[]'::text AS gallery_images"
        cur.execute(f"SELECT id, {sku} AS sku, name, category, image, {image_url}, {gallery} FROM products ORDER BY id")
        rows = [dict(row) for row in cur.fetchall()]
    seen = set()
    for row in rows:
        key = row["sku"]
        if not re.fullmatch(r"[A-Za-z0-9_-]{1,80}", key) or key.casefold() in seen:
            raise ValueError(f"SKU không hợp lệ hoặc trùng: {key}")
        seen.add(key.casefold())
    return rows


def atomic_write(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        temp = Path(tmp.name)
        tmp.write(content)
    try:
        for attempt in range(3):
            try:
                temp.replace(path)
                break
            except PermissionError:
                if attempt == 2:
                    raise
                time.sleep(0.15)
    finally:
        temp.unlink(missing_ok=True)


def normalize(data, strict_dimensions=True):
    if len(data) > MAX_BYTES:
        raise ValueError("Ảnh vượt quá 15 MB")
    with Image.open(io.BytesIO(data)) as source:
        source.verify()
    with Image.open(io.BytesIO(data)) as source:
        image = ImageOps.exif_transpose(source)
        w, h = image.size
        if strict_dimensions and (min(w, h) < 400 or not 0.6 <= w / h <= 1.8):
            raise ValueError(f"Kích thước/tỷ lệ không hợp lệ: {w}x{h}")
        rgba = image.convert("RGBA")
        rgb = Image.new("RGB", rgba.size, "white")
        rgb.paste(rgba, mask=rgba.getchannel("A"))
        rgb.thumbnail((1000, 1000), Image.Resampling.LANCZOS)
        output = io.BytesIO()
        rgb.save(output, "JPEG", quality=90, optimize=True)
        return output.getvalue()


def valid_file(path, strict_dimensions=True):
    try:
        normalize(path.read_bytes(), strict_dimensions=strict_dimensions)
        return True
    except (OSError, ValueError, Image.DecompressionBombError):
        return False


def download(url, session, strict_source=False, strict_dimensions=True, timeout=(8, 15)):
    if urlsplit(url).scheme not in ("http", "https") or not urlsplit(url).hostname:
        raise ValueError("Chỉ hỗ trợ URL HTTP/HTTPS")
    time.sleep(0.5)
    with session.get(url, headers=HEADERS, timeout=timeout, stream=True) as response:
        response.raise_for_status()
        if strict_source and not clean_result(url, response.url):
            raise ValueError("Nguồn ảnh bị chặn")
        data = bytearray()
        for chunk in response.iter_content(65536):
            data.extend(chunk)
            if len(data) > MAX_BYTES:
                raise ValueError("Ảnh vượt quá 15 MB")
    return normalize(bytes(data), strict_dimensions=strict_dimensions)


def shop_products(payload):
    """Handle product arrays and common storefront JSON response envelopes."""
    if isinstance(payload, list):
        for item in payload:
            yield from shop_products(item)
    elif isinstance(payload, dict):
        if payload.get("title") or payload.get("name"):
            yield payload
        for key in ("products", "data", "results", "items", "resources", "result"):
            if key in payload:
                yield from shop_products(payload[key])


def shop_image_urls(value):
    if isinstance(value, str):
        if value.strip():
            yield value.strip()
    elif isinstance(value, list):
        for item in value:
            yield from shop_image_urls(item)
    elif isinstance(value, dict):
        for key in ("src", "url", "original_src", "originalSrc", "image", "preview_image"):
            if key in value:
                yield from shop_image_urls(value[key])


def gear_shop_results(domain, query, tokens, session):
    base = f"https://{domain}/"
    response = session.get(urljoin(base, "search"), params={"type": "product", "view": "json", "q": query},
                           headers={**HEADERS, "Accept": "application/json", "Referer": base}, timeout=4)
    response.raise_for_status()
    for item in shop_products(response.json()):
        title = item.get("title") or item.get("name") or ""
        if not isinstance(title, str) or not matches_model(title, tokens):
            continue
        page = item.get("url") or item.get("product_url") or (f"/products/{item['handle']}" if item.get("handle") else "")
        page = urljoin(base, page) if isinstance(page, str) else base
        seen = set()
        for key in ("featured_image", "image", "images", "thumbnail", "thumbnail_url", "image_url", "featured_media", "preview_image"):
            for value in shop_image_urls(item.get(key)):
                url = urljoin(base, value)
                if urlsplit(url).scheme not in ("http", "https") or url in seen:
                    continue
                seen.add(url)
                if relevant_result(title, page, url, tokens, require_title=True):
                    yield {"source": domain, "title": title, "page": page, "url": url}


def tiki_results(query, tokens, session):
    time.sleep(0.5)
    response = session.get("https://tiki.vn/api/v2/products", params={"limit": 15, "q": query},
                           headers={**HEADERS, "Accept": "application/json", "Referer": "https://tiki.vn/"},
                           timeout=(8, 15))
    response.raise_for_status()
    for item in response.json().get("data", []):
        title = item.get("name", "")
        url = item.get("thumbnail_url", "")
        if not isinstance(url, str) or not url or not relevant_result(title, "", url, tokens, require_title=True):
            continue
        large = re.sub(r"/cache/\d+x\d+/", "/cache/w1200/", url)
        yield {"source": "Tiki", "title": title, "page": "", "url": large, "fallback_url": url if large != url else None}


def duckduckgo_results(query, tokens, search_client=None):
    time.sleep(0.5)
    client = search_client or DDGS(timeout=15)
    results = client.images(query + " product", backend="duckduckgo", max_results=35)
    for item in sorted(results, key=lambda item: not matches_model(item.get("title"), tokens)):
        title = item.get("title", "")
        page = item.get("url", "")
        url = item.get("image", "")
        if not isinstance(url, str) or not url or not clean_result(title, page, url, item.get("source", "")):
            continue
        if not relevant_result(title, page, url, tokens):
            continue
        yield {"source": "DuckDuckGo", "title": title, "page": page, "url": url}


def source_results(spec, session, custom_query=None, search_client=None, shop_query=None, shops_only=False):
    tiki_query, duck_query, tokens = spec
    for domain in GEAR_SHOPS:
        try:
            yield from gear_shop_results(domain, custom_query or shop_query or tiki_query, tokens, session)
        except (requests.RequestException, ValueError, TypeError) as exc:
            print(f"  {domain}: {exc}", flush=True)
    if shops_only:
        return
    try:
        yield from tiki_results(custom_query or tiki_query, tokens, session)
    except Exception as exc:
        print(f"  Tiki: {exc}", flush=True)
    queries = [custom_query] if custom_query else list(dict.fromkeys((duck_query, tiki_query)))
    for query in queries:
        try:
            yield from duckduckgo_results(query, tokens, search_client)
        except Exception as exc:
            print(f"  DuckDuckGo: {exc}", flush=True)


def main_path(product):
    return slot_path(product, 1)


def slot_path(product, slot):
    return PRODUCT_IMAGES / image_filename(product, slot)


def has_existing_image(product):
    return bool((product.get("image") or "").strip() or (product.get("image_url") or "").strip() or main_path(product).exists())


def candidate_path(product, number):
    return CANDIDATES / product["sku"] / f"{number}.jpg"


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}


def candidate_metadata(product):
    return CANDIDATES / product["sku"] / "sources.json"


def other_image_hashes(product):
    """Include all other SKUs, including applied images after candidate cleanup."""
    sku = product["sku"].casefold()
    own_names = {image_filename(product, slot).casefold() for slot in GALLERY_SLOTS}
    paths = [p for p in PRODUCT_IMAGES.glob("*.jpg") if p.name.casefold() not in own_names]
    paths += [p for p in CANDIDATES.glob("*/*.jpg") if p.parent.name.casefold() != sku]
    result = set()
    for path in paths:
        try:
            result.add(digest(path.read_bytes()))
        except FileNotFoundError:
            continue
    return result


def verified_main(product):
    path = main_path(product)
    record = read_json(VERIFIED).get(product["sku"], {})
    return valid_file(path, strict_dimensions=not record.get("manual")) and record.get("sha256") == digest(path.read_bytes()) and (record.get("manual") or record_matches(product, record))


def verified_candidate(product, number, metadata=None):
    path = candidate_path(product, number)
    metadata = read_json(candidate_metadata(product)) if metadata is None else metadata
    record = metadata.get(str(number), {})
    if not valid_file(path) or record.get("sha256") != digest(path.read_bytes()):
        return False
    return record_matches(product, record)


def record_matches(product, record):
    if record.get("source") == "collage":
        return product["category"] == "combo-setup"
    spec = search_spec(product)
    if not spec:
        return False
    if record.get("source") in ("Tiki", *GEAR_SHOPS):
        return relevant_result(record.get("title"), record.get("page"), record.get("url"), spec[2], require_title=True)
    return record.get("source") == "DuckDuckGo" and relevant_result(record.get("title"), record.get("page"), record.get("url"), spec[2])


def review_keys():
    return set(json.loads(REVIEWS.read_text(encoding="utf-8"))) if REVIEWS.exists() else set()


def apply_image(product, data, manual=False, sync_reviewed=False, canonical=False, only_missing=False, slot=1):
    normalized = normalize(data, strict_dimensions=not (manual or sync_reviewed))
    data = data if canonical else normalized
    return change_gallery(product, slot, "save", data, manual, sync_reviewed, only_missing)


def restore_file(path, content):
    if content is None:
        path.unlink(missing_ok=True)
    else:
        atomic_write(path, content)


def change_gallery(product, slot, action, data=None, manual=True, sync_reviewed=False, only_missing=False):
    if slot not in GALLERY_SLOTS or action not in ("save", "delete", "promote") or (action == "promote" and slot == 1):
        raise ValueError("Thao tác hoặc ô ảnh không hợp lệ")
    paths = {n: slot_path(product, n) for n in GALLERY_SLOTS}
    affected = (1, slot) if action == "promote" else (slot,)
    with closing(get_db()) as conn, conn.cursor() as cur:
        # Serialize image writes across the CLI and picker, including the shared review file.
        cur.execute("SELECT pg_advisory_xact_lock(8765)")
        cur.execute("SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='products'")
        columns = {row["column_name"] for row in cur.fetchall()}
        if "image_url" not in columns:
            cur.execute("ALTER TABLE products ADD COLUMN IF NOT EXISTS image_url VARCHAR(500) DEFAULT ''")
        if "gallery_images" not in columns:
            cur.execute("ALTER TABLE products ADD COLUMN IF NOT EXISTS gallery_images TEXT DEFAULT '[]'")
        cur.execute("SELECT image, image_url, gallery_images FROM products WHERE id=%s FOR UPDATE", (product["id"],))
        current = cur.fetchone()
        if not current:
            raise ValueError("Sản phẩm đã bị xóa")
        if only_missing:
            if paths[slot].exists() or (slot == 1 and has_existing_image({**product, **dict(current)})):
                return
            if slot > 1:
                managed = {managed_image_url(product, n) for n in GALLERY_SLOTS}
                legacy = [url for url in parse_json_list(current.get("gallery_images")) if url not in managed and available_image_url(url)]
                if len(legacy) + sum(paths[n].is_file() for n in (2, 3)) >= 2:
                    return
        reviewed = review_keys()
        if not manual and not sync_reviewed and slot == 1 and product["sku"] in reviewed:
            return
        old = {n: paths[n].read_bytes() if paths[n].is_file() else None for n in affected}
        if action != "save" and old[slot] is None:
            raise ValueError("Ô này chưa có ảnh")
        old_reviews = REVIEWS.read_bytes() if REVIEWS.exists() else None
        old_verified = VERIFIED.read_bytes() if VERIFIED.exists() else None
        verified = read_json(VERIFIED)
        updated = {}
        if action == "save":
            fingerprint = digest(data)
            if fingerprint in other_image_hashes(product):
                raise ValueError("Ảnh này đã được sử dụng hoặc lưu làm ứng viên cho SKU khác")
            if any(n != slot and path.is_file() and digest(path.read_bytes()) == fingerprint for n, path in paths.items()):
                raise ValueError("Ảnh này đã có trong một ô khác của sản phẩm")
            candidate_record = next((record for record in read_json(candidate_metadata(product)).values() if record.get("sha256") == fingerprint), {})
            if not manual and not sync_reviewed and not record_matches(product, candidate_record):
                raise ValueError("Ảnh tự động chưa có nguồn khớp model")
            if sync_reviewed:
                candidate_record = verified.get(paths[slot].stem, {})
            updated[slot] = (data, {**candidate_record, "sha256": fingerprint, "manual": manual or sync_reviewed})
        elif action == "delete":
            updated[slot] = (None, None)
        else:
            for target, source in ((1, slot), (slot, 1)):
                content = old[source]
                record = verified.get(paths[source].stem, {})
                updated[target] = (content, {**record, "sha256": digest(content), "manual": True} if content is not None else None)
        try:
            for n, (content, record) in updated.items():
                restore_file(paths[n], content)
                if record is None:
                    verified.pop(paths[n].stem, None)
                else:
                    verified[paths[n].stem] = record
            primary = managed_image_url(product) if paths[1].is_file() else ""
            if 1 not in updated and not primary:
                primary = available_image_url(current.get("image")) or available_image_url(current.get("image_url"))
            gallery = [managed_image_url(product, n) for n in (2, 3) if paths[n].is_file()]
            managed_urls = {managed_image_url(product, n) for n in GALLERY_SLOTS}
            for url in parse_json_list(current.get("gallery_images")):
                if len(gallery) < 2 and url not in managed_urls and url != primary and url not in gallery and available_image_url(url):
                    gallery.append(url)
            cur.execute("UPDATE products SET image=%s, image_url=%s, gallery_images=%s WHERE id=%s", (primary, primary, json.dumps(gallery, ensure_ascii=False), product["id"]))
            atomic_write(VERIFIED, json.dumps(verified, indent=2).encode())
            if 1 in updated and manual:
                if updated[1][0] is None:
                    reviewed.discard(product["sku"])
                else:
                    reviewed.add(product["sku"])
                atomic_write(REVIEWS, json.dumps(sorted(reviewed), indent=2).encode())
            conn.commit()
        except Exception:
            conn.rollback()
            for n, content in old.items():
                restore_file(paths[n], content)
            restore_file(VERIFIED, old_verified)
            if 1 in updated and manual:
                restore_file(REVIEWS, old_reviews)
            raise
    atomic_write(REVISION, str(time.time_ns()).encode())
    product["image"] = product["image_url"] = primary
    product["gallery_images"] = gallery


def combo_components(product, all_products):
    entry = CATALOG.get(product["sku"])
    if not entry or "components" not in entry or entry["name"] != product["name"]:
        raise ValueError("Combo không khớp danh mục")
    rows = {row["sku"]: row for row in all_products}
    missing = []
    paths = []
    for sku in entry["components"]:
        row = rows.get(sku)
        if not row or row["name"] != CATALOG[sku]["name"] or not main_path(row).is_file():
            missing.append(sku)
        else:
            paths.append(main_path(row))
    return paths, missing


def collage(product, all_products):
    components, missing = combo_components(product, all_products)
    if missing:
        return None
    canvas = Image.new("RGB", (1000, 800), "white")
    boxes = [(40, 160, 460, 480), (520, 160, 440, 480)]
    if len(components) == 3:
        boxes = [(30, 55, 940, 350), (35, 425, 450, 340), (515, 425, 450, 340)]
    for source, (x, y, w, h) in zip(components, boxes):
        with Image.open(source) as image:
            image = ImageOps.contain(image.convert("RGB"), (w, h))
            canvas.paste(image, (x + (w-image.width)//2, y + (h-image.height)//2))
    output = io.BytesIO()
    canvas.save(output, "JPEG", quality=92)
    return output.getvalue()


def fetch_candidates(product, all_products, session, query=None, refresh=False, search_client=None, shops_only=False):
    slots = {n: candidate_path(product, n) for n in (1, 2, 3)}
    metadata = read_json(candidate_metadata(product))
    used = other_image_hashes(product)
    selected = {}
    records = {}
    if product["category"] == "combo-setup":
        combined = collage(product, all_products)
        if combined and digest(combined) not in used:
            selected[1] = combined
            records[1] = {"source": "collage", "sha256": digest(combined)}
    else:
        if not refresh:
            for n, path in slots.items():
                if verified_candidate(product, n, metadata):
                    data = path.read_bytes()
                    if digest(data) not in used:
                        used.add(digest(data))
                        selected[n] = data
                        records[n] = metadata[str(n)]
        spec = search_spec(product)
        missing = [n for n in slots if n not in selected]
        if missing and spec:
            seen_urls = set()
            for result in source_results(spec, session, query, search_client, model_keyword(product), shops_only):
                if result["url"] in seen_urls:
                    continue
                seen_urls.add(result["url"])
                data = None
                for url in filter(None, (result["url"], result.get("fallback_url"))):
                    try:
                        data = download(url, session, strict_source=True, timeout=4 if result["source"] in GEAR_SHOPS else (8, 15))
                        result["url"] = url
                        break
                    except (requests.RequestException, OSError, ValueError, Image.DecompressionBombError):
                        continue
                if data is None:
                    continue
                fingerprint = digest(data)
                if fingerprint in used:
                    continue
                used.add(fingerprint)
                n = missing.pop(0)
                selected[n] = data
                records[n] = {**result, "sha256": fingerprint}
                print(f"  #{n} {result['source']}: {result['title']}", flush=True)
                if not missing:
                    break
    # A failed custom search preserves only the previously verified candidates.
    if refresh and not selected:
        raise RuntimeError("Không tìm được ảnh khớp model; hãy dán URL hoặc chọn file ảnh thủ công")
    with closing(get_db()) as conn, conn.cursor() as cur:
        cur.execute("SELECT pg_advisory_xact_lock(8765)")
        other_hashes = other_image_hashes(product)
        selected = {n: data for n, data in selected.items() if digest(data) not in other_hashes}
        for n, data in selected.items():
            atomic_write(slots[n], data)
        for n in slots.keys() - selected.keys():
            slots[n].unlink(missing_ok=True)
        if selected:
            atomic_write(candidate_metadata(product), json.dumps({str(n): records[n] for n in selected}, ensure_ascii=False, indent=2).encode("utf-8"))
        else:
            candidate_metadata(product).unlink(missing_ok=True)
        conn.commit()
    return len(selected)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--only-missing", action="store_true", help="Chỉ quét SKU chưa có đường dẫn hoặc file ảnh chính; giữ nguyên ảnh đã có")
    parser.add_argument("--shops-only", action="store_true", help="Chỉ thử JSON của bốn shop gear Việt Nam, bỏ qua Tiki và DuckDuckGo")
    parser.add_argument("--list", action="store_true", help="Chỉ hiển thị SKU và từ khóa, không thay đổi dữ liệu")
    args = parser.parse_args()
    rows = products()
    rows.sort(key=lambda row: row["category"] == "combo-setup")
    print(f"Tìm thấy {len(rows)} sản phẩm.")
    targets = [row for row in rows if not has_existing_image(row)] if args.only_missing else rows
    target_skus = {row["sku"] for row in targets}
    if args.only_missing:
        print(f"Chỉ quét {len(targets)} SKU trống ảnh; bỏ qua {len(rows) - len(targets)} SKU đã có ảnh.")
    with requests.Session() as session, DDGS(timeout=15) as search_client:
        for product in targets:
            sku = product["sku"]
            spec = search_spec(product)
            print(f"{sku}: {search_query(product)} | {list(spec[2]) if spec else 'ghép combo / duyệt tay'}", flush=True)
            if args.list:
                continue
            try:
                reviewed = review_keys()
                empty = [n for n in GALLERY_SLOTS if not slot_path(product, n).exists()]
                if has_existing_image(product) or sku in reviewed:
                    empty = [n for n in empty if n != 1]
                managed = {managed_image_url(product, n) for n in GALLERY_SLOTS}
                legacy = [url for url in parse_json_list(product.get("gallery_images")) if url not in managed and available_image_url(url)]
                side_capacity = max(0, 2 - len(legacy) - sum(slot_path(product, n).is_file() for n in (2, 3)))
                empty = ([1] if 1 in empty else []) + [n for n in empty if n != 1][:side_capacity]
                if not empty:
                    print("  Các ô ảnh đã có, bỏ qua.", flush=True)
                    continue
                count = fetch_candidates(product, rows, session, refresh=False, search_client=search_client, shops_only=args.shops_only)
                used = {digest(slot_path(product, n).read_bytes()) for n in GALLERY_SLOTS if slot_path(product, n).is_file()}
                for n in GALLERY_SLOTS:
                    if not empty or not verified_candidate(product, n):
                        continue
                    data = candidate_path(product, n).read_bytes()
                    fingerprint = digest(data)
                    if fingerprint in used:
                        continue
                    apply_image(product, data, canonical=True, only_missing=True, slot=empty.pop(0))
                    used.add(fingerprint)
                print(f"  {count}/3 ứng viên.", flush=True)
            except Exception as exc:
                print(f"  Lỗi: {exc}", flush=True)
    if args.list:
        return 0
    rows = products()
    missing = [p["sku"] for p in rows if not verified_main(p) or p["image"] != f"images/products/{p['sku']}.jpg" or p["image_url"] != p["image"]]
    incomplete = [p["sku"] for p in rows if p["sku"] in target_skus and p["category"] != "combo-setup" and p["sku"] not in review_keys() and sum(verified_candidate(p, n) for n in (1, 2, 3)) < 3]
    print(f"\nĐã gắn ảnh đã kiểm tra: {len(rows) - len(missing)}/{len(rows)} SKU.")
    print("SKU chưa có ảnh chính: " + (", ".join(missing) or "Không có"))
    print("SKU lẻ chưa đủ 3 ứng viên: " + (", ".join(incomplete) or "Không có"))
    print(f"Tổng ảnh cục bộ: {sum(slot_path(p, n).is_file() for p in rows for n in GALLERY_SLOTS)}/{len(rows) * 3}")
    if missing:
        print("Mở scripts/image_picker.py để dán URL hoặc chọn file cho các SKU còn thiếu.")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
