import { LOCALES_CON_PORTADA } from "@/componentes/menu/logo-cartel";

/**
 * El esqueleto se arma antes de saber de qué local es. Los que abren con su logo son oscuros: con esto la
 * pantalla ya espera en negro, sin un destello blanco antes.
 */
const EN_NEGRO = `if(${JSON.stringify(LOCALES_CON_PORTADA)}.indexOf(location.pathname.split("/")[1])>=0){var s=document.createElement("style");s.textContent="body{background:#0d0907}.esqueleto{display:none}";document.head.appendChild(s)}`;

/** Esqueleto mientras se lee el menú. Aparece solo si demora: si no, sería un destello claro antes de un local oscuro. */
export function CargandoMenu() {
  return (
    <div className="esqueleto">
      <script type={typeof window === "undefined" ? "text/javascript" : "text/plain"} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: EN_NEGRO }} />
      <div role="status" className="mx-auto max-w-2xl animate-pulse px-4 pt-6" aria-busy="true" aria-label="Cargando el menú">
        <div className="flex items-center gap-3">
          <div className="size-14 rounded-2xl bg-stone-200" />
          <div className="h-7 w-48 rounded-lg bg-stone-200" />
        </div>
        <div className="mt-6 flex flex-col gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-stone-200" />
          ))}
        </div>
      </div>
    </div>
  );
}
