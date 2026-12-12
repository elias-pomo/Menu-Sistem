import "server-only";
import { db } from "@/lib/bd";
import { generarTokenSesion, sha256Hex } from "@/lib/tokens";

/**
 * Sesiones de la plataforma: como las del panel (en la base solo el hash del token), pero duran 12
 * horas y no se renuevan. Una sesión de un local nunca sirve acá: son tablas distintas.
 */
export const DURACION_SESION_PLATAFORMA_HORAS = 12;
const DURACION_MS = DURACION_SESION_PLATAFORMA_HORAS * 3_600_000;
const INTERVALO_ULTIMO_USO_MS = 5 * 60_000;

export type AdminSesion = { adminId: string; name: string; email: string; sessionHash: string };

export async function crearSesionPlataforma(adminId: string, userAgent: string | null, ahora = new Date()) {
  const token = generarTokenSesion();
  await db.platformSession.create({
    data: { id: sha256Hex(token), adminId, expiresAt: new Date(ahora.getTime() + DURACION_MS), createdAt: ahora, lastSeenAt: ahora, userAgent: userAgent?.slice(0, 300) ?? null },
  });
  return { token };
}

export async function validarSesionPlataforma(token: string | undefined, ahora = new Date()): Promise<AdminSesion | null> {
  if (!token || token.length > 100) return null;
  const id = sha256Hex(token);
  const sesion = await db.platformSession.findUnique({ where: { id }, include: { admin: true } });
  if (!sesion) return null;
  if (sesion.expiresAt <= ahora || !sesion.admin.isActive) {
    await db.platformSession.deleteMany({ where: { id } });
    return null;
  }
  if (ahora.getTime() - sesion.lastSeenAt.getTime() > INTERVALO_ULTIMO_USO_MS) {
    await db.platformSession.update({ where: { id }, data: { lastSeenAt: ahora } });
  }
  return { adminId: sesion.admin.id, name: sesion.admin.name, email: sesion.admin.email, sessionHash: id };
}

export async function cerrarSesionPlataforma(token: string | undefined) {
  if (token) await db.platformSession.deleteMany({ where: { id: sha256Hex(token) } });
}
