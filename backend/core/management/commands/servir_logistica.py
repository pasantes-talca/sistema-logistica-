"""Un proceso Waitress para React compilado y la API existente."""
from ipaddress import ip_address

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.core.wsgi import get_wsgi_application


class Command(BaseCommand):
    help = "Ejecuta React y Django en el puerto 8001 sin servidor frontend separado."

    def handle(self, *args, **options):
        if settings.SETTINGS_MODULE != "config.production":
            raise CommandError("Usar --settings=config.production.")
        if not (settings.FRONTEND_DIST / "index.html").is_file():
            raise CommandError("Falta frontend/dist/index.html. Ejecutar npm run build en frontend.")
        # Solo una IP exacta y autorizada; nunca * ni toda la LAN.
        proxy = settings.TALCA_TRUSTED_PROXY
        try:
            ip_address(proxy)
        except ValueError as exc:
            raise CommandError("TALCA_TRUSTED_PROXY debe ser una IP exacta del conector autorizado.") from exc
        try:
            from waitress import serve
        except ImportError as exc:
            raise CommandError("Instalar deploy/requirements-servidor.txt en backend/.venv.") from exc
        self.stdout.write("Logística: React + API en 10.242.4.13:8001 y 127.0.0.1:8001. Ctrl+C para detener.")
        serve(get_wsgi_application(), listen="10.242.4.13:8001 127.0.0.1:8001",
              threads=8, trusted_proxy=proxy, trusted_proxy_count=1,
              trusted_proxy_headers={"x-forwarded-proto"},
              clear_untrusted_proxy_headers=True, expose_tracebacks=False)
