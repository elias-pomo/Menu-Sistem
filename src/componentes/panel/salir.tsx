"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { llamarApi } from "./api";
import { desactivarAvisos } from "./avisos-push";

export function useSalir() {
  const router = useRouter();
  return async () => {
    // Un dispositivo compartido deja de recibir avisos de este usuario al salir.
    await desactivarAvisos();
    await llamarApi("POST", "/api/v1/admin/auth/logout", {}).catch(() => {});
    // Un pedido a medio cargar tiene datos de un cliente.
    localStorage.removeItem("panel:pedido-borrador");
    router.replace("/admin/ingresar");
    router.refresh();
  };
}

/** En el celular, Salir está en Ajustes: en la barra de abajo se tocaba sin querer y apagaba los avisos. */
export function BotonSalir() {
  const salir = useSalir();
  return (
    <button type="button" onClick={salir} className="inline-flex h-11 items-center gap-2 rounded-full border border-linea bg-superficie px-4 text-sm font-medium md:hidden">
      <LogOut className="size-4" aria-hidden />
      Salir
    </button>
  );
}
