"""Deterministic catalog constraints shared by live and offline shopping advice."""
import re
import unicodedata


def plain(text):
    return "".join(c for c in unicodedata.normalize("NFD", text.casefold().replace("đ","d"))
                   if not unicodedata.combining(c))


def clarify(text):
    q = plain(text).strip(" .!?")
    if re.fullmatch(r"(?:minh |toi |em )?(?:can |muon )?(?:tu van|goi y|mua gi|mua phu kien|tim phu kien)(?: giup (?:minh|toi|em))?",q):
        return "Bạn cần loại phụ kiện nào, dùng để làm gì và ngân sách bao nhiêu?"
    if re.fullmatch(r"(?:minh |toi |em )?(?:can |muon )?(?:mua |tim |tu van )?(?:giup (?:minh |toi |em )?)?(?:cap sac|day sac)(?: phu hop| nao)?",q):
        return "Bạn dùng cáp sạc cho thiết bị nào và cần hai đầu kết nối loại nào (ví dụ USB-C sang USB-C hay USB-C sang Lightning)?"
    if re.fullmatch(r"(?:minh |toi |em )?(?:can |muon )?(?:mua |tim |tu van )?(chuot|ban phim|tai nghe|sac|combo|phu kien)(?: nao)?",q):
        return "Bạn dùng với thiết bị nào, cần tính năng gì và muốn chi tối đa bao nhiêu?"
    return None


KIND_PATTERNS = {
    "mousepad": r"lot chuot|mousepad",
    "mouse": r"chuot|mouse",
    "keyboard": r"ban phim|phim co|keyboard",
    "headset": r"tai nghe|headset",
    "microphone": r"micro(?:phone)?|mic",
    "speaker": r"loa",
    "cable": r"cap sac|day sac",
    "charger": r"cu sac|bo sac",
    "powerbank": r"(?:sac|pin) du phong",
    "webcam": r"webcam",
    "cooler": r"so lanh|quat tan nhiet",
    "gamepad": r"tay cam",
    "hub": r"hub",
    "lighting": r"den treo",
}


def extract_kinds(text):
    q = plain(text)
    kinds = {key for key, pat in KIND_PATTERNS.items() if re.search(r"\b(?:" + pat + r")\b", q)}
    if "mousepad" in kinds:
        kinds.discard("mouse")
    if re.search(r"\b(combo|setup|phoi bo|tron bo)\b", q):
        kinds.clear()
    return kinds


def merge_history_question(current, history):
    """Combine recent user turns with the latest message when the user refines constraints."""
    if not history:
        return current
    current_kinds = extract_kinds(current)
    user_turns = []
    for item in history[-6:]:
        if not isinstance(item, dict):
            continue
        role = str(item.get("role") or "").strip().lower()
        content = str(item.get("content") or item.get("message") or "").strip()
        if role == "user" and content:
            user_turns.append(content)
    if not user_turns:
        return current
    # If the latest turn explicitly switches to a different product kind, do not pull in older kinds.
    if current_kinds:
        prior_turns = [t for t in user_turns[-2:] if not extract_kinds(t) or extract_kinds(t) == current_kinds]
    else:
        prior_turns = user_turns[-2:]
    if not prior_turns:
        return current
    return " ".join(prior_turns + [current])


_PRICE = re.compile(
    r"(?<![\w.])(?:"
    r"(?P<number>\d{1,9}(?:[.,]\d{1,6})?)\s*(?P<unit>trieu|tr|nghin|ngan|k)"
    r"|(?P<dong>\d{1,3}(?:[.,]\d{3}){1,3}|\d{5,9})(?:d|vnd)?(?!\s*(?:dpi|mah|hz|khz|mhz|ghz)\b)"
    r")(?!\w)"
)


def budget_limits(text):
    """Return the last stated VND amount and its inclusive ceiling."""
    q = plain(text)
    last = None
    for match in _PRICE.finditer(q):
        last = match
    if last is None:
        return None, None
    return _price_limits(q, last)


def split_price_ceiling(text):
    """Remove a price only when the shopper explicitly asks for a ceiling."""
    q = " ".join(plain(text).split())
    cue = re.search(r"\b(?:duoi|it hon|nho hon|toi da|khong qua|den) (?=\d)", q)
    match = _PRICE.match(q, cue.end()) if cue else None
    if not match:
        return q, None
    _, ceiling = _price_limits(q, match)
    return q[:cue.start()] + " " + q[match.end():], ceiling


def _price_limits(q, match):
    if match["dong"]:
        amount = int(re.sub(r"\D", "", match["dong"]))
    else:
        scale = 1_000_000 if match["unit"] in ("tr", "trieu") else 1_000
        whole, _, fraction = match["number"].replace(",", ".").partition(".")
        amount = int(whole + fraction) * scale // 10**len(fraction)
    prefix = q[:match.start()].rstrip()
    strict = bool(re.search(r"(?<!khong )\b(?:duoi|it hon|nho hon)$", prefix))
    return amount, amount - int(strict)


def candidates(products, question, maximum, group):
    q = plain(question)
    kinds = extract_kinds(question)

    def matches(p):
        if p["stock"] < 1 or (maximum is not None and p["price"] > maximum):
            return False
        if kinds and group(p)["key"] not in kinds:
            return False
        facts = plain(p["name"] + " " + " ".join(p.get("specs",[])))
        if "bluetooth" in q and "bluetooth" not in facts:
            return False
        if "khong day" in q and not re.search(r"khong day|wireless|bluetooth|2[.,]4g",facts):
            return False
        if "co day" in q and not re.search(r"co day|wired",facts):
            return False
        if re.search(r"bam em|giam on|silent|yen tinh",q) and not re.search(r"bam em|giam on|silent|yen tinh|it on",facts):
            return False
        return True
    return [p for p in products if matches(p)]
