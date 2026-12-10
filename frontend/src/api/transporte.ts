/** Contrato único: toda la API se publica en /api del mismo origen. */
export const API_URL = "/api";
export const CSRF_COOKIE = "talca_logistica_csrftoken";

export function cabecerasAPI(
  options: RequestInit = {},
  cookies = document.cookie,
): Headers {
  const headers = new Headers(options.headers);
  const method = (options.method || "GET").toUpperCase();
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    const cookie = cookies
      .split(";")
      .map((c) => c.trim())
      .find((c) => c.startsWith(`${CSRF_COOKIE}=`));
    // No reutilizar el token genérico de otro sistema alojado en la misma IP.
    headers.delete("X-CSRFToken");
    if (cookie)
      headers.set(
        "X-CSRFToken",
        decodeURIComponent(cookie.slice(CSRF_COOKIE.length + 1)),
      );
  }
  // No fijar Content-Type: fetch debe construir el boundary de FormData.
  return headers;
}

export async function fetchAPI(
  url: string,
  options: RequestInit = {},
): Promise<Response> {
  if (url !== API_URL && !url.startsWith(`${API_URL}/`)) {
    throw new Error(
      "La dirección de la API debe pertenecer a /api del mismo origen.",
    );
  }
  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      mode: "same-origin",
      redirect: "error",
      credentials: "same-origin",
      headers: cabecerasAPI(options),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError")
      throw error;
    throw new Error(
      "No se pudo conectar con la API de Logística. Verificá el backend y el proxy del servidor.",
      { cause: error },
    );
  }
  // Los PDFs, Excel, CSV y las respuestas vacías se devuelven sin consumirlos.
  const tipo = response.headers.get("content-type") || "";
  if (response.redirected || tipo.toLowerCase().includes("text/html")) {
    throw new Error(
      `La API devolvió una página HTML o una redirección (HTTP ${response.status}). Revisá el enrutamiento de /api al backend; no es un error de contraseña.`,
    );
  }
  return response;
}
