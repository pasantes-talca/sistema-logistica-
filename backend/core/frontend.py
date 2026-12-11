"""Servir únicamente el build público de React; nunca fuentes ni uploads."""
from pathlib import Path

from django.conf import settings
from django.http import FileResponse, Http404, HttpResponse, JsonResponse
from django.views.decorators.http import require_safe

ASSET_TYPES = {
    ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml",
    ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
    ".webp": "image/webp", ".ico": "image/vnd.microsoft.icon",
    ".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf",
}
RESERVED = {"api", "admin", "uploads", "media", "storage", "backend", "frontend", "static", "deploy"}


def api_not_found(request, path=""):
    return JsonResponse({"detail": "Endpoint inexistente."}, status=404)


@require_safe
def frontend(request, path=""):
    value = Path(path)
    if (value.is_absolute() or "\\" in path or ":" in path
            or any(part.startswith(".") for part in value.parts)
            or (value.parts and value.parts[0] in RESERVED)):
        raise Http404()
    root = Path(settings.FRONTEND_DIST).resolve()
    target = (root / value).resolve()
    if target != root and root not in target.parents:
        raise Http404()
    if target.suffix or (value.parts and value.parts[0] == "assets"):
        if target.suffix.lower() not in ASSET_TYPES or not target.is_file():
            raise Http404()
        response = FileResponse(target.open("rb"), content_type=ASSET_TYPES[target.suffix.lower()])
        response["Cache-Control"] = "public, max-age=31536000, immutable" if value.parts[0] == "assets" else "public, max-age=3600"
        return response
    index = root / "index.html"
    if not index.is_file():
        return HttpResponse("Falta compilar el frontend: ejecutar npm run build en frontend.", status=503, content_type="text/plain; charset=utf-8")
    response = FileResponse(index.open("rb"), content_type="text/html; charset=utf-8")
    response["Cache-Control"] = "no-store"
    return response
