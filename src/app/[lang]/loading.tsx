// Pantalla de carga entre páginas: el logo y una barra, con el diseño «Cartel».
export default function Cargando() {
  return (
    <div className="cargando" role="status" aria-live="polite">
      <span className="cargando-marca">ziater</span>
      <span className="cargando-barra" aria-hidden="true"><span /></span>
      <span className="sr-only">Cargando…</span>
    </div>
  );
}
