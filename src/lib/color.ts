// Utilidades de color sin React: sirven en el navegador y en el servidor.

/** Pasa un color RGB a un tono suave (HSL con saturación limitada y luminosidad fija). */
export function suavizar([r, g, b]: [number, number, number], luz: number): string {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  let h = 0;
  const l = (mx + mn) / 2, dd = mx - mn;
  const s = dd === 0 ? 0 : dd / (1 - Math.abs(2 * l - 1));
  if (dd) {
    if (mx === r) h = ((g - b) / dd) % 6;
    else if (mx === g) h = (b - r) / dd + 2;
    else h = (r - g) / dd + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const sat = Math.min(s, 0.42) * 100;
  return `hsl(${Math.round(h)} ${Math.round(sat)}% ${Math.round(luz * 100)}%)`;
}

/** Igual que suavizar, pero en hexadecimal (para generadores de imágenes que no entienden hsl). */
export function suavizarHex(rgb: [number, number, number], luz: number): string {
  const [h, s] = suavizar(rgb, luz).match(/[\d.]+/g)!.map(Number);
  const S = s / 100, L = luz;
  const k = (n: number) => (n + h / 30) % 12;
  const a = S * Math.min(L, 1 - L);
  const f = (n: number) => Math.round(255 * (L - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  return "#" + [f(0), f(8), f(4)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
