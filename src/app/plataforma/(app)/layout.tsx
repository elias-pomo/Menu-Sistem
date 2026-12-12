import Link from "next/link";
import { Suspense } from "react";
import { BotonSalir } from "@/componentes/plataforma/ingreso";
import { sesionDePaginaPlataforma } from "@/modulos/plataforma";

export default function LayoutApp({ children }: LayoutProps<"/plataforma">) {
  return (
    <Suspense fallback={<p className="p-6 text-pf-suave">Cargando…</p>}>
      <Marco>{children}</Marco>
    </Suspense>
  );
}

/** La autorización real la hace cada página (con la sesión) y cada ruta de la API. */
async function Marco({ children }: { children: React.ReactNode }) {
  const admin = await sesionDePaginaPlataforma();
  return (
    <>
      <header className="border-b border-pf-linea bg-pf-superficie/80">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4">
          <Link href="/plataforma" className="pf-titulo text-xl font-semibold">
            Plataforma
          </Link>
          <div className="flex items-center gap-2">
            <span className="hidden text-sm text-pf-suave sm:inline">{admin.name}</span>
            <BotonSalir />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6 md:py-10">{children}</main>
    </>
  );
}
