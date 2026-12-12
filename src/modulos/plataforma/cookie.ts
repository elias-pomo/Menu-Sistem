/** Cookie de la plataforma, distinta de la del panel. Sin dependencias: la usa también `proxy.ts`. */
export const COOKIE_PLATAFORMA = process.env.NODE_ENV === "production" ? "__Host-plataforma" : "plataforma";
