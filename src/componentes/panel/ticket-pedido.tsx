import { formatearPesos } from "@/lib/dinero";
import type { PedidoParaTicket } from "@/modulos/impresion/escpos";
import { lineaDireccion } from "@/modulos/pedidos/direccion";
import { ETIQUETA_ORIGEN } from "@/modulos/pedidos/origen";
import { textoCantidad } from "@/modulos/pedidos/peso";
import { HojaImpresion } from "./hoja-impresion";

const fechaHora = (iso: string) => new Date(iso).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Argentina/Buenos_Aires" });

/** Comanda para la cocina y el reparto: angosta, para impresora de tickets, y se lee igual en una hoja común. */
export function TicketPedido({ pedido: p, local }: { pedido: PedidoParaTicket; local: string }) {
  return (
    <HojaImpresion>
      <article className="ticket-pedido">
        <p>{local}</p>
        <h1>{p.code}</h1>
        <p>
          {fechaHora(p.createdAt)} · <strong>{p.fulfillment === "DELIVERY" ? "DELIVERY" : "RETIRA EN EL LOCAL"}</strong>
          {p.source !== "WEB" && ` · ${ETIQUETA_ORIGEN[p.source]}`}
        </p>
        <ul>
          {p.items.map((i) => (
            <li key={i.id}>
              <span>
                <strong>
                  {textoCantidad(i.quantity, i.saleUnit)} {i.name}
                </strong>
                {i.options.map((o, n) => (
                  <span key={n}>{o.name}</span>
                ))}
                {i.note && <span>Nota: {i.note}</span>}
              </span>
              <span>{formatearPesos(i.lineTotalCents)}</span>
            </li>
          ))}
        </ul>
        {p.note && (
          <p>
            <strong>Aclaración:</strong> {p.note}
          </p>
        )}
        <dl>
          {p.discountCents > 0 && (
            <div>
              <dt>Cupón {p.couponCode}</dt>
              <dd>−{formatearPesos(p.discountCents)}</dd>
            </div>
          )}
          {p.deliveryFeeCents > 0 && (
            <div>
              <dt>Envío</dt>
              <dd>{formatearPesos(p.deliveryFeeCents)}</dd>
            </div>
          )}
          <div className="ticket-total">
            <dt>Total</dt>
            <dd>{formatearPesos(p.totalCents)}</dd>
          </div>
        </dl>
        <p>
          {p.paymentMethod === "CASH" ? "Efectivo" : "Transferencia"}
          {p.cashChangeForCents ? `, paga con ${formatearPesos(p.cashChangeForCents)}` : ""}
          {p.paidAt ? " · COBRADO" : ""}
        </p>
        <hr />
        <p>
          <strong>{p.customerName ?? "Datos anonimizados"}</strong>
        </p>
        {p.customerPhone && <p>{p.customerPhone}</p>}
        {p.fulfillment === "DELIVERY" && p.address && (
          <p>
            {p.address.neighborhood}, {lineaDireccion(p.address)}
            {p.address.reference ? ` (${p.address.reference})` : ""}
          </p>
        )}
        <p>No es un comprobante fiscal.</p>
      </article>
    </HojaImpresion>
  );
}
