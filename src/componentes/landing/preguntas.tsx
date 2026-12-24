import { Plus } from "lucide-react";
import Link from "next/link";
import { QUIERO_PROBAR } from "./contacto";

export const PREGUNTAS = [
  ["¿Mi cliente tiene que bajar una aplicación?", "No. Entra con el link de tu negocio desde el navegador del celular, elige y confirma. Tampoco tiene que crear una cuenta."],
  ["¿Qué necesito para usarlo?", "Un celular o una computadora con internet. El panel se puede instalar en el celular y te avisa cuando entra un pedido."],
  ["¿Quién carga el menú?", "Lo cargás vos desde el panel, producto por producto o todo junto desde una planilla de Excel. Si te trabás, nos escribís."],
  ["¿Cómo cobro los pedidos?", "Como cobrás hoy: en efectivo o por transferencia, directo a vos. La plata no pasa por el sistema."],
  ["¿Los mensajes de WhatsApp salen solos?", "Quedan escritos con los datos del pedido y vos los mandás con un toque, desde tu WhatsApp."],
  ["¿Sirve si no vendo comida?", "Sí. También hay catálogo con buscador y venta por peso para minimarkets, y pedidos de reparación para servicio técnico."],
] as const;

export function Preguntas() {
  return (
    <section id="preguntas" className="lp-preguntas">
      <div>
        <h2>Antes de empezar</h2>
        <p>
          Si te queda otra duda, preguntala por WhatsApp. Y si querés ver cómo se usa por dentro, está el <Link href="/ayuda">manual de uso</Link>.
        </p>
        <a href={QUIERO_PROBAR} target="_blank" rel="noopener" className="lp-cta">
          Escribir por WhatsApp
        </a>
      </div>
      <div>
        {PREGUNTAS.map(([pregunta, respuesta]) => (
          <details key={pregunta} name="preguntas">
            <summary>
              {pregunta}
              <Plus aria-hidden />
            </summary>
            <p>{respuesta}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
