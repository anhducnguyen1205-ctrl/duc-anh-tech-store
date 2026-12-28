"""Safe white-margin trimmer for Đức Anh Tech product images.

Trims pure white borders (R >= 248, G >= 248, B >= 248) around products and adds
a uniform ~5% white margin on every side so studio product photos fill their
cards cleanly without clipping white product shells (e.g., Aula F75, Xinmeng M71).
"""
import argparse
import hashlib
import io
import json
import time
from pathlib import Path
from tempfile import NamedTemporaryFile

from PIL import Image, ImageChops, ImageOps

ROOT = Path(__file__).resolve().parents[1]
PRODUCT_IMAGES = ROOT / "frontend" / "images" / "products"
VERIFIED = ROOT / "scripts" / "image_verified.json"
REVISION = ROOT / "scripts" / ".image_revision"

WHITE_THRESHOLD = 248
MARGIN_RATIO = 0.05
MIN_AREA_RATIO = 0.04
MIN_CONTENT_PX = 32
MAX_SIZE = (1000, 1000)
JPEG_QUALITY = 90
SUPPORTED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


def _to_white_rgb(image: Image.Image) -> Image.Image:
    """Apply EXIF orientation and composite alpha onto a clean white RGB canvas."""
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
    """Trim pure-white studio borders safely and leave a uniform white margin.

    Pixels are considered background only when R >= threshold, G >= threshold,
    and B >= threshold (default 248), preventing white product shells from being
    clipped. Full-bleed photos without excess white borders are left untouched.

    Returns:
        (result_image, trimmed): `trimmed` is True only if the image was cropped
        and re-framed.
    """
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

    # Safety check: ensure detected content is large enough to be a real product.
    area_ratio = (crop_w * crop_h) / float(width * height)
    if crop_w < min_content_px or crop_h < min_content_px or area_ratio < min_area_ratio:
        return rgb, False

    # Uniform white border (~5% of the longest content edge) on all 4 sides.
    pad = max(1, round(max(crop_w, crop_h) * margin_ratio))
    tolerance = max(3, round(max(crop_w, crop_h) * 0.01))

    pad_left = left
    pad_top = top
    pad_right = width - right
    pad_bottom = height - bottom

    # Skip full-bleed photos or images whose margins are already within target.
    if max(pad_left, pad_top, pad_right, pad_bottom) <= pad + tolerance:
        return rgb, False

    cropped = rgb.crop(bbox)
    canvas = Image.new("RGB", (crop_w + pad * 2, crop_h + pad * 2), (255, 255, 255))
    canvas.paste(cropped, (pad, pad))
    return canvas, True


def normalize_product_image_bytes(
    data: bytes,
    threshold: int = WHITE_THRESHOLD,
    margin_ratio: float = MARGIN_RATIO,
    max_size: tuple[int, int] = MAX_SIZE,
    quality: int = JPEG_QUALITY,
) -> tuple[bytes, bool]:
    """Decode image bytes, safely trim white borders, resize if needed, and encode JPEG."""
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


def _atomic_write(path: Path, content: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        temp_path = Path(tmp.name)
        tmp.write(content)
    try:
        for attempt in range(3):
            try:
                temp_path.replace(path)
                break
            except PermissionError:
                if attempt == 2:
                    raise
                time.sleep(0.15)
    finally:
        temp_path.unlink(missing_ok=True)


def _sync_verified_hashes(updated_paths: list[Path]) -> None:
    """Keep scripts/image_verified.json and revision marker in sync after trimming."""
    if not updated_paths:
        return
    if VERIFIED.is_file():
        verified = json.loads(VERIFIED.read_text(encoding="utf-8"))
        changed_json = False
        for path in updated_paths:
            key = path.stem
            if key in verified and isinstance(verified[key], dict):
                verified[key]["sha256"] = hashlib.sha256(path.read_bytes()).hexdigest()
                changed_json = True
        if changed_json:
            _atomic_write(VERIFIED, json.dumps(verified, indent=2, ensure_ascii=False).encode("utf-8"))
    if REVISION.is_file():
        _atomic_write(REVISION, str(time.time_ns()).encode("utf-8"))


def trim_directory(
    directory: Path = PRODUCT_IMAGES,
    dry_run: bool = False,
    threshold: int = WHITE_THRESHOLD,
    margin_ratio: float = MARGIN_RATIO,
) -> dict[str, int]:
    """Trim excess white borders on all existing product images in `directory`."""
    files = sorted(
        path for path in directory.iterdir()
        if path.is_file() and path.suffix.lower() in SUPPORTED_EXTENSIONS
    )
    stats = {"total": len(files), "trimmed": 0, "skipped": 0, "errors": 0}
    updated_paths: list[Path] = []

    for path in files:
        try:
            with Image.open(path) as source:
                orig_w, orig_h = source.size
                result, changed = trim_white_margin(
                    source,
                    threshold=threshold,
                    margin_ratio=margin_ratio,
                )
            if not changed:
                stats["skipped"] += 1
                continue

            new_w, new_h = result.size
            if not dry_run:
                output = io.BytesIO()
                ext = path.suffix.lower()
                if ext in (".jpg", ".jpeg"):
                    result.save(output, "JPEG", quality=JPEG_QUALITY, optimize=True)
                elif ext == ".png":
                    result.save(output, "PNG", optimize=True)
                elif ext == ".webp":
                    result.save(output, "WEBP", quality=JPEG_QUALITY)
                _atomic_write(path, output.getvalue())
                updated_paths.append(path)

            stats["trimmed"] += 1
            action_label = "[DRY-RUN]" if dry_run else "[TRIMMED]"
            print(f"{action_label} {path.name:16s} {orig_w}x{orig_h} -> {new_w}x{new_h}")
        except Exception as exc:
            stats["errors"] += 1
            print(f"[ERROR]   {path.name:16s} {exc}")

    if not dry_run:
        _sync_verified_hashes(updated_paths)

    return stats


def main() -> int:
    parser = argparse.ArgumentParser(description="Cắt gọn viền trắng thừa an toàn cho ảnh sản phẩm.")
    parser.add_argument("--dir", type=Path, default=PRODUCT_IMAGES, help="Thư mục ảnh sản phẩm")
    parser.add_argument("--dry-run", action="store_true", help="Chỉ xem trước, không ghi đè file")
    parser.add_argument("--threshold", type=int, default=WHITE_THRESHOLD, help="Ngưỡng trắng (mặc định 248)")
    parser.add_argument("--margin", type=float, default=MARGIN_RATIO, help="Tỷ lệ viền trắng giữ lại (mặc định 0.05)")
    args = parser.parse_args()

    stats = trim_directory(
        directory=args.dir,
        dry_run=args.dry_run,
        threshold=args.threshold,
        margin_ratio=args.margin,
    )
    print(
        f"\nHoàn tất: {stats['trimmed']} ảnh đã cắt gọn, "
        f"{stats['skipped']} ảnh giữ nguyên, "
        f"{stats['errors']} lỗi (tổng {stats['total']} ảnh)."
    )
    return 1 if stats["errors"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
