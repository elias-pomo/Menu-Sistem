"use client";

import { BellRing, Smartphone } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ErrorApi, llamarApi } from "./api";
import { activarAvisos, desactivarAvisos, estadoAvisos, type EstadoAvisos } from "./avisos-push";

const ETIQUETA: Record<EstadoAvisos, string> = {
  cargando: "Avisos",
  "no-soportado": "Avisos no disponibles",
  "instalar-en-iphone": "Instalá el panel",
  bloqueado: "Avisos bloqueados",
  inactivo: "Activar avisos",
  activo: "Avisos activados",
};

/**
 * Avisos push con el panel cerrado o el celular bloqueado. Es un respaldo del sonido y del polling:
 * sin clave configurada en el servidor no se muestra. Con `soloSiFalta` (en Pedidos) desaparece al
 * activarlos; probarlos o apagarlos queda en Ajustes.
 */
export function BotonAvisos({ clavePublica, soloSiFalta = false }: { clavePublica: string | null; soloSiFalta?: boolean }) {
  const [estado, setEstado] = useState<EstadoAvisos>("cargando");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [prueba, setPrueba] = useState("");

  useEffect(() => {
    if (!clavePublica) return;
    let vigente = true;
    estadoAvisos()
      .then((e) => vigente && setEstado(e))
      .catch(() => vigente && setEstado("no-soportado"));
    return () => {
      vigente = false;
    };
  }, [clavePublica]);

  if (!clavePublica || estado === "no-soportado") return null;
  if (soloSiFalta && (estado === "instalar-en-iphone" || estado === "bloqueado")) {
    return (
      <Link href="/admin/ajustes/avisos" className="inline-flex h-11 items-center gap-2 rounded-full bg-amber-100 px-4 text-sm font-medium text-amber-900">
        <BellRing className="size-4" aria-hidden />
        {estado === "bloqueado" ? "Avisos bloqueados" : "Activar avisos"}
      </Link>
    );
  }
  if (soloSiFalta && estado === "cargando") return null;
  if (estado === "instalar-en-iphone") {
    return (
      <p className="flex w-full items-start gap-2 rounded-tarjeta bg-realce px-4 py-3 text-sm text-tinta">
        <Smartphone className="mt-0.5 size-4 shrink-0" aria-hidden />
        Para recibir avisos en iPhone, instalá el panel: tocá Compartir y después “Agregar a inicio”. Abrilo desde ese ícono y activá los avisos.
      </p>
    );
  }

  async function alternar() {
    setError("");
    setPrueba("");
    setOcupado(true);
    try {
      if (estado === "activo") {
        await desactivarAvisos();
        setEstado("inactivo");
      } else {
        const nuevo = await activarAvisos(clavePublica!);
        setEstado(nuevo);
        if (nuevo === "activo") await probar();
      }
    } catch {
      setError("No se pudieron activar los avisos. Probá de nuevo.");
    } finally {
      setOcupado(false);
    }
  }

  /** Se manda un aviso a sí mismo: así se ve enseguida si llegan. */
  async function probar() {
    setError("");
    setPrueba("");
    try {
      const r = await llamarApi<{ enviados: number; fallidos: unknown[] }>("POST", "/api/v1/admin/push/test");
      if (r.enviados > 0) setPrueba("Te mandamos un aviso de prueba. Si no aparece, revisá que las notificaciones de la app estén permitidas en el celular.");
      else if (r.fallidos.length) setError("El servicio de avisos rechazó el envío. Desactivá y volvé a activar los avisos.");
      else setError("Este dispositivo no quedó registrado. Desactivá y volvé a activar los avisos.");
    } catch (err) {
      setError(err instanceof ErrorApi ? err.message : "No se pudo mandar el aviso de prueba.");
    }
  }

  const activo = estado === "activo";
  return (
    <>
      {!(soloSiFalta && activo) && (
        <button
          type="button"
          onClick={alternar}
          disabled={ocupado || estado === "cargando" || estado === "bloqueado"}
          aria-pressed={activo}
          className={`inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-medium disabled:opacity-60 ${activo ? "bg-emerald-50 text-emerald-800" : "bg-amber-100 text-amber-900"}`}
        >
          <BellRing className="size-4" aria-hidden />
          {ocupado ? "Un momento…" : ETIQUETA[estado]}
        </button>
      )}
      {activo && !soloSiFalta && (
        <button type="button" onClick={probar} disabled={ocupado} className="inline-flex h-11 items-center rounded-full bg-realce px-4 text-sm font-medium text-tinta disabled:opacity-60">
          Probar aviso
        </button>
      )}
      {prueba && (
        <p role="status" className="w-full rounded-tarjeta bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {prueba}
        </p>
      )}
      {estado === "bloqueado" && (
        <p className="w-full rounded-tarjeta bg-realce px-4 py-3 text-sm text-tinta">
          Las notificaciones están bloqueadas para este sitio. Habilitalas en la configuración del navegador.
        </p>
      )}
      {error && (
        <p role="alert" className="w-full rounded-tarjeta bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      )}
    </>
  );
}
