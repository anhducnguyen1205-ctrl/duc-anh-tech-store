// The built-in storefront shares its origin with FastAPI. Live Server uses port 8000.
if (location.protocol === "file:") {
  window.API_BASE = "http://127.0.0.1:8000";
} else if (location.pathname.startsWith("/store/") || location.protocol === "https:") {
  window.API_BASE = location.origin;
} else {
  window.API_BASE = `http://${location.hostname}:8000`;
}
