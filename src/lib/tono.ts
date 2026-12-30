// Tono de cada cartel: se lee una versión diminuta de la imagen (Cloudinary permite leerla
// desde otro dominio), se promedia su color y se suaviza hacia el marfil para que el texto
// negro se siga leyendo encima. Así el color de la web lo ponen las propias obras.
import { useEffect, useState } from "react";
import { cld } from "./format";

const T_MUESTRA = "c_fill,g_auto,w_8,h_12,f_png";
const cache = new Map<string, Promise<[number, number, number] | null>>();

function muestra(url: string): Promise<[number, number, number] | null> {
  let p = cache.get(url);
  if (p) return p;
  p = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = 8; c.height = 12;
        const ctx = c.getContext("2d", { willReadFrequently: true });
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, 8, 12);
        const d = ctx.getImageData(0, 0, 8, 12).data;
        // Se da más peso a los píxeles con color que a los grises, para coger el tono del cartel
        let r = 0, g = 0, b = 0, w = 0;
        for (let i = 0; i < d.length; i += 4) {
          const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
          const peso = 0.15 + (mx - mn) / 255;
          r += d[i] * peso; g += d[i + 1] * peso; b += d[i + 2] * peso; w += peso;
        }
        resolve([r / w, g / w, b / w]);
      } catch {
        resolve(null); // sin permiso para leer la imagen: se queda el color por defecto
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
  cache.set(url, p);
  return p;
}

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

/** Devuelve el tono del cartel (o undefined mientras carga o si no hay imagen). */
export function useTono(cartel: string | undefined, luz = 0.74): string | undefined {
  const url = cld(cartel, T_MUESTRA);
  const [tono, setTono] = useState<string>();
  useEffect(() => {
    if (!url || !url.includes("res.cloudinary.com")) { setTono(undefined); return; }
    let vivo = true;
    muestra(url).then((rgb) => { if (vivo) setTono(rgb ? suavizar(rgb, luz) : undefined); });
    return () => { vivo = false; };
  }, [url, luz]);
  return tono;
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
