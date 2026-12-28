/**
 * Locales ficticios (las demos y el piloto): se pueden visitar, pero no van a los buscadores, porque alguien
 * podría querer pedirles de verdad. Tampoco cierran: se pueden probar a cualquier hora (`estadoApertura`).
 * Archivo puro.
 */
export const esDeMuestra = (slug: string) => slug.startsWith("demo-") || slug === "hawkens-food";
