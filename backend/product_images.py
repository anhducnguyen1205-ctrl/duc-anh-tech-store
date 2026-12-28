"""Shared product gallery paths and image normalization for the API and local image picker."""
import io
import re
import secrets
import time
import unicodedata
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.parse import unquote, urlsplit

from PIL import Image, ImageChops, ImageOps


FRONTEND_DIR = Path(__file__).resolve().parents[1] / "frontend"
PRODUCT_IMAGES = FRONTEND_DIR / "images" / "products"
GALLERY_SLOTS = (1, 2, 3)

WHITE_THRESHOLD = 248
MARGIN_RATIO = 0.05
MIN_AREA_RATIO = 0.04
MIN_CONTENT_PX = 32
MAX_IMAGE_SIZE = (1000, 1000)
JPEG_QUALITY = 90
MAX_IMAGE_BYTES = 15 * 1024 * 1024


def product_sku(product):
    sku = str(product.get("sku") or "").strip()
    if re.fullmatch(r"[A-Za-z0-9_-]{1,80}", sku):
        return sku
    return f"DAT-{int(product['id']):02d}"


def image_filename(product, slot=1):
    if slot not in GALLERY_SLOTS:
        raise ValueError("Ô ảnh không hợp lệ")
    suffix = "" if slot == 1 else f"-{slot}"
    return f"{product_sku(product)}{suffix}.jpg"


def managed_image_url(product, slot=1):
    return f"images/products/{image_filename(product, slot)}"


def managed_image_path(product, slot=1):
    return PRODUCT_IMAGES / image_filename(product, slot)


def available_image_url(value):
    """Check local static files without requesting existing remote URLs."""
    value = str(value or "").strip()
    if not value:
        return ""
    try:
        parsed = urlsplit(value)
    except ValueError:
        return ""
    if parsed.scheme in ("http", "https") and parsed.netloc:
        return value
    if parsed.scheme or parsed.netloc:
        return ""
    path = (FRONTEND_DIR / unquote(parsed.path).lstrip("/")).resolve()
    return value if path.is_relative_to((FRONTEND_DIR / "images").resolve()) and path.is_file() else ""


def resolve_product_images(product, stored_gallery):
    primary = available_image_url(product.get("image")) or available_image_url(product.get("image_url"))
    if not primary and managed_image_path(product).is_file():
        primary = managed_image_url(product)
    secondary = []
    # The database is authoritative for saved gallery links, including Admin edits.
    for value in stored_gallery:
        url = available_image_url(value)
        if url and url != primary and url not in secondary:
            secondary.append(url)
        if len(secondary) == 2:
            break
    return primary, secondary


def _to_white_rgb(image: Image.Image) -> Image.Image:
    """Apply EXIF orientation and composite transparency onto a clean white RGB canvas."""
    image = ImageOps.exif_transpose(image)
    if image.mode == "RGB":
        return image
    rgba = image.convert("RGBA")
    rgb = Image.new("RGB", rgba.size, (255, 255, 255))
    rgb.paste(rgba, mask=rgba.getchannel("A"))
    return rgb


def trim_white_margin(
    image: Image.Image,
    threshold: int = WHITE_THRESHOLD,
    margin_ratio: float = MARGIN_RATIO,
    min_area_ratio: float = MIN_AREA_RATIO,
    min_content_px: int = MIN_CONTENT_PX,
) -> tuple[Image.Image, bool]:
    """Safely trim excess pure-white borders (R,G,B >= 248) and keep ~5% margin."""
    rgb = _to_white_rgb(image)
    width, height = rgb.size
    if width <= 0 or height <= 0:
        return rgb, False

    lut = [255 if value < threshold else 0 for value in range(256)]
    r, g, b = rgb.split()
    mask = ImageChops.lighter(ImageChops.lighter(r.point(lut), g.point(lut)), b.point(lut))
    bbox = mask.getbbox()
    if bbox is None:
        return rgb, False

    left, top, right, bottom = bbox
    crop_w = right - left
    crop_h = bottom - top

    area_ratio = (crop_w * crop_h) / float(width * height)
    if crop_w < min_content_px or crop_h < min_content_px or area_ratio < min_area_ratio:
        return rgb, False

    pad = max(1, round(max(crop_w, crop_h) * margin_ratio))
    tolerance = max(3, round(max(crop_w, crop_h) * 0.01))

    if max(left, top, width - right, height - bottom) <= pad + tolerance:
        return rgb, False

    cropped = rgb.crop(bbox)
    canvas = Image.new("RGB", (crop_w + pad * 2, crop_h + pad * 2), (255, 255, 255))
    canvas.paste(cropped, (pad, pad))
    return canvas, True


def normalize_product_image_bytes(
    data: bytes,
    threshold: int = WHITE_THRESHOLD,
    margin_ratio: float = MARGIN_RATIO,
    max_size: tuple[int, int] = MAX_IMAGE_SIZE,
    quality: int = JPEG_QUALITY,
) -> tuple[bytes, bool]:
    """Decode image bytes, safely trim white borders, resize max 1000px, and encode RGB JPEG."""
    if not data:
        raise ValueError("Dữ liệu ảnh trống")
    if len(data) > MAX_IMAGE_BYTES:
        raise ValueError("Dung lượng ảnh vượt quá giới hạn 15MB")
    try:
        with Image.open(io.BytesIO(data)) as source:
            trimmed_img, changed = trim_white_margin(
                source,
                threshold=threshold,
                margin_ratio=margin_ratio,
            )
            trimmed_img.thumbnail(max_size, Image.Resampling.LANCZOS)
            output = io.BytesIO()
            trimmed_img.save(output, "JPEG", quality=quality, optimize=True)
            return output.getvalue(), changed
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError("Không đọc được định dạng ảnh hợp lệ") from exc


def _slugify_prefix(value: str, max_len: int = 36) -> str:
    text = unicodedata.normalize("NFKD", str(value or "").strip())
    text = text.replace("đ", "d").replace("Đ", "D")
    ascii_text = text.encode("ascii", "ignore").decode("ascii")
    slug = re.sub(r"[^A-Za-z0-9_-]+", "-", ascii_text).strip("-_").lower()
    return slug[:max_len].strip("-_")


def build_uploaded_product_filename(
    sku: str = "",
    product_name: str = "",
    slot: int | None = None,
) -> str:
    """Create a clean, collision-free .jpg filename inside frontend/images/products/."""
    clean_sku = str(sku or "").strip()
    if re.fullmatch(r"[A-Za-z0-9_-]{1,60}", clean_sku):
        prefix = clean_sku
    else:
        prefix = _slugify_prefix(product_name) or "prod"

    slot_tag = f"-{slot}" if slot in GALLERY_SLOTS else ""
    stamp = int(time.time())
    rand_hex = secrets.token_hex(3)
    return f"{prefix}{slot_tag}-{stamp}-{rand_hex}.jpg"


def save_normalized_product_image(
    raw_bytes: bytes,
    *,
    sku: str = "",
    product_name: str = "",
    slot: int | None = None,
) -> dict:
    """Normalize image bytes and atomically write a new .jpg into frontend/images/products/."""
    normalized_bytes, trimmed = normalize_product_image_bytes(raw_bytes)
    PRODUCT_IMAGES.mkdir(parents=True, exist_ok=True)
    filename = build_uploaded_product_filename(sku=sku, product_name=product_name, slot=slot)
    target_path = PRODUCT_IMAGES / filename

    with NamedTemporaryFile(dir=PRODUCT_IMAGES, delete=False) as tmp:
        temp_path = Path(tmp.name)
        tmp.write(normalized_bytes)
    try:
        temp_path.replace(target_path)
    finally:
        temp_path.unlink(missing_ok=True)

    return {
        "filename": filename,
        "url": f"images/products/{filename}",
        "trimmed": trimmed,
        "size": len(normalized_bytes),
    }
