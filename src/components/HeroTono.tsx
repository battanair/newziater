"use client";

import { useTono } from "@/lib/tono";

/** Cabecera de una ficha con el fondo teñido del tono de su cartel o foto. */
export function HeroTono({ imagen, children }: { imagen?: string; children: React.ReactNode }) {
  const tono = useTono(imagen, 0.84);
  return (
    <section className="hero-ficha" data-tono={tono ? "" : undefined} style={tono ? ({ "--tono-ficha": tono } as React.CSSProperties) : undefined}>
      {children}
    </section>
  );
}
