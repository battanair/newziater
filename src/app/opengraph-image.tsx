import { ImageResponse } from "next/og";

// Imagen que aparece al compartir ziater.com (y fichas sin cartel ni foto)
// en WhatsApp, redes sociales o buscadores. Se genera una vez al publicar.
export const alt = "Ziater — La base de datos de las artes escénicas";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const TITULO = "Lo que ocurre en un escenario no se queda en él.";
const PIE = "La base de datos de las artes escénicas · ziater.com";

/** Descarga solo los caracteres necesarios de una fuente de Google (en TTF, que es lo que admite ImageResponse). */
async function fuente(familia: string, peso: number, texto: string): Promise<ArrayBuffer | null> {
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${familia}:wght@${peso}&text=${encodeURIComponent(texto)}`)).text();
    const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    return url ? await (await fetch(url)).arrayBuffer() : null;
  } catch {
    return null;
  }
}

export default async function Imagen() {
  // Diseño «Cartel»: marfil y negro, titular estrecho en mayúsculas
  const [cond, marca, texto] = await Promise.all([
    fuente("Barlow+Condensed", 800, TITULO.toUpperCase()),
    fuente("Archivo", 900, "ziater"),
    fuente("Archivo", 600, PIE),
  ]);
  const fonts = [
    ...(cond ? [{ name: "Barlow Condensed", data: cond, weight: 800 as const, style: "normal" as const }] : []),
    ...(marca ? [{ name: "Archivo", data: marca, weight: 900 as const, style: "normal" as const }] : []),
    ...(texto ? [{ name: "Archivo", data: texto, weight: 600 as const, style: "normal" as const }] : []),
  ];
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#f4efe2", color: "#000", padding: "56px 72px", fontFamily: "Archivo" }}>
        <div style={{ display: "flex", paddingBottom: 18, borderBottom: "6px solid #000", fontSize: 58, fontWeight: 900, letterSpacing: -2.5 }}>ziater</div>
        <div style={{ display: "flex", fontFamily: "Barlow Condensed", fontWeight: 800, fontSize: 112, lineHeight: 0.9, maxWidth: 1050, textTransform: "uppercase" }}>{TITULO}</div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: 18, borderTop: "6px solid #000", fontSize: 30, fontWeight: 600 }}>
          <span>{PIE}</span>
        </div>
      </div>
    ),
    { ...size, fonts: fonts.length ? fonts : undefined },
  );
}
