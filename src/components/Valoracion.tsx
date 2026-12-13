"use client";

import { LOCALE } from "@/lib/i18n";

import { useEffect, useState } from "react";
import { useRouter, useT, useIdioma } from "@/components/Idioma";
import { doc, getDoc, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase-client";
import { anadirALista } from "@/lib/client-data";
import { media, puntuacion } from "@/lib/claves";
import { authFetch, useAuth } from "./AuthProvider";
import { useToast } from "./Toast";

// Nota de 1 a 10. Se guarda en valoraciones/{obra}_{uid} y, en la misma
// transacción, se actualizan los contadores de la obra (votos, suma, media y
// puntuación). Las reglas de Firestore comprueban que los números cuadran,
// así que nadie puede inflar la nota de una obra.
const EVENTO_NOTA = "ziater-nota";

/** Nota media de la obra, en pequeño, arriba a la derecha de la ficha. Se actualiza al votar. */
export function NotaMedia({ obraId, votos: v0 = 0, nota: n0 = 0 }: { obraId: string; votos?: number; nota?: number }) {
  const t = useT();
  const lang = useIdioma();
  const [stats, setStats] = useState({ votos: v0, nota: n0 });
  useEffect(() => {
    const oir = (e: Event) => {
      const d = (e as CustomEvent<{ obraId: string; votos: number; nota: number }>).detail;
      if (d?.obraId === obraId) setStats({ votos: d.votos, nota: d.nota });
    };
    window.addEventListener(EVENTO_NOTA, oir);
    return () => window.removeEventListener(EVENTO_NOTA, oir);
  }, [obraId]);
  return (
    <div className="nota-media" aria-label={t("Valoración Ziater")}>
      {stats.votos ? (
        <>
          <span className="nota-media-cifra"><span aria-hidden="true">★ </span>{stats.nota.toLocaleString(LOCALE[lang], { maximumFractionDigits: 1 })}<span className="nota-media-de">/10</span></span>
          <span className="nota-media-votos">{stats.votos} {stats.votos === 1 ? t("voto") : t("votos")}</span>
        </>
      ) : (
        <span className="nota-media-votos">{t("Sin votos aún")}</span>
      )}
    </div>
  );
}

export function Valoracion({ obraId, votos: v0 = 0, nota: n0 = 0 }: { obraId: string; votos?: number; nota?: number }) {
  const t = useT();
  const lang = useIdioma();
  const { user } = useAuth();
  const router = useRouter();
  const [mia, setMia] = useState(0);
  const [hover, setHover] = useState(0);
  const [stats, setStats] = useState({ votos: v0, nota: n0 });
  const [estado, setEstado] = useState<"idle" | "saving" | "error">("idle");
  const avisar = useToast();

  useEffect(() => {
    if (!user) return;
    getDoc(doc(db, "valoraciones", `${obraId}_${user.uid}`)).then((s) => setMia(s.exists() ? Number(s.data().nota) : 0)).catch(() => {});
  }, [user, obraId]);

  async function votar(nota: number) {
    if (!user) return router.push(`/login?next=/obra/${obraId}`);
    setEstado("saving");
    try {
      const res = await runTransaction(db, async (tx) => {
        const obraRef = doc(db, "obra", obraId);
        const valRef = doc(db, "valoraciones", `${obraId}_${user.uid}`);
        const [o, v] = await Promise.all([tx.get(obraRef), tx.get(valRef)]);
        const d = o.data() ?? {};
        const antes = v.exists() ? Number(v.data().nota) : 0;
        const votos = Number(d.votos ?? 0) + (v.exists() ? 0 : 1);
        const suma = Number(d.suma_notas ?? 0) - antes + nota;
        if (v.exists()) tx.update(valRef, { nota, fecha: serverTimestamp() });
        else tx.set(valRef, { obra: obraId, uid: user.uid, nota, fecha: serverTimestamp() });
        tx.update(obraRef, { votos, suma_notas: suma, nota: media(suma, votos), puntuacion: puntuacion(suma, votos) });
        return { votos, nota: media(suma, votos) };
      });
      setMia(nota);
      setStats(res);
      window.dispatchEvent(new CustomEvent(EVENTO_NOTA, { detail: { obraId, ...res } }));
      avisar(t("Nota guardada: {nota}. También la hemos añadido a «La he visto».", { nota: nota }));
      anadirALista(user.uid, "vistas", obraId).catch(() => {}); // puntuarla implica haberla visto
      setEstado("idle");
      authFetch("/api/revalidar", { obras: [obraId] }).catch(() => {});
    } catch {
      setEstado("error");
    }
  }

  const activa = hover || mia;
  return (
    <dl className="stats">
      <div className="votar">
        <dt>{mia ? t("Tu nota: {mia}", { mia: mia }) : t("¿La has visto? Puntúala")}</dt>
        <dd role="group" aria-label={t("Tu nota de 1 a 10")} className="notas" onMouseLeave={() => setHover(0)}>
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              aria-label={t("Puntuar con {n}", { n: n })}
              aria-pressed={mia === n}
              disabled={estado === "saving"}
              onMouseEnter={() => setHover(n)}
              onClick={() => votar(n)}
              className={n <= activa ? "on" : undefined}
            >
              {n}
            </button>
          ))}
        </dd>
        {estado === "error" ? <p className="error" role="alert" style={{ margin: "6px 0 0" }}>{t("No se pudo guardar tu nota. Inténtalo de nuevo.")}</p> : null}
      </div>
    </dl>
  );
}
