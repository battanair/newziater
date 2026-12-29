"use client";

// Importador de obras para administración: carga un lote preparado (src/data/lotes)
// con sus carteles, equipo y funciones. Reutiliza los mismos pasos que el editor de obras,
// así que las reglas de Firestore validan cada escritura igual que si se hiciera a mano.
import Link, { useT } from "@/components/Idioma";
import { useEffect, useState } from "react";
import { addDoc, collection, getDocs, serverTimestamp } from "firebase/firestore";
import type { User } from "firebase/auth";
import { db } from "@/lib/firebase-client";
import { RequireAuth } from "@/components/RequireAuth";
import { authFetch } from "@/components/AuthProvider";
import { EMAIL_ADMIN } from "@/components/EsAdmin";
import { anadirCredito, crearPersonaSinCuenta } from "@/lib/client-data";
import { clavesDe, normalizar } from "@/lib/claves";
import escaleraJacob from "@/data/lotes/escalera-jacob.json";
import azarte from "@/data/lotes/azarte.json";
import nave73 from "@/data/lotes/nave73.json";

type Miembro = { nombre: string; dep: string; titulo?: string };
type FuncionLote = { fecha: string; hora: string; sala: string; ciudad: string; entradas: string };
type ObraLote = {
  titulo: string; sinopsis: string; categoria: string[]; anoinicio: string; duracion: number; edad: string; idioma: string;
  compania: string; cartel_origen: string; fuente: string; equipo: Miembro[]; funciones: FuncionLote[];
};
type Lote = { nombre: string; sala: { nombre: string; ciudad: string; direccion: string; web: string; aforo: number; descripcion: string }; obras: ObraLote[] };

const LOTES: Lote[] = [azarte as Lote, nave73 as Lote, escaleraJacob as Lote];
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function ImportarPage() {
  return <RequireAuth>{(user) => <Importar user={user} />}</RequireAuth>;
}

function Importar({ user }: { user: User }) {
  const t = useT();
  const [esAdmin, setEsAdmin] = useState<boolean | null>(null);
  const [lote, setLote] = useState<Lote>(LOTES[0]);
  const [existentes, setExistentes] = useState<Set<string>>(new Set());
  const [quitar, setQuitar] = useState<Set<number>>(new Set());
  const [log, setLog] = useState<string[]>([]);
  const [estado, setEstado] = useState<"idle" | "importando" | "hecho">("idle");
  const [creadas, setCreadas] = useState<{ id: string; titulo: string }[]>([]);

  useEffect(() => {
    (async () => {
      const tok = await user.getIdTokenResult(true);
      const ok = tok.claims.admin === true && user.email === EMAIL_ADMIN && user.emailVerified;
      setEsAdmin(ok);
      if (!ok) return;
      const s = await getDocs(collection(db, "obra"));
      setExistentes(new Set(s.docs.map((d) => normalizar(String(d.data().titulo ?? "")))));
    })();
  }, [user]);

  if (esAdmin === null) return <div className="wrap section"><p className="muted">{t("Cargando…")}</p></div>;
  if (!esAdmin) return <div className="wrap section"><p>Esta página es solo para administración.</p></div>;

  const pendientes = lote.obras.map((o, i) => ({ o, i })).filter(({ o, i }) => !quitar.has(i) && !existentes.has(normalizar(o.titulo)));
  const apunta = (l: string) => setLog((x) => [...x, l]);

  async function importar() {
    setEstado("importando");
    setLog([]);
    const nuevas: { id: string; titulo: string }[] = [];
    try {
      // 1. Sala: se reutiliza si ya existe una con el mismo nombre
      const salas = await getDocs(collection(db, "salas"));
      let salaId = salas.docs.find((d) => normalizar(String(d.data().nombre ?? "")) === normalizar(lote.sala.nombre))?.id;
      if (!salaId) {
        const sa = lote.sala;
        salaId = (await addDoc(collection(db, "salas"), {
          nombre: sa.nombre, ciudad: sa.ciudad, direccion: sa.direccion, web: sa.web, instagram: "", descripcion: sa.descripcion, foto: "",
          aforo: sa.aforo, claves: clavesDe(sa.nombre, sa.ciudad), creacion: user.uid, creado: serverTimestamp(),
        })).id;
        apunta(`Sala creada: ${sa.nombre}`);
      } else apunta(`Sala existente: ${lote.sala.nombre}`);

      // 2. Personas ya en Ziater, por nombre completo (sin tildes ni mayúsculas), para no duplicarlas
      const ps = await getDocs(collection(db, "persona"));
      const personas = new Map<string, string>();
      for (const d of ps.docs) {
        const x = d.data();
        personas.set(normalizar(`${x.Nombre ?? ""} ${x.Apellidos ?? ""}`), d.id);
      }

      // 3. Obras, una a una
      for (const { o } of pendientes) {
        let cartel = "";
        try {
          const firma = await authFetch("/api/cloudinary-firma", { tipo: "cartel" });
          const form = new FormData();
          form.append("file", o.cartel_origen); // Cloudinary descarga la imagen desde su dirección
          for (const k of ["api_key", "timestamp", "signature", "folder", "allowed_formats", "transformation"]) if (firma[k]) form.append(k, firma[k]);
          const r = await fetch(firma.url, { method: "POST", body: form });
          const j = await r.json();
          if (r.ok && j.secure_url) cartel = j.secure_url;
          else apunta(`  ${o.titulo}: no se pudo subir el cartel`);
        } catch {
          apunta(`  ${o.titulo}: no se pudo subir el cartel`);
        }
        const funciones = o.funciones.map((f) => ({ ...f, sala_id: salaId! })).sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora)).slice(0, 40);
        const obraId = (await addDoc(collection(db, "obra"), {
          titulo: o.titulo.slice(0, 200),
          sinopsis: o.sinopsis.slice(0, 3000),
          anoinicio: o.anoinicio.slice(0, 4),
          anofin: 0,
          cartel,
          instagram: "",
          trailer: "",
          categoria: o.categoria.slice(0, 5),
          idioma: o.idioma.slice(0, 40),
          edad: o.edad.slice(0, 20),
          duracion: Math.min(600, o.duracion || 0),
          compania: o.compania.slice(0, 150),
          claves: clavesDe(o.titulo),
          fotos_obra: [],
          funciones,
          ultima: funciones.length ? funciones[funciones.length - 1].fecha : "",
          salas_ids: [salaId!],
          creacion: user.uid,
          creado: serverTimestamp(),
        })).id;
        const tocadas: string[] = [];
        for (const m of o.equipo) {
          const k = normalizar(m.nombre);
          let pid = personas.get(k);
          if (!pid) {
            pid = await crearPersonaSinCuenta(m.nombre);
            personas.set(k, pid);
          }
          tocadas.push(pid);
          await anadirCredito({ id_obra: obraId, id_persona: pid, puesto: m.dep, titulo: (m.titulo || m.dep).slice(0, 150), fecha_inicio: o.anoinicio, fecha_fin: "" }, false);
        }
        await authFetch("/api/revalidar", { obras: [obraId], personas: [...new Set(tocadas)] }).catch(() => {});
        nuevas.push({ id: obraId, titulo: o.titulo });
        setCreadas([...nuevas]);
        apunta(`✓ ${o.titulo} (${o.equipo.length} en el equipo, ${funciones.length} funciones)`);
        await espera(3500); // la firma de subidas admite 20 por minuto
      }
      await authFetch("/api/revalidar", { salas: [salaId] }).catch(() => {});
      apunta(`Listo: ${nuevas.length} obras creadas.`);
      setEstado("hecho");
    } catch (e) {
      apunta(`Se ha parado: ${e instanceof Error ? e.message : String(e)}. Las obras ya creadas se quedan; si lo vuelves a lanzar, se saltan.`);
      setEstado("idle");
      const s = await getDocs(collection(db, "obra")).catch(() => null);
      if (s) setExistentes(new Set(s.docs.map((d) => normalizar(String(d.data().titulo ?? "")))));
    }
  }

  return (
    <div className="wrap section" style={{ maxWidth: 900 }}>
      <p className="eyebrow"><Link href="/panel/admin">Administración</Link></p>
      <h1 className="h1" style={{ marginTop: 8 }}>Importar obras</h1>
      {LOTES.length > 1 ? (
        <select className="select" aria-label="Lote" value={lote.nombre} disabled={estado === "importando"} onChange={(e) => { setLote(LOTES.find((l) => l.nombre === e.target.value)!); setQuitar(new Set()); setLog([]); setCreadas([]); setEstado("idle"); }}>
          {LOTES.map((l) => <option key={l.nombre}>{l.nombre}</option>)}
        </select>
      ) : null}
      <p className="soft" style={{ marginTop: 12 }}>
        <strong>{lote.nombre}</strong>: {pendientes.length} obras por crear en {lote.sala.nombre} ({lote.sala.ciudad}).
        Se crean a tu nombre, con su cartel, equipo y funciones. Las personas que ya están en Ziater se enlazan en vez de duplicarse.
      </p>

      <ul className="list" style={{ marginTop: 20 }}>
        {lote.obras.map((o, i) => {
          const ya = existentes.has(normalizar(o.titulo));
          return (
            <li key={o.titulo} style={{ display: "grid", gridTemplateColumns: "28px minmax(0,1fr)", gap: 14, alignItems: "start", padding: "12px 0", opacity: ya || quitar.has(i) ? 0.45 : 1 }}>
              <input type="checkbox" aria-label={`Incluir ${o.titulo}`} disabled={ya || estado !== "idle"} checked={!ya && !quitar.has(i)} onChange={() => setQuitar((q) => { const n = new Set(q); if (n.has(i)) n.delete(i); else n.add(i); return n; })} style={{ marginTop: 6 }} />
              <div>
                <strong>{o.titulo}</strong> {ya ? <span className="chip">Ya está en Ziater</span> : null}
                <div className="hint">{[o.categoria.join(", "), o.compania, `${o.funciones.length} funciones`, `desde ${o.anoinicio}`].filter(Boolean).join(" · ")}</div>
                <div className="hint">{o.equipo.map((m) => `${m.nombre} (${m.titulo || m.dep})`).join(", ") || "Sin equipo"}</div>
                <a className="hint" href={o.fuente} target="_blank" rel="noopener noreferrer">Ver en la web de la sala (con su cartel)</a>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="actions" style={{ marginTop: 24 }}>
        <button type="button" className="btn btn-primary" disabled={estado !== "idle" || !pendientes.length} onClick={importar}>
          {estado === "importando" ? "Importando…" : `Crear ${pendientes.length} obras`}
        </button>
      </div>
      {log.length ? <pre className="panel" style={{ marginTop: 20, whiteSpace: "pre-wrap", fontSize: 14 }} role="status">{log.join("\n")}</pre> : null}
      {creadas.length ? (
        <ul style={{ marginTop: 12 }}>{creadas.map((c) => <li key={c.id}><Link href={`/obra/${c.id}`}>{c.titulo}</Link></li>)}</ul>
      ) : null}
    </div>
  );
}
