import type { Metadata, Viewport } from "next";
import { metadatosDelSitio } from "@/componentes/sitio/metadatos";
import { ConCaptura, Guia, Ojo, type TemaGuia } from "@/componentes/ayuda/marco";

export const metadata: Metadata = metadatosDelSitio({
  ruta: "/ayuda/clientes",
  titulo: "Cómo pedir · Ecovex Pedidos",
  descripcion: "Cómo hacer un pedido desde el celular, seguirlo y pagarlo, sin bajar aplicaciones ni crear una cuenta.",
});
export const viewport: Viewport = { themeColor: "#0e2b24" };

const TEMAS: TemaGuia[] = [
  {
    id: "elegir",
    titulo: "Elegí lo que querés",
    contenido: (
      <>
        <ConCaptura foto="cliente-menu" alt="Menú de un café con el horario, el envío y los productos">
          <p>Abrí el link del local desde el celular o la computadora. No hay que bajar nada ni crear una cuenta.</p>
          <p>Arriba ves si está abierto, cuánto sale el envío y el pedido mínimo. Si está cerrado, podés mirar el menú, pero no pedir.</p>
          <p>Si ya pediste desde ese celular, vas a ver “Repetir tu último pedido”: lo carga en el carrito con los precios de hoy.</p>
        </ConCaptura>
        <ConCaptura foto="cliente-producto" alt="Un producto abierto con el tamaño y el tipo de leche para elegir">
          <p>
            Tocá un producto para elegir el tamaño, los agregados o lo que quieras sacarle. El precio se actualiza mientras elegís. Después tocá <b>Agregar</b>.
          </p>
        </ConCaptura>
      </>
    ),
  },
  {
    id: "confirmar",
    titulo: "Confirmá tu pedido",
    contenido: (
      <>
        <ConCaptura foto="cliente-carrito" alt="El carrito con los productos, las cantidades y el botón Continuar">
          <p>
            En el carrito podés cambiar las cantidades, editar o borrar. Si no llegás al mínimo, te dice cuánto falta. Tocá <b>Continuar</b>.
          </p>
        </ConCaptura>
        <ConCaptura foto="cliente-datos" alt="Datos del pedido: retiro o delivery, nombre, celular y forma de pago">
          <ol className="ay-pasos">
            <li>Elegí si lo retirás o te lo llevan.</li>
            <li>Dejá tu nombre y tu celular, por si el local necesita escribirte.</li>
            <li>Si es delivery, completá el barrio, la dirección y una referencia para que te encuentren fácil. Algunos locales cobran el envío según el barrio: elegís el tuyo y ves el costo.</li>
            <li>Si aparece “Ubicá tu casa acá”, tocalo y poné el pin en el mapa: sirve mucho si tu calle no tiene nombre.</li>
            <li>Elegí cómo pagás. En efectivo podés avisar con cuánto, para que lleven el cambio.</li>
            <li>Si tenés un cupón, escribilo y tocá Aplicar.</li>
            <li>
              Tocá <b>Confirmar pedido</b>.
            </li>
          </ol>
          <p>Tus datos quedan guardados en ese dispositivo para la próxima.</p>
        </ConCaptura>
      </>
    ),
  },
  {
    id: "seguir",
    titulo: "Seguilo y pagalo",
    contenido: (
      <ConCaptura foto="cliente-seguimiento" alt="Seguimiento del pedido con el código, el estado y los datos para transferir">
        <p>Al confirmar se abre el seguimiento, con un código corto. Se actualiza solo: dejalo abierto o guardá el link.</p>
        <p>El local te confirma en cuánto va a estar listo y vas viendo cada paso hasta que lo recibís.</p>
        <h3>Si pagás por transferencia</h3>
        <p>En el seguimiento están el alias y el total. Copiá el alias, transferí desde tu banco o billetera y listo: el local verifica el pago cuando le llega.</p>
        <h3>Si se abre WhatsApp</h3>
        <p>Algunos locales también lo reciben por ahí. El mensaje ya está escrito: solo tocá enviar. Si no se abrió, tocá el botón del seguimiento. Tu pedido entró igual, aunque no lo envíes.</p>
      </ConCaptura>
    ),
  },
  {
    id: "reparar",
    titulo: "Pedí una reparación",
    contenido: (
      <ConCaptura foto="cliente-reparar" alt="Pedido de reparación con el tipo de equipo, la marca y los arreglos con su precio">
        <p>En los locales con servicio técnico, tocá el botón para pedir una reparación en la portada.</p>
        <ol className="ay-pasos">
          <li>Elegí el equipo, la marca y el modelo.</li>
          <li>Marcá qué hay que arreglar. El presupuesto se suma solo. Si no sabés, elegí “No sé qué tiene” y te pasan el precio después de revisarlo.</li>
          <li>Contá qué le pasa, elegí cómo lo llevás y dejá tus datos.</li>
        </ol>
        <p>Si el local te manda un presupuesto, lo ves en el seguimiento de la reparación y ahí mismo lo aceptás o no. Antes de que respondas, no lo arreglan.</p>
        <Ojo>Nunca escribas ahí tu PIN ni tus contraseñas.</Ojo>
      </ConCaptura>
    ),
  },
  {
    id: "dudas",
    titulo: "Dudas comunes",
    contenido: (
      <dl className="ay-problemas">
        {[
          ["¿Puedo cambiar o cancelar un pedido?", "Desde la página, no. Escribile al local lo antes posible con el código de tu pedido."],
          ["¿Por qué me avisa que cambió un precio?", "El local lo actualizó mientras elegías. Te mostramos el precio nuevo y decidís si seguís."],
          ["¿Por qué un producto dice “Agotado”?", "Se terminó por hoy. No se puede agregar hasta que el local lo reponga."],
          ["Lo que va por peso, ¿sale exacto?", "Puede variar apenas al cortarlo. El local te confirma el total final."],
          ["Perdí el link de mi pedido", "Escribile al local con tu nombre y la hora en que pediste."],
        ].map(([duda, respuesta]) => (
          <div key={duda}>
            <dt>{duda}</dt>
            <dd>{respuesta}</dd>
          </div>
        ))}
      </dl>
    ),
  },
];

export default function AyudaClientes() {
  return <Guia parte="clientes" titulo="Cómo pedir" bajada="De elegir a recibirlo, en unos minutos y sin bajar ninguna aplicación." temas={TEMAS} />;
}
