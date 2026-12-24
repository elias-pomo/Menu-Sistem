import type { MenuPublico } from "@/modulos/menu/tipos";

/** Cómo se nombra la lista de productos: un local con servicio técnico tiene un catálogo, no un menú. */
export const nombreDeLista = (menu: Pick<MenuPublico, "repairs">) => (menu.repairs ? "catálogo" : "menú");
