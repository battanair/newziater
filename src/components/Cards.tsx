"use client";

// Tarjetas: se usan en páginas de servidor y en componentes de cliente, así que son de cliente (los datos ya llegan como objetos simples).
import Link, { useIdioma, useT } from "@/components/Idioma";
import { numero } from "@/lib/i18n";
import Image from "next/image";
import type { Obra, Persona, Productora, Sala } from "@/lib/types";
import { useTono } from "@/lib/tono";
import { T_CARTEL, T_LOGO, T_RETRATO, cld, colorCartel, iniciales, nombreCompleto, obraActiva, periodo } from "@/lib/format";

export function Poster({ obra, sizes = "200px", priority = false, pestana }: { obra: Pick<Obra, "id" | "titulo" | "cartel">; sizes?: string; priority?: boolean; pestana?: string }) {
  const t = useT();
  const src = cld(obra.cartel, T_CARTEL);
  const tono = useTono(pestana ? obra.cartel : undefined);
  const estilo = { background: src ? undefined : colorCartel(obra.id), "--tono": src ? tono : colorCartel(obra.id) } as React.CSSProperties;
  return (
    <span className="poster" style={estilo}>
      {pestana ? <span className="pestana">{pestana}</span> : null}
      {src ? (
        <Image src={src} alt={t("Cartel de {titulo}", { titulo: obra.titulo })} fill sizes={sizes} priority={priority} />
      ) : (
        <span className="poster-title">{obra.titulo}</span>
      )}
    </span>
  );
}

export function ObraCard({ obra, etiqueta }: { obra: Obra; etiqueta?: string }) {
  const t = useT();
  const lang = useIdioma();
  const cat = obra.categoria?.filter(Boolean)[0];
  return (
    <Link href={`/obra/${obra.id}`} className="card" style={{ display: "block" }}>
      <Poster obra={obra} pestana={cat ? t(cat) : undefined} />
      <span className="card-title" style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
        <span>{obra.titulo}</span>
        {obra.votos ? <span style={{ whiteSpace: "nowrap", fontSize: 14 }}><span aria-hidden="true">★</span> {obra.nota !== undefined ? numero(lang, obra.nota) : null}<span className="sr-only">{" "}{t("de 10")}</span></span> : null}
      </span>
      <span className="card-sub">{periodo(obra.anoinicio, obra.anofin, lang)}</span>
      {etiqueta ? <span className="card-sub" style={{ color: "var(--foco)", fontWeight: 600 }}>{etiqueta}</span> : obraActiva(obra) ? <span className="card-sub" style={{ color: "var(--foco)" }}>{t("En activo")}</span> : null}
    </Link>
  );
}

export function Avatar({ persona, size }: { persona: Pick<Persona, "id" | "Nombre" | "Apellidos" | "foto">; size?: number }) {
  const t = useT();
  const nombre = nombreCompleto(persona);
  // Retrato vertical en el mismo marco 2:3 que los carteles
  const src = cld(persona.foto, T_RETRATO);
  const peq = size !== undefined && size < 60;
  return (
    <span className="avatar" style={{ background: colorCartel(persona.id), width: size, height: size ? size * 1.5 : undefined, flex: size ? "none" : undefined, padding: size ? 0 : undefined, borderRadius: peq ? 4 : undefined }}>
      {src ? (
        <Image src={src} alt={t("Foto de {nombre}", { nombre: nombre })} fill sizes={size ? `${size}px` : "(max-width: 640px) 50vw, 200px"} />
      ) : (
        <span className="avatar-ini" aria-hidden="true" style={size ? { fontSize: Math.max(13, size / 2.8) } : undefined}>{iniciales(nombre)}</span>
      )}
    </span>
  );
}

export function PersonaCard({ persona, sub }: { persona: Persona; sub?: string }) {
  const t = useT();
  return (
    <Link href={`/persona/${persona.id}`} className="card" style={{ display: "block" }}>
      <Avatar persona={persona} />
      <span className="card-title">{nombreCompleto(persona)}</span>
      {sub || persona.roles?.length ? <span className="card-sub">{sub ?? persona.roles!.slice(0, 2).map((r) => t(r)).join(" · ")}</span> : null}
    </Link>
  );
}

export function ProductoraCard({ p }: { p: Productora }) {
  const t = useT();
  return (
    <Link href={`/compania/${p.id}`} className="card" style={{ display: "block" }}>
      <span className="avatar cuadrado" style={{ background: colorCartel(p.id) }}>
        {cld(p.foto_prod, T_LOGO) ? (
          <Image src={cld(p.foto_prod, T_LOGO)!} alt={t("Logo de {nombre_prod}", { nombre_prod: p.nombre_prod })} fill sizes="180px" />
        ) : (
          <span className="avatar-ini" aria-hidden="true">{iniciales(p.nombre_prod)}</span>
        )}
      </span>
      <span className="card-title">{p.nombre_prod}</span>
    </Link>
  );
}

export function SalaCard({ sala }: { sala: Sala }) {
  const t = useT();
  return (
    <Link href={`/sala/${sala.id}`} className="card" style={{ display: "block" }}>
      <span className="poster" style={{ background: colorCartel(sala.id) }}>
        {cld(sala.foto, T_CARTEL) ? <Image src={cld(sala.foto, T_CARTEL)!} alt={t("Foto de {nombre}", { nombre: sala.nombre })} fill sizes="(max-width: 640px) 50vw, 200px" /> : <span className="poster-title">{sala.nombre}</span>}
      </span>
      <span className="card-title">{sala.nombre}</span>
      {sala.ciudad ? <span className="card-sub">{sala.ciudad}</span> : null}
    </Link>
  );
}

export function JsonLd({ data }: { data: unknown }) {
  // Se escapa "<" para que ningún texto de usuario pueda cerrar la etiqueta <script>
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
