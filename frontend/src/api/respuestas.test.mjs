import assert from "node:assert/strict";
import test from "node:test";
import { leerRespuestaJSON } from "./respuestas.ts";

test("lee la respuesta JSON del backend", async () => {
  const response = Response.json({ username: "prueba" });
  assert.deepEqual(await leerRespuestaJSON(response), { username: "prueba" });
});

test("conserva el mensaje JSON de credenciales incorrectas", async () => {
  const response = Response.json({ error: "Usuario o contraseña incorrectos." }, { status: 401 });
  assert.equal((await leerRespuestaJSON(response)).error, "Usuario o contraseña incorrectos.");
});

test("explica el problema de enrutamiento sin exponer HTML", async () => {
  const response = new Response("<!doctype html><html>Página del frontend</html>", {
    headers: { "Content-Type": "text/html" },
  });
  await assert.rejects(leerRespuestaJSON(response), /backend del puerto 8002/);
});

test("no expone errores técnicos al recibir JSON inválido", async () => {
  const response = new Response("respuesta incompleta", {
    status: 502, headers: { "Content-Type": "application/json" },
  });
  await assert.rejects(leerRespuestaJSON(response), /No se pudo leer la respuesta de la API \(HTTP 502\)/);
});
