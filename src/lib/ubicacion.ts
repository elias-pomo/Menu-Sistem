/** Punto del mapa. Archivo puro: lo usan el menú, el panel y los mensajes de WhatsApp. */
export type Ubicacion = { lat: number; lng: number };

/** 6 decimales son unos 10 cm: más no aporta nada. */
export const redondearUbicacion = ({ lat, lng }: Ubicacion): Ubicacion => ({ lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 });

/** De las dos columnas de la base al punto, o null si no se marcó. */
export const ubicacionDe = (lat: number | null, lng: number | null): Ubicacion | null => (lat === null || lng === null ? null : { lat, lng });

/** Abre Google Maps con el pin puesto y "Cómo llegar" a mano. */
export const enlaceMapa = ({ lat, lng }: Ubicacion) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

export function esUbicacion(v: unknown): v is Ubicacion {
  const u = v as Partial<Ubicacion> | null;
  return !!u && typeof u === "object" && Number.isFinite(u.lat) && Number.isFinite(u.lng) && Math.abs(u.lat!) <= 90 && Math.abs(u.lng!) <= 180;
}
