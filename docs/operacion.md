# Operación: copias, restauración y monitoreo

Guía corta para cuando algo sale mal (Fase 9 del plan: T9, CA-08, sección 24). Objetivo: volver a funcionar en
menos de 4 horas perdiendo como mucho los datos de la última hora.

## Qué copias hay

| Copia | Dónde | Cuánto atrás | Para qué |
| --- | --- | --- | --- |
| Historial de Neon (restauración a un momento) | Neon, rama `production` | Lo que permita el plan (ver abajo) | Deshacer un error reciente: una migración o un borrado |
| Volcado semanal cifrado | GitHub Actions, workflow **Copia semanal**, artefactos de 90 días | 13 semanas | Si Neon pierde los datos o la cuenta |
| Rama de respaldo antes de migrar | Neon, rama `respaldo-AAAAMMDD` | Hasta que la borres | Volver atrás una migración |

El volcado semanal corre los lunes a las 6. Cada vez restaura la copia en una base vacía, compara la cantidad de
locales, usuarios y migraciones con producción, y anota en el resumen del workflow cuánto tardó. Si algo no
coincide, el workflow queda en rojo y GitHub te manda un email.

### Antes de cada migración en producción

1. En Neon, en la consola o con `neon branches create --project-id steep-flower-76462263 --name respaldo-AAAAMMDD --parent production`.
2. `npm run db:preview:migrate` y después `npm run db:prod:migrate`.
3. Si todo anda una semana, borrá la rama de respaldo.

## Restaurar

### A. Error reciente (lo más rápido: minutos)

Neon guarda el historial de la base y permite crear una rama tal como estaba en un momento dado.

1. Consola de Neon → proyecto → **Branches** → `production` → **Restore** (o crear una rama desde un momento).
   Elegí la hora justo antes del problema. Primero hacelo **en una rama nueva** para comparar, no sobre `production`.
2. Revisá en la rama nueva que estén los datos (por ejemplo, desde la consola SQL de Neon:
   `SELECT count(*) FROM customer_order;`).
3. Si está bien, restaurá `production` a ese momento desde la misma pantalla. Neon guarda el estado anterior
   como una rama aparte, así que también se puede deshacer.
4. Las conexiones de Vercel no cambian: la app sigue usando la rama `production`.
5. Probá entrar al panel de un demo y hacer un pedido de prueba.

### B. Desde el volcado semanal (si Neon no sirve)

Hace falta la frase de `BACKUP_PASSPHRASE` (en tu gestor de contraseñas) y las herramientas de PostgreSQL 18
(`pg_restore`). En Windows: instalá "PostgreSQL 18" desde postgresql.org (solo "Command Line Tools").

1. GitHub → **Actions** → **Copia semanal** → la última ejecución en verde → bajá el artefacto (un `.zip` con el `.enc`).
2. Descifrá (Git Bash trae `openssl`):
   ```bash
   openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -in menu-AAAAMMDD-HHMM.dump.enc -out menu.dump
   ```
3. Creá una base vacía: un proyecto o una rama nueva en Neon, u otro PostgreSQL 18.
4. Restaurá con la conexión **directa** (sin `-pooler`) de la base nueva:
   ```bash
   pg_restore --dbname="postgresql://…" --no-owner --no-acl --exit-on-error menu.dump
   ```
5. Si hubo migraciones después de la copia: poné esa conexión en `.env.produccion` y corré `npm run db:prod:migrate`.
6. En Vercel → proyecto → Settings → Environment Variables, cambiá `DATABASE_URL` (Production) por la conexión
   **pooled** de la base nueva y hacé un redeploy.
7. Probá el ingreso al panel y un pedido de prueba. Avisales a los locales que se perdieron los pedidos desde la fecha de la copia.
8. Anotá abajo cuánto tardaste.

### Registro de pruebas de restauración

| Fecha | Cómo | Tiempo | Resultado |
| --- | --- | --- | --- |
| (cada lunes) | Automática, en el workflow Copia semanal | Ver el resumen del workflow | — |

Una vez por mes, hacé a mano el camino B contra una rama nueva de Neon y anotalo acá.

## Monitoreo

- **Disponibilidad:** workflow **Disponibilidad**, cada hora. Revisa `/api/v1/health` (app y base), `/demo-ada` y
  `/admin/ingresar`. Si alguna falla tres veces seguidas, el workflow queda en rojo y GitHub te avisa por email.
  Para recibirlo: GitHub → Settings → Notifications → Actions → "Send notifications for failed workflows only".
- **Errores:** los errores inesperados quedan en los logs de Vercel (proyecto → Logs) como JSON con `requestId`.
  El cliente ve ese `requestId` en el mensaje de error: buscalo en los logs para encontrar el problema.

## Si el sitio se cae

1. Mirá `https://ecovex-menu-sistem.vercel.app/api/v1/health`:
   - **503 `database: unreachable`:** problema con Neon. Mirá https://neonstatus.com y el uso del plan (consola de Neon).
   - **No responde o da 500:** problema con Vercel o con el último despliegue. Mirá https://www.vercel-status.com.
2. Si empezó después de un despliegue: Vercel → Deployments → el anterior que andaba → **Promote to Production**.
   Las migraciones agregan antes de quitar, así que el código anterior funciona con la base nueva.
3. Mientras tanto los locales toman pedidos por WhatsApp. Avisales.

## Tareas periódicas

| Cuándo | Qué |
| --- | --- |
| Cada semana | Que **Copia semanal** y **Disponibilidad** estén en verde |
| Cada mes | Restauración manual (camino B), actualizar dependencias con pruebas, revisar uso y costos de Vercel y Neon |
| Antes de migrar | Rama de respaldo en Neon |

## Secretos del repositorio (GitHub → Settings → Secrets and variables → Actions)

| Secreto | Qué es |
| --- | --- |
| `BACKUP_DATABASE_URL` | Conexión directa a `production` con el usuario `copias`, que solo puede leer. Está en `.env.produccion`. |
| `BACKUP_PASSPHRASE` | Frase larga para cifrar las copias. Guardala en tu gestor de contraseñas: sin ella las copias no se pueden abrir. |
