/**
 * Crea tu usuario de la plataforma (/plataforma), o le pone una contraseña nueva si ya existe.
 * La contraseña se genera acá y se muestra una sola vez: guardala en tu gestor de contraseñas.
 * Cierra las sesiones abiertas de ese usuario.
 *
 *   npm run plataforma:admin -- vos@ejemplo.com "Tu nombre"         (base local)
 *   npm run plataforma:prod:admin -- vos@ejemplo.com "Tu nombre"    (Neon, con .env.produccion)
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/bd";
// Directo de contrasenas: el index de autenticación arrastra next/navigation.
import { hashearContrasena } from "@/modulos/autenticacion/contrasenas";

async function main() {
  const [emailCrudo, ...resto] = process.argv.slice(2).filter((a) => a !== "--");
  const email = emailCrudo?.trim().toLowerCase() ?? "";
  const nombre = resto.join(" ").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('Uso: npm run plataforma:admin -- vos@ejemplo.com "Tu nombre"');
    process.exit(1);
  }
  // 120 bits de azar, en caracteres que se copian sin problemas.
  const contrasena = randomBytes(15).toString("base64url");
  const passwordHash = await hashearContrasena(contrasena);
  const existente = await db.platformAdmin.findUnique({ where: { email } });
  if (existente) {
    await db.platformAdmin.update({ where: { id: existente.id }, data: { passwordHash, isActive: true, ...(nombre && { name: nombre }) } });
    await db.platformSession.deleteMany({ where: { adminId: existente.id } });
  } else {
    if (!nombre) {
      console.error("Falta tu nombre (va después del email).");
      process.exit(1);
    }
    await db.platformAdmin.create({ data: { email, name: nombre.slice(0, 80), passwordHash } });
  }
  console.log(`\n${existente ? "Contraseña nueva para" : "Usuario creado:"} ${email}`);
  console.log(`Contraseña: ${contrasena}`);
  console.log("Se muestra una sola vez. Guardala en tu gestor de contraseñas.\n");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
