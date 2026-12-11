"""Producción unificada: LAN HTTP y dominio HTTPS mediante el túnel existente."""
from .settings import *  # noqa: F403

DEBUG = False
SECURE_PROXY_SSL_HEADER = None
SECURE_SSL_REDIRECT = False  # Conservar acceso LAN HTTP solicitado.
SECURE_CONTENT_TYPE_NOSNIFF = True

