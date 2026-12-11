import assert from "node:assert/strict";
import test, { afterEach } from "node:test";
import { API_URL, CSRF_COOKIE, cabecerasAPI, fetchAPI } from "./transporte.ts";

const originalFetch = globalThis.fetch;
globalThis.document = {
  cookie: `${CSRF_COOKIE}=talca-token; csrftoken=token-rrhh`,
};
afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("URL única relativa, sin IP ni dominio dependiente del entorno", () => {
  assert.equal(API_URL, "/api");
});
test("todas las escrituras reciben el CSRF de Logística, nunca el de RRHH", () => {
  for (const method of ["POST", "PUT", "PATCH", "DELETE", "post"]) {
    const headers = cabecerasAPI(
      { method, headers: { "X-CSRFToken": "viejo" } },
      document.cookie,
    );
    assert.equal(headers.get("X-CSRFToken"), "talca-token");
  }
  assert.equal(
    cabecerasAPI({ method: "GET" }, document.cookie).has("X-CSRFToken"),
    false,
  );
  assert.equal(
    cabecerasAPI({ method: "DELETE" }, "csrftoken=rrhh").has("X-CSRFToken"),
    false,
  );
});
test("preserva métodos, abort signal, JSON, archivos y sesión de mismo origen", async () => {
  for (const method of ["GET", "POST", "PUT", "PATCH", "DELETE"]) {
    const form = new FormData();
    form.set("archivo", new Blob(["test"]), "datos.xlsx");
    const signal = new AbortController().signal;
    globalThis.fetch = async (url, options) => {
      assert.equal(url, "/api/prueba/");
      assert.equal(options.method, method);
      assert.equal(options.signal, signal);
      assert.equal(options.credentials, "same-origin");
      assert.equal(options.body, form);
      assert.equal(options.headers.has("Content-Type"), false);
      return new Response(null, { status: 204 });
    };
    assert.equal(
      (await fetchAPI("/api/prueba/", { method, body: form, signal })).status,
      204,
    );
  }
});
test("no consume descargas PDF, Excel y CSV", async () => {
  for (const tipo of [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "text/csv",
  ]) {
    globalThis.fetch = async () =>
      new Response("archivo", { headers: { "Content-Type": tipo } });
    assert.equal(await (await fetchAPI("/api/exportar/")).text(), "archivo");
  }
});
test("rechaza direcciones absolutas, protocol-relative y fuera de /api", async () => {
  globalThis.fetch = () => {
    throw new Error("No debe ejecutarse");
  };
  for (const url of [
    "http://10.242.4.13:8002/api/",
    "https://otro.com/api/",
    "//otro.com/api/",
    "/assets/a",
  ]) {
    await assert.rejects(fetchAPI(url), /mismo origen/);
  }
});
test("explica HTML y fallos de red sin culpar a las credenciales", async () => {
  globalThis.fetch = async () =>
    new Response("<!doctype html>", {
      headers: { "Content-Type": "text/html" },
    });
  await assert.rejects(fetchAPI("/api/auth/login/"), /enrutamiento de \/api/);
  globalThis.fetch = async () => {
    throw new TypeError("Failed to fetch");
  };
  await assert.rejects(fetchAPI("/api/auth/login/"), /servidor esté funcionando/);
});
test("preserva cancelación y errores JSON 401/403 para la lógica existente", async () => {
  for (const status of [401, 403]) {
    globalThis.fetch = async () =>
      Response.json({ detail: "Acceso rechazado" }, { status });
    assert.equal((await fetchAPI("/api/auth/usuario/")).status, status);
  }
  globalThis.fetch = async () => {
    throw new DOMException("Cancelado", "AbortError");
  };
  await assert.rejects(fetchAPI("/api/prueba/"), { name: "AbortError" });
});
