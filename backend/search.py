"""Search the filtered storefront catalog, including computed DAT codes."""
import re

from backend import advice
from backend.comparison import get_product_compare_group


def _words(text):
    text = advice.plain(text)
    text = re.sub(r"\b(?:usb[\s-]*(?:type[\s-]*)?|type[\s-]*)c\b", "usbc", text)
    text = re.sub(r"(?<=\d)\s+(?=(?:w|mah|hz|dpi)\b)", "", text)
    return " ".join(re.findall(r"[a-z0-9]+", text))


def search_products(products, query, *, ranked=True):
    """Preserve the database's explicit sort, or rank matches in the default view."""
    sku = _words(query).replace(" ", "")
    if not sku:
        return []
    exact = [p for p in products if _words(p["sku"]).replace(" ", "") == sku]
    if exact or re.fullmatch(r"dat\d{2,}", sku):
        return exact

    raw, ceiling = advice.split_price_ceiling(query)
    phrase = _words(raw)
    compact = phrase.replace(" ", "")
    words = phrase.split()
    kinds = advice.extract_kinds(phrase)
    if re.search(r"\bcap usbc\b", phrase):
        kinds.add("cable")
    hits = []
    for p in products:
        if ceiling is not None and p["price"] > ceiling:
            continue
        if kinds and get_product_compare_group(p)["key"] not in kinds:
            continue
        name = _words(p["name"])
        # "Đế dựng" and common prose such as "dễ dùng" fold to the same letters.
        if "de dung" in phrase and "de dung" not in name:
            continue
        specs = _words(" ".join(p["specs"] + p["highlights"]))
        facts = name + " " + specs
        if "khong day" in phrase and not re.search(r"khong day|wireless|bluetooth|2 4 ?g", facts):
            continue
        if "co day" in phrase and not re.search(r"\b(co day|wired)\b", facts):
            continue
        if "bluetooth" in phrase and "bluetooth" not in facts:
            continue
        if compact in name.replace(" ", ""):
            rank = 0
        else:
            primary = name + " " + _words(p["brand"] + " " + p["sku"])
            if all(word in primary for word in words):
                rank = 1
            else:
                details = primary + " " + specs + " " + _words(" ".join(p["tags"]))
                if all(word in details for word in words) or compact in details.replace(" ", ""):
                    rank = 2
                else:
                    full = details + " " + _words(p["description"] + " " + p["category"])
                    if not all(word in full for word in words):
                        continue
                    rank = 3
        # A standalone model should precede a bundle that happens to include it.
        hits.append((rank + (4 if p["category"] == "combo-setup" and "combo" not in phrase else 0), p))
    if ranked:
        hits.sort(key=lambda hit: hit[0])
    return [p for _, p in hits]
