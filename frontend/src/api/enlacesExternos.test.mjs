import assert from "node:assert/strict";
import test from "node:test";
import { urlStockPallets } from "./enlacesExternos.ts";

test("Stock de pallets conserva su servicio LAN sin hardcodear la IP", () => {
  assert.equal(
    urlStockPallets("10.242.4.13", "http:"),
    "http://10.242.4.13:8000/",
  );
});
test("el dominio público no publica ni redirige a puertos o IP internos", () => {
  assert.equal(urlStockPallets("logistica.talca.com.ar", "https:"), null);
  assert.equal(urlStockPallets("localhost", "http:"), null);
  assert.equal(
    urlStockPallets(
      "logistica.talca.com.ar",
      "https:",
      "http://10.242.4.13:8000/",
    ),
    null,
  );
  assert.equal(
    urlStockPallets(
      "logistica.talca.com.ar",
      "https:",
      "https://stock.example.com/",
    ),
    "https://stock.example.com/",
  );
});
