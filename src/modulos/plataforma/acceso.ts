import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { db } from "@/lib/bd";
import { AppError } from "@/lib/errores";
import { borrarEventos, registrarEventos, superaLimite } from "@/lib/limite-uso";
import { obtenerHashSenuelo, verificarContrasena } from "@/modulos/autenticacion/contrasenas";
import { registrarEnPlataforma } from "./auditoria";
import { COOKIE_PLATAFORMA } from "./cookie";
import { cerrarSesionPlataforma, crearSesionPlataforma, DURACION_SESION_PLATAFORMA_HORAS, validarSesionPlataforma, type AdminSesion } from "./sesiones";

/**
 * Ingreso a la plataforma. Punto único de autorización: toda ruta de /api/v1/platform y toda página
 * de /plataforma pasa por `requerirAdmin` o `sesionDePaginaPlataforma`.
 */

/** Más estricto que el panel: 5 intentos por email y por IP cada 30 minutos. */
export const LIMITE_LOGIN_PLATAFORMA = { intentos: 5, ventanaMin: 30 };
const DATOS_INCORRECTOS = new AppError("UNAUTHENTICATED", "Datos incorrectos.");

export async function iniciarSesionPlataforma(params: { email: string; password: string; ip: string | null; userAgent: string | null; ahora?: Date }) {
  const ahora = params.ahora ?? new Date();
  const email = params.email.trim().toLowerCase();
  const { intentos, ventanaMin } = LIMITE_LOGIN_PLATAFORMA;
  const reglas = [
    { key: `plataforma-email:${email}`, limit: intentos, windowMin: ventanaMin },
    ...(params.ip ? [{ key: `plataforma-ip:${params.ip}`, limit: intentos, windowMin: ventanaMin }] : []),
  ];
  if (await superaLimite(reglas, ahora)) throw new AppError("RATE_LIMITED", "Demasiados intentos. Esperá unos minutos y probá de nuevo.");

  const admin = await db.platformAdmin.findUnique({ where: { email } });
  const valida = await verificarContrasena(admin?.passwordHash ?? (await obtenerHashSenuelo()), params.password);
  if (!admin || !admin.isActive || !valida) {
    await registrarEventos(reglas.map((r) => r.key), ahora);
    throw DATOS_INCORRECTOS;
  }
  await borrarEventos(`plataforma-email:${email}`);
  await db.platformAdmin.update({ where: { id: admin.id }, data: { lastLoginAt: ahora } });
  await registrarEnPlataforma(db, { adminId: admin.id, action: "auth.login", entityType: "platform_admin", entityId: admin.id, after: { ip: params.ip } });
  return crearSesionPlataforma(admin.id, params.userAgent, ahora);
}

export async function guardarCookiePlataforma(token: string) {
  (await cookies()).set(COOKIE_PLATAFORMA, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    // Strict: ningún enlace de otro sitio llega con la sesión puesta.
    sameSite: "strict",
    path: "/",
    maxAge: DURACION_SESION_PLATAFORMA_HORAS * 3600,
  });
}

export async function salirDePlataforma() {
  const almacen = await cookies();
  await cerrarSesionPlataforma(almacen.get(COOKIE_PLATAFORMA)?.value);
  almacen.delete(COOKIE_PLATAFORMA);
}

export async function sesionPlataforma(): Promise<AdminSesion | null> {
  await connection();
  return validarSesionPlataforma((await cookies()).get(COOKIE_PLATAFORMA)?.value);
}

/** Rutas de la API: 401 sin sesión de plataforma. Una sesión del panel no cuenta. */
export async function requerirAdmin(): Promise<AdminSesion> {
  const sesion = await sesionPlataforma();
  if (!sesion) throw new AppError("UNAUTHENTICATED", "Tu sesión terminó. Ingresá de nuevo.");
  return sesion;
}

export async function sesionDePaginaPlataforma(): Promise<AdminSesion> {
  const sesion = await sesionPlataforma();
  if (!sesion) redirect("/plataforma/ingresar");
  return sesion;
}
