"""Find embeddable YouTube reviews for an administrator."""
import os
import re
import unicodedata
from html import unescape
from urllib.parse import parse_qs, urlsplit

import requests
from fastapi import HTTPException

VIDEO_ID = re.compile(r"[\w-]{11}", re.ASCII)


def video_id(value):
    value = (value or "").strip()
    if not value or VIDEO_ID.fullmatch(value):
        return value
    try:
        url = urlsplit(value if "://" in value else "https://" + value)
        path = url.path.strip("/")
        candidate = ""
        if url.scheme in ("https", "http"):
            if url.hostname == "youtu.be":
                candidate = path
            elif url.hostname in ("www.youtube.com", "youtube.com", "m.youtube.com", "www.youtube-nocookie.com"):
                if path == "watch":
                    candidate = parse_qs(url.query).get("v", [""])[0]
                elif path.startswith(("embed/", "shorts/", "live/")):
                    candidate = path.split("/", 1)[1]
        if VIDEO_ID.fullmatch(candidate):
            return candidate
    except ValueError:
        pass
    raise HTTPException(400, "Link hoặc ID video YouTube không hợp lệ.")


def words(text):
    plain = unicodedata.normalize("NFD", text.lower().replace("đ", "d"))
    return re.findall("[a-z0-9]+", "".join(c for c in plain if not unicodedata.combining(c)))


def rank_reviews(name, items):
    generic = set("ban phim co khong day chuot gaming lot tai nghe nhom cnc chup nhet loa de kiem am sac nhanh cap cho dien thoai micro thu usb xlr".split())
    terms = set(words(name)) - generic
    models = {w for w in terms if any(c.isdigit() for c in w)}
    variants = {"pro", "max", "plus", "ultra", "mini", "lite", "tkl", "se"}
    ranked = []
    for item in items:
        snippet = item["snippet"]
        title = unescape(snippet["title"])
        channel = unescape(snippet["channelTitle"])
        tokens = set(words(title))
        if not VIDEO_ID.fullmatch(item["id"]) or snippet.get("liveBroadcastContent") != "none" or item.get("liveStreamingDetails"):
            continue
        if not item["status"].get("embeddable") or item["status"].get("privacyStatus") != "public":
            continue
        if tokens & {"shorts", "livestream", "sale", "giveaway"} or "quang cao" in " ".join(words(title)):
            continue
        versions = {w for w in tokens if re.fullmatch(r"v\d+", w)}
        if not models <= tokens or not versions <= terms or (terms & variants) != (tokens & variants):
            continue
        overlap = len(terms & tokens)
        if overlap < 2 or overlap < len(terms) * .65:
            continue
        language = snippet.get("defaultAudioLanguage", "")
        vietnamese = language.startswith("vi") or bool(re.search("[Ạ-ỹĐđĂăƠơƯư]", title))
        review = any(term in " ".join(words(title)) for term in ("review", "danh gia", "tren tay", "trai nghiem"))
        preferred = "".join(words(channel)) in {"vatvostudio", "duongde", "schannel", "thinkview"}
        views = int(item.get("statistics", {}).get("viewCount", 0))
        score = (overlap, vietnamese, review, preferred, views)
        ranked.append((score, {"id": item["id"], "title": title, "channel": channel, "views": views}))
    return [video for _, video in sorted(ranked, key=lambda pair: pair[0], reverse=True)]


def youtube(resource, **params):
    key = os.getenv("YOUTUBE_API_KEY", "").strip()
    if not key:
        raise HTTPException(503, "Chưa cấu hình YOUTUBE_API_KEY trong backend/.env. Bạn vẫn có thể dán link thủ công.")
    try:
        response = requests.get("https://www.googleapis.com/youtube/v3/" + resource,
                                params=params, headers={"X-Goog-Api-Key": key}, timeout=(4, 12))
        if response.status_code == 429 or "quotaExceeded" in response.text:
            raise HTTPException(429, "Đã hết hạn mức YouTube. Vui lòng thử lại sau.")
        if response.status_code in (400, 401, 403):
            raise HTTPException(502, "YouTube từ chối yêu cầu. Kiểm tra API key và quyền YouTube Data API v3.")
        response.raise_for_status()
        return response.json()["items"]
    except (requests.RequestException, KeyError, ValueError, TypeError):
        raise HTTPException(502, "Không thể tải video từ YouTube. Vui lòng thử lại sau.") from None


def search_reviews(name):
    name = name.strip()
    if not name:
        raise HTTPException(400, "Vui lòng nhập tên sản phẩm.")
    results = youtube("search", part="snippet", type="video", q=name + " review tiếng Việt",
                      regionCode="VN", relevanceLanguage="vi", videoEmbeddable="true",
                      videoDuration="medium", videoSyndicated="true", maxResults=15)
    ids = [row["id"]["videoId"] for row in results]
    if not ids:
        return []
    details = youtube("videos", part="snippet,status,statistics,liveStreamingDetails", id=",".join(ids))
    return rank_reviews(name, details)
