import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BlanquearContrasena, EditarAbono, RegistrarPago, Suspension } from "@/componentes/plataforma/acciones-local";
import { haceCuanto, pesos, Seccion, Talon } from "@/componentes/plataforma/piezas";
import { AppError } from "@/lib/errores";
import { ETIQUETA_ESTADO } from "@/modulos/pedidos/estados";
import { fechaCorta, obtenerLocal, sesionDePaginaPlataforma, textoAbono, type FichaLocal } from "@/modulos/plataforma";

export const metadata: Metadata = { title: "Local" };

const ROL: Record<string, string> = { OWNER: "Dueño", MANAGER: "Encargado", STAFF: "Personal" };
const ESTILO: Record<string, string> = { NOCTURNO: "Nocturno", MANTEL: "Mantel", MOSTRADOR: "Mostrador", CARAMELO: "Caramelo", PLANCHA: "Plancha", BANCO: "Banco", HORNO: "Horno", BARRA: "Barra", VEREDA: "Vereda" };

const ACCIONES: Record<string, string> = {
  "business.created": "Creó el local",
  "subscription.updated": "Cambió el abono",
  "payment.recorded": "Registró un pago",
  "business.suspended": "Suspendió el local",
  "business.reactivated": "Reactivó el local",
  "user.password_reset": "Le dio una contraseña nueva a",
};

const fechaHora = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));

function describir(r: FichaLocal["registro"][number]): string {
  const despues = (r.after ?? {}) as Record<string, unknown>;
  let texto = ACCIONES[r.action] ?? r.action;
  if (r.action === "user.password_reset" && typeof despues.name === "string") texto += ` ${despues.name}`;
  if (r.action === "payment.recorded" && typeof despues.amountCents === "number") texto += ` de ${pesos(despues.amountCents)}, pago hasta el ${fechaCorta(String(despues.paidUntil))}`;
  if (r.action === "business.suspended" && typeof despues.reason === "string") texto += `: “${despues.reason}”`;
  return texto;
}

export default async function PaginaLocal({ params }: PageProps<"/plataforma/locales/[id]">) {
  await sesionDePaginaPlataforma();
  const { id } = await params;
  let ficha: FichaLocal;
  try {
    ficha = await obtenerLocal(id);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
  const { local, usuarios, pedidos, menu, pagos, registro, hoy, ahora } = ficha;
  const suspendido = Boolean(local.suspendedAt);

  return (
    <div className="flex flex-col gap-5">
      <Link href="/plataforma" className="text-sm font-medium text-pf-suave hover:text-pf-tinta">
        ← Locales
      </Link>

      <div className="flex overflow-hidden rounded-2xl border border-pf-linea bg-pf-superficie">
        <Talon estado={local.abono} suspendido={suspendido} grande />
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 px-5 py-4">
          <h1 className="pf-titulo flex items-center gap-3 text-2xl font-semibold sm:text-3xl md:text-4xl">
            <span aria-hidden className="size-4 shrink-0 rounded-full border border-black/10" style={{ background: local.primaryColor }} />
            <span className="min-w-0 break-words">{local.name}</span>
          </h1>
          <p className="text-pf-suave">
            <a href={`/${local.slug}`} target="_blank" rel="noreferrer" className="font-medium text-pf-sello underline-offset-2 hover:underline">
              /{local.slug}
            </a>{" "}
            · {ESTILO[local.menuStyle]} · desde el {fechaCorta(local.createdAt.slice(0, 10))}
          </p>
          <p className="text-sm text-pf-suave">
            {local.orders30d} {local.orders30d === 1 ? "pedido" : "pedidos"} en 30 días · {local.lastOrderAt ? `último ${haceCuanto(local.lastOrderAt, ahora)}` : "todavía sin pedidos"}
            {!local.acceptingOrders && " · el local pausó los pedidos"}
          </p>
        </div>
      </div>

      {suspendido && (
        <p role="status" data-tono="pausa" className="rounded-2xl border border-pf-pausa/30 bg-white px-5 py-3">
          <strong className="font-semibold">Suspendido el {fechaCorta(local.suspendedAt!.slice(0, 10))}.</strong> El menú se ve, pero no toma pedidos.
          {local.suspendedReason && <span className="text-pf-suave"> Motivo: {local.suspendedReason}</span>}
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
        <div className="flex flex-col gap-5">
          <Seccion titulo="Abono">
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <div>
                <dt className="text-sm text-pf-suave">Plan</dt>
                <dd className="font-semibold">{local.planName}</dd>
              </div>
              <div>
                <dt className="text-sm text-pf-suave">Por mes</dt>
                <dd className="font-semibold">{local.monthlyFeeCents > 0 ? pesos(local.monthlyFeeCents) : "Sin cargo"}</dd>
              </div>
              <div>
                <dt className="text-sm text-pf-suave">Estado</dt>
                <dd className="font-semibold">{textoAbono(local.abono)}</dd>
              </div>
            </dl>
            <div className="mt-5 flex flex-wrap items-start gap-2">
              <RegistrarPago id={local.id} paidUntil={local.paidUntil} abonoMensual={local.monthlyFeeCents} hoy={hoy} />
              <EditarAbono id={local.id} planName={local.planName} monthlyFeeCents={local.monthlyFeeCents} paidUntil={local.paidUntil} />
            </div>
            <h3 className="mt-6 text-sm font-semibold text-pf-suave">Pagos</h3>
            {pagos.length === 0 ? (
              <p className="mt-2 text-pf-suave">Todavía no registraste pagos.</p>
            ) : (
              <ul className="mt-2 divide-y divide-pf-linea">
                {pagos.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2.5">
                    <span>
                      <span className="font-semibold">{pesos(p.amountCents)}</span> <span className="text-pf-suave">· {p.method} · {fechaCorta(p.paidOn)}</span>
                      {p.note && <span className="block text-sm text-pf-suave">{p.note}</span>}
                    </span>
                    <span className="text-sm text-pf-suave">
                      {p.months} {p.months === 1 ? "mes" : "meses"}, hasta el {fechaCorta(p.coversUntil)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Seccion>

          <Seccion titulo="Usuarios">
            <ul className="divide-y divide-pf-linea">
              {usuarios.map((u) => (
                <li key={u.id} className="flex flex-col gap-2 py-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <span>
                      <span className="font-semibold">{u.name}</span> <span className="text-sm text-pf-suave">· {ROL[u.role]}{!u.isActive && " · desactivado"}</span>
                      <span className="block text-sm text-pf-suave">{u.email}</span>
                    </span>
                    <span className="text-sm text-pf-suave">{u.lastLoginAt ? `Entró ${haceCuanto(u.lastLoginAt, ahora)}` : "Nunca entró"}</span>
                  </div>
                  <BlanquearContrasena id={local.id} usuario={{ id: u.id, name: u.name }} nombreLocal={local.name} />
                </li>
              ))}
            </ul>
          </Seccion>

          <Seccion titulo="Últimos pedidos">
            {pedidos.length === 0 ? (
              <p className="text-pf-suave">Todavía no tiene pedidos.</p>
            ) : (
              <ul className="divide-y divide-pf-linea">
                {pedidos.map((p) => (
                  <li key={p.id} className="flex items-baseline justify-between gap-4 py-2.5">
                    <span>
                      <span className="font-semibold">{p.publicCode}</span> <span className="text-sm text-pf-suave">· {fechaHora(p.createdAt)} · {p.fulfillment === "DELIVERY" ? "Envío" : "Retiro"}</span>
                    </span>
                    <span className="text-right text-sm">
                      {pesos(p.totalCents)} <span className="block text-pf-suave">{ETIQUETA_ESTADO[p.status]}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-sm text-pf-suave">Sin datos de los clientes: para eso está el panel del local.</p>
          </Seccion>
        </div>

        <div className="flex flex-col gap-5">
          <Seccion titulo="Suspensión">
            <p className="mb-4 text-sm text-pf-suave">
              {suspendido ? "Al reactivarlo vuelve a tomar pedidos en su horario." : "Para un local que no pagó. Lo decidís vos: nunca se suspende solo."}
            </p>
            <Suspension id={local.id} suspendido={suspendido} nombre={local.name} />
          </Seccion>

          <Seccion titulo="Menú">
            <p>
              <span className="font-semibold">{menu.productos}</span> productos en {menu.categorias.length} categorías
              {menu.agotados > 0 && <span className="text-pf-suave"> · {menu.agotados} agotados</span>}
            </p>
            {menu.categorias.length > 0 && (
              <ul className="mt-3 flex flex-col gap-1 text-sm">
                {menu.categorias.map((c) => (
                  <li key={c.id} className="flex justify-between gap-3">
                    <span className={c.isActive ? "" : "text-pf-suave line-through"}>{c.name}</span>
                    <span className="text-pf-suave">{c.productos}</span>
                  </li>
                ))}
              </ul>
            )}
          </Seccion>

          <Seccion titulo="Registro">
            {registro.length === 0 ? (
              <p className="text-pf-suave">Sin movimientos.</p>
            ) : (
              <ol className="flex flex-col gap-2.5 text-sm">
                {registro.map((r) => (
                  <li key={r.id}>
                    <span className="block">{describir(r)}</span>
                    <span className="text-pf-suave">
                      {fechaHora(r.createdAt)}
                      {r.admin && ` · ${r.admin}`}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Seccion>
        </div>
      </div>
    </div>
  );
}
