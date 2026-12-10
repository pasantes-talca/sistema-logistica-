/** Stock de pallets es otro sistema: nunca enviarlo por la API de Logística. */
export function urlStockPallets(
  hostname: string,
  protocolo: string,
  publicada = "",
): string | null {
  const octetos = hostname.split(".").map(Number);
  const privada =
    octetos.length === 4 &&
    octetos.every((n) => Number.isInteger(n) && n >= 0 && n <= 255) &&
    (octetos[0] === 10 ||
      (octetos[0] === 192 && octetos[1] === 168) ||
      (octetos[0] === 172 && octetos[1] >= 16 && octetos[1] <= 31));
  if (protocolo === "http:" && privada) return `http://${hostname}:8000/`;
  if (publicada) {
    try {
      const url = new URL(publicada);
      if (
        url.protocol === "https:" &&
        !url.username &&
        !url.password &&
        !url.port &&
        !/^\d+\.\d+\.\d+\.\d+$/.test(url.hostname) &&
        url.hostname !== "localhost"
      )
        return url.href;
    } catch {
      /* Sin URL aprobada, conservar el acceso exclusivamente interno. */
    }
  }
  return null;
}

export function stockPalletsHref(): string | undefined {
  return (
    urlStockPallets(
      window.location.hostname,
      window.location.protocol,
      import.meta.env.VITE_STOCK_PALLETS_URL || "",
    ) || undefined
  );
}

export function comprobarAccesoStock(evento: { preventDefault(): void }): void {
  if (!stockPalletsHref()) {
    evento.preventDefault();
    window.alert(
      "Stock de pallets es una aplicación independiente disponible en la red interna. Consultá a Sistemas por su acceso público autorizado.",
    );
  }
}
