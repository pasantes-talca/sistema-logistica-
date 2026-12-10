from django.conf import settings


class SeguridadCookiesLogisticaMiddleware:
    """Marcar Secure en HTTPS sin romper el acceso HTTP aislado de la LAN.

    Debe envolver SessionMiddleware y CsrfViewMiddleware para modificar las cookies
    una vez emitidas. No modifica usuarios, autenticación ni permisos.
    """
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        if request.is_secure():
            for nombre in (settings.SESSION_COOKIE_NAME, settings.CSRF_COOKIE_NAME):
                if nombre in response.cookies:
                    response.cookies[nombre]["secure"] = True
        if request.path.startswith("/api/"):
            # Nunca cachear sesiones, datos operativos ni exportaciones en el CDN.
            response["Cache-Control"] = "private, no-store"
        return response
