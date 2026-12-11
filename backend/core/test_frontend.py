import http.client
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from unittest.mock import patch

from django.core.management import call_command, CommandError
from django.core.wsgi import get_wsgi_application
from django.test import SimpleTestCase
from waitress import create_server
from waitress.proxy_headers import proxy_headers_middleware


class FrontendTests(SimpleTestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.dist = Path(temp.name)
        (self.dist / "index.html").write_text("<html>React de prueba</html>", encoding="utf8")
        (self.dist / "assets").mkdir()
        (self.dist / "assets/app-hash.js").write_text("/* prueba */", encoding="utf8")
        self.override = self.settings(FRONTEND_DIST=self.dist, ALLOWED_HOSTS=["testserver", "127.0.0.1"])
        self.override.enable()
        self.addCleanup(self.override.disable)

    def test_rutas_y_assets(self):
        for url in ("/", "/repartos/erp", "/expedicion/inicio", "/kilometrajes/123"):
            r = self.client.get(url)
            self.assertEqual(r.status_code, 200)
            self.assertEqual(r["Cache-Control"], "no-store")
            r.close()
        r = self.client.get("/assets/app-hash.js")
        self.assertEqual(r["Content-Type"], "text/javascript")
        self.assertIn("immutable", r["Cache-Control"])
        r.close()
        self.assertEqual(self.client.post("/repartos/erp").status_code, 405)

    def test_api_desconocida_y_archivos_privados(self):
        for method in ("get", "post", "put", "patch", "delete"):
            for url in ("/api", "/api/", "/api/no-existe/", "/api/auth/no-existe/"):
                r = getattr(self.client, method)(url)
                self.assertEqual(r.status_code, 404)
                self.assertIn("application/json", r["Content-Type"])
        for url in ("/.env", "/backend/config/settings.py", "/media/a.pdf", "/assets/no.js", "/assets/app.js.map", "/assets/sin-extension", "/C:/secret", "/.git/config"):
            self.assertEqual(self.client.get(url).status_code, 404, url)

    def test_build_faltante(self):
        (self.dist / "index.html").unlink()
        self.assertEqual(self.client.get("/").status_code, 503)

    def test_arranque_y_proxy_exacto(self):
        with self.assertRaises(CommandError):
            call_command("servir_logistica")
        with self.settings(SETTINGS_MODULE="config.production", TALCA_TRUSTED_PROXY="127.0.0.1"), patch("waitress.serve") as serve:
            call_command("servir_logistica")
            self.assertEqual(serve.call_args.kwargs["listen"], "10.242.4.13:8001 127.0.0.1:8001")
            self.assertEqual(serve.call_args.kwargs["trusted_proxy_headers"], {"x-forwarded-proto"})
        with self.settings(SETTINGS_MODULE="config.production", TALCA_TRUSTED_PROXY="*"):
            with self.assertRaises(CommandError):
                call_command("servir_logistica")

    def test_headers_no_confiables_no_cambian_esquema(self):
        for peer, expected in (("10.242.4.99", "http"), ("127.0.0.1", "https")):
            captured = {}
            app = proxy_headers_middleware(lambda env, start: captured.update(env) or [],
                trusted_proxy="127.0.0.1", trusted_proxy_headers={"x-forwarded-proto"},
                clear_untrusted=True)
            app({"REMOTE_ADDR": peer, "wsgi.url_scheme": "http", "SERVER_PORT": "8001",
                 "HTTP_HOST": "logistica.talca.com.ar", "HTTP_X_FORWARDED_PROTO": "https"}, lambda *a: None)
            self.assertEqual(captured["wsgi.url_scheme"], expected)

    def test_waitress_http_real_con_django(self):
        server = create_server(get_wsgi_application(), listen="127.0.0.1:0", threads=1,
            asyncore_loop_timeout=.05, trusted_proxy="127.0.0.1",
            trusted_proxy_headers={"x-forwarded-proto"}, clear_untrusted_proxy_headers=True)
        thread = Thread(target=server.run, daemon=True)
        thread.start()
        connection = http.client.HTTPConnection("127.0.0.1", server.effective_port, timeout=5)
        try:
            for path, status, content in (("/repartos/erp", 200, "text/html"),
                ("/assets/app-hash.js", 200, "text/javascript"), ("/api/no-existe/", 404, "application/json")):
                connection.request("GET", path)
                r = connection.getresponse()
                self.assertEqual(r.status, status)
                self.assertIn(content, r.getheader("Content-Type"))
                r.read()
        finally:
            connection.close()
            server.close()
            thread.join(timeout=2)
