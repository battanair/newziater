import { ImageResponse } from "next/og";
import { equipoDeObra, getObra, validId } from "@/lib/data";
import { idiomaDe, traductor } from "@/lib/i18n";
import { colorCartel, cld, nombreCompleto, partirFunciones, fechaCorta, periodo } from "@/lib/format";
import { ipDe, limitar } from "@/lib/limite";
import { suavizarHex } from "@/lib/color";

// Imagen vertical (1080×1920) para compartir una obra en stories de Instagram,
// WhatsApp o TikTok. Solo usa datos públicos de la ficha.
//   /api/story?obra=ID&tipo=recomiendo           → «Te recomiendo»
//   /api/story?obra=ID&tipo=elenco&persona=ID    → «Estoy en el elenco de» (+ personaje)
// Se deja espacio libre arriba y abajo para la interfaz de Instagram.

export const revalidate = 600;

const W = 1080, H = 1920;
const TINTA = "#000000", MARFIL = "#f4efe2", TEXTO2 = "#1d1d1d", BLANCO = "#ffffff";
const T_STORY = "c_fill,g_auto,w_792,h_1188/f_jpg,q_80";

/** Tono del cartel: Cloudinary lo reduce a 1 píxel en BMP (sin comprimir) y se lee su color. */
async function tonoCartel(cartel: string | undefined): Promise<string | null> {
  const u = cld(cartel, "c_scale,w_1,h_1/f_bmp");
  if (!u || !u.includes("res.cloudinary.com")) return null;
  try {
    const b = new Uint8Array(await (await fetch(u)).arrayBuffer());
    const off = b[10] | (b[11] << 8) | (b[12] << 16) | (b[13] << 24);
    if (b[0] !== 0x42 || b[1] !== 0x4d || off + 3 > b.length) return null;
    return suavizarHex([b[off + 2], b[off + 1], b[off]], 0.8);
  } catch {
    return null;
  }
}

async function fuente(familia: string, peso: number, texto: string): Promise<ArrayBuffer | null> {
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${familia}:wght@${peso}&text=${encodeURIComponent(texto)}`)).text();
    const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    return url ? await (await fetch(url)).arrayBuffer() : null;
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  if (!limitar(`story:${ipDe(req)}`, 30)) return new Response("Demasiadas peticiones", { status: 429 });
  const url = new URL(req.url);
  const id = url.searchParams.get("obra") ?? "";
  const tipo = url.searchParams.get("tipo") === "elenco" ? "elenco" : "recomiendo";
  const personaId = url.searchParams.get("persona") ?? "";
  const lang = idiomaDe(url.searchParams.get("lang"));
  const tr = traductor(lang);
  if (!validId(id)) return new Response("Obra no válida", { status: 400 });
  const obra = await getObra(id);
  if (!obra) return new Response("Obra no encontrada", { status: 404 });

  // «Estoy en el elenco» solo si esa persona figura de verdad en la ficha
  let persona = "", papel = "";
  if (tipo === "elenco" && validId(personaId)) {
    const c = (await equipoDeObra(id)).find((x) => x.persona.id === personaId);
    if (c) {
      persona = nombreCompleto(c.persona);
      const t = c.titulo?.trim();
      papel = t && t !== c.puesto ? (c.puesto === "Interpretación" || /actor|actriz|int[eé]rprete/i.test(c.puesto ?? "") ? tr("como {papel}", { papel: t }) : t) : tr(c.puesto ?? "");
      if (c.cover) papel = papel ? `${papel} (cover)` : "Cover";
    }
  }
  const esElenco = tipo === "elenco" && Boolean(persona);
  const cabecera = esElenco ? tr("Estoy en el elenco de") : tr("Te recomiendo");

  const prox = partirFunciones(obra.funciones ?? []).proximas[0];
  const cuando = prox ? `${fechaCorta(prox.fecha, lang)}${prox.hora ? ` · ${prox.hora} h` : ""}` : "";
  const donde = prox ? [prox.sala, prox.ciudad].filter(Boolean).join(", ") : "";
  const linea = prox ? (esElenco ? tr("Próxima función") : tr("Puedes verla")) : periodo(obra.anoinicio, obra.anofin, lang);
  // Solo carteles de Cloudinary (se piden en JPG; otros formatos como WebP no los admite el generador)
  const cartel = obra.cartel?.includes("res.cloudinary.com") ? cld(obra.cartel, T_STORY) : undefined;

  const textoCond = (cabecera + obra.titulo + linea).toUpperCase();
  const textoSans = linea + cuando + donde + papel + persona + " " + tr("Ficha completa en ziater.com") + "·–() " + periodo(obra.anoinicio, obra.anofin, lang);
  const [cond, marca, sans, sansB, tono] = await Promise.all([
    fuente("Barlow+Condensed", 800, textoCond), fuente("Archivo", 900, "ziater"), fuente("Archivo", 400, textoSans), fuente("Archivo", 700, textoSans), tonoCartel(obra.cartel),
  ]);
  const fonts = [
    ...(cond ? [{ name: "Cond", data: cond, weight: 800 as const, style: "normal" as const }] : []),
    ...(marca ? [{ name: "Marca", data: marca, weight: 900 as const, style: "normal" as const }] : []),
    ...(sans ? [{ name: "Sans", data: sans, weight: 400 as const, style: "normal" as const }] : []),
    ...(sansB ? [{ name: "Sans", data: sansB, weight: 700 as const, style: "normal" as const }] : []),
  ];
  const fondo = tono ?? (cartel ? MARFIL : colorCartel(obra.id));
  // El cartel se adapta para que todo quepa entre las zonas que tapa Instagram
  const PW = esElenco ? 470 : prox ? 540 : 600, PH = Math.round(PW * 1.5);
  const tituloGrande = obra.titulo.length > 28 ? 92 : obra.titulo.length > 16 ? 118 : 140;

  const img = new ImageResponse(
    (
      <div style={{ width: W, height: H, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: fondo, padding: "150px 90px 210px", fontFamily: "Sans", color: TINTA }}>
        <div style={{ display: "flex", width: "100%", justifyContent: "space-between", alignItems: "flex-end", paddingBottom: 18, borderBottom: `8px solid ${TINTA}` }}>
          <div style={{ display: "flex", fontFamily: "Marca", fontSize: 64, letterSpacing: -3, lineHeight: 1 }}>ziater</div>
          <div style={{ display: "flex", fontFamily: "Cond", fontSize: 50, lineHeight: 1 }}>{cabecera.toUpperCase()}</div>
        </div>
        <div style={{ display: "flex", marginTop: 56, width: PW + 16, height: PH + 16, border: `8px solid ${TINTA}`, background: colorCartel(obra.id), boxShadow: `18px 18px 0 ${TINTA}`, alignItems: "flex-end", justifyContent: "flex-start" }}>
          {cartel ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cartel} width={PW} height={PH} style={{ width: PW, height: PH, objectFit: "cover" }} alt="" />
          ) : (
            <div style={{ display: "flex", padding: 40, fontFamily: "Cond", fontSize: 84, lineHeight: 0.9 }}>{obra.titulo.toUpperCase()}</div>
          )}
        </div>
        <div style={{ display: "flex", marginTop: 56, fontFamily: "Cond", fontSize: tituloGrande, lineHeight: 0.9, textAlign: "center", justifyContent: "center", maxWidth: 900 }}>{obra.titulo.toUpperCase()}</div>
        {esElenco ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 22 }}>
            <div style={{ display: "flex", fontSize: 44, fontWeight: 700 }}>{persona}</div>
            {papel ? <div style={{ display: "flex", fontSize: 38, color: TEXTO2, marginTop: 4 }}>{papel}</div> : null}
          </div>
        ) : null}
        {linea ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 40, padding: "22px 44px", background: BLANCO, border: `6px solid ${TINTA}` }}>
            <div style={{ display: "flex", fontFamily: "Cond", fontSize: 40, lineHeight: 1 }}>{linea.toUpperCase()}</div>
            {cuando ? <div style={{ display: "flex", fontSize: 40, fontWeight: 700, marginTop: 10 }}>{cuando}</div> : null}
            {donde ? <div style={{ display: "flex", fontSize: 34, color: TEXTO2, marginTop: 4 }}>{donde}</div> : null}
          </div>
        ) : null}
        <div style={{ display: "flex", marginTop: 40, fontSize: 34, fontWeight: 700 }}>{tr("Ficha completa en ziater.com")}</div>
      </div>
    ),
    { width: W, height: H, fonts: fonts.length ? fonts : undefined },
  );
  img.headers.set("cache-control", "public, max-age=600, s-maxage=600");
  return img;
}
