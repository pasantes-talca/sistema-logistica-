
from django.contrib import admin
from django.urls import include, path
from core.frontend import frontend, api_not_found

urlpatterns = [
    path("api/administracion/", include("core.administracion_urls")),

    path(
        "admin/",
        admin.site.urls,
    ),

    path(
        "api/repartos/",
        include("repartos.urls"),
    ),

    path(
        "api/maestros/",
        include("maestros.urls"),
    ),

    path(
        "api/rechazos/",
        include("rechazos.urls"),
    ),

    path(
        "api/cambios/",
        include("cambios.urls"),
    ),

    path(
        "api/auth/",
        include("core.urls"),
    ),

    path(
        "api/asistente/",
        include("asistente.urls"),
    ),

    path(
        "api/asistente/",
        include("asistente.urls"),
    ),

    path(
        "api/planillas-recargas/",
        include("planillas_recargas.urls"),
    ),

    path(
        "api/viaticos/",
        include("viaticos.urls"),
    ),

    path(
        "api/kilometrajes/",
        include("kilometrajes.urls"),
    ),

    path(
        "api/control-diario/",
        include("control_diario.urls"),
    ),

    path(
        "api/expedicion/",
        include("expedicion.urls"),
    ),

    path(
        "api/repartos-erp/",
        include("repartos_erp.urls"),
    ),

    # API desconocida jamás debe caer en el HTML de React (incluye POST/DELETE).
    path("api", api_not_found),
    path("api/", api_not_found),
    path("api/<path:path>", api_not_found),
    path("", frontend),
    path("<path:path>", frontend),
]
