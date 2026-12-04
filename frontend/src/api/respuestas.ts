/** No mostrar al usuario HTML de errores del servidor ni errores de JSON.parse. */
export async function leerRespuestaJSON<T>(response: Response): Promise<T> {
  const tipo = response.headers.get("content-type")?.toLowerCase() || "";
  if (!tipo.includes("application/json") && !tipo.includes("+json")) {
    throw new Error(
      `La API devolvió una respuesta no válida (HTTP ${response.status}). Verificá que el frontend esté conectado al backend del puerto 8002 y no al servidor de la página.`,
    );
  }
  try {
    return (await response.json()) as T;
  } catch {
    throw new Error(
      `No se pudo leer la respuesta de la API (HTTP ${response.status}). Volvé a intentar o consultá al administrador.`,
    );
  }
}
