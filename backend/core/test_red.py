from django.test import TestCase, override_settings
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient


@override_settings(ALLOWED_HOSTS=["testserver", "10.242.4.13", "logistica.talca.com.ar"],
    SECURE_PROXY_SSL_HEADER=("HTTP_X_TALCA_FORWARDED_PROTO", "https"))
class ComunicacionTests(TestCase):
    def setUp(self):
        self.browser = APIClient(enforce_csrf_checks=True)
        get_user_model().objects.create_user("prueba.red", password="Password-prueba-123")

    def login(self, host, **extra):
        return self.browser.post("/api/auth/login/", {"username": "prueba.red", "password": "Password-prueba-123"},
                                 format="json", HTTP_HOST=host, **extra)

    def test_sesion_completa_lan_http_con_csrf(self):
        response = self.login("10.242.4.13:8001", HTTP_X_TALCA_FORWARDED_PROTO="http")
        self.assertEqual(response.status_code, 200)
        for nombre in ["talca_logistica_sessionid", "talca_logistica_csrftoken"]:
            self.assertFalse(response.cookies[nombre]["secure"])
            self.assertFalse(response.cookies[nombre]["domain"])
        self.assertEqual(self.browser.get("/api/auth/usuario/", HTTP_HOST="10.242.4.13:8001").status_code, 200)
        self.assertEqual(self.browser.post("/api/auth/logout/", {}, format="json").status_code, 403)
        token = self.browser.cookies["talca_logistica_csrftoken"].value
        self.assertEqual(self.browser.post("/api/auth/logout/", {}, format="json", HTTP_X_CSRFTOKEN=token).status_code, 200)

    def test_sesion_publica_https_cookies_secure_y_no_cache(self):
        response = self.login("logistica.talca.com.ar", HTTP_X_TALCA_FORWARDED_PROTO="https",
                              HTTP_ORIGIN="https://logistica.talca.com.ar")
        self.assertEqual(response.status_code, 200)
        for nombre in ["talca_logistica_sessionid", "talca_logistica_csrftoken"]:
            self.assertTrue(response.cookies[nombre]["secure"])
            self.assertEqual(response.cookies[nombre]["samesite"], "Lax")
        self.assertTrue(response.cookies["talca_logistica_sessionid"]["httponly"])
        self.assertFalse(response.cookies["talca_logistica_csrftoken"]["httponly"])
        self.assertEqual(response["Cache-Control"], "private, no-store")
        self.assertNotIn("sessionid", response.cookies)
        self.assertNotIn("csrftoken", response.cookies)
        token = response.cookies["talca_logistica_csrftoken"].value
        r = self.browser.post("/api/auth/logout/", {}, format="json", HTTP_HOST="logistica.talca.com.ar",
            HTTP_X_TALCA_FORWARDED_PROTO="https", HTTP_ORIGIN="https://logistica.talca.com.ar", HTTP_X_CSRFTOKEN=token)
        self.assertEqual(r.status_code, 200)

    def test_origen_ajeno_sigue_bloqueado_con_token_valido(self):
        self.login("logistica.talca.com.ar", HTTP_X_TALCA_FORWARDED_PROTO="https")
        token = self.browser.cookies["talca_logistica_csrftoken"].value
        r = self.browser.post("/api/auth/logout/", {}, format="json", HTTP_HOST="logistica.talca.com.ar",
            HTTP_X_TALCA_FORWARDED_PROTO="https", HTTP_ORIGIN="https://ajeno.example", HTTP_X_CSRFTOKEN=token)
        self.assertEqual(r.status_code, 403)
        self.assertNotIn("Access-Control-Allow-Origin", r)

    def test_cabecera_generica_no_habilita_https(self):
        response = self.login("10.242.4.13:8001", HTTP_X_FORWARDED_PROTO="https",
                              HTTP_X_TALCA_FORWARDED_PROTO="http")
        self.assertFalse(response.cookies["talca_logistica_sessionid"]["secure"])
