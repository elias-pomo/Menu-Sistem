import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { metadatosDelSitio } from "@/componentes/sitio/metadatos";
import { ConCaptura, Guia, Ojo, type TemaGuia } from "@/componentes/ayuda/marco";

export const metadata: Metadata = metadatosDelSitio({
  ruta: "/ayuda",
  titulo: "Manual de uso · Ecovex Pedidos",
  descripcion: "Cómo recibir pedidos, cambiar el menú, avisar por WhatsApp y ver tus ventas con Ecovex Pedidos.",
});
export const viewport: Viewport = { themeColor: "#0e2b24" };

const TEMAS: TemaGuia[] = [
  {
    id: "primeros-pasos",
    titulo: "Primeros pasos",
    contenido: (
      <>
        <p>Hacé esto una sola vez, en este orden, y tu negocio queda listo para recibir pedidos.</p>
        <ol className="ay-pasos">
          <li>
            <b>Entrá al panel.</b> Tocá <Link href="/admin/ingresar">Ingresar</Link> y usá el email y la contraseña temporal que te pasamos.
          </li>
          <li>
            <b>Cambiá la contraseña.</b> En Ajustes, Mi contraseña. Necesita al menos 10 caracteres.
          </li>
          <li>
            <b>Completá los datos del local.</b> En Ajustes, Local: nombre, dirección, WhatsApp, logo y color.
          </li>
          <li>
            <b>Revisá los horarios.</b> Fuera de horario el menú se ve, pero no recibe pedidos.
          </li>
          <li>
            <b>Definí el envío y los pagos.</b> Costo de envío, pedido mínimo, efectivo y tu alias para transferencias.
          </li>
          <li>
            <b>Cargá el menú.</b> Producto por producto, o <a href="#importar">todo junto desde Excel</a>.
          </li>
          <li>
            <b>Activá los avisos</b> en el celular que va a estar en el local. Los pasos están en <a href="#avisos">Enterarte de cada pedido</a>.
          </li>
          <li>
            <b>Hacé un pedido de prueba.</b> En Ajustes, tocá “Ver el menú como cliente”, pedí algo y seguilo en el panel hasta entregarlo.
          </li>
          <li>
            <b>Compartí tu link.</b> Es la dirección que se abre con “Ver el menú como cliente”. Copiala en tu perfil de Instagram y en la respuesta automática de WhatsApp. En Ajustes, <b>Cartel QR</b>, imprimís un cartel para el mostrador.
          </li>
        </ol>
      </>
    ),
  },
  {
    id: "avisos",
    titulo: "Enterarte de cada pedido",
    contenido: (
      <ConCaptura foto="avisos" alto={480} alt="Pantalla de Pedidos con los botones Activar sonido, Activar avisos y Pausar, y un pedido nuevo">
        <p>Los pedidos aparecen solos en la pantalla Pedidos, sin recargar. Hay dos formas de que te avise, y conviene usar las dos.</p>
        <h3>Sonido, con el panel abierto</h3>
        <p>
          Cada vez que abrís el panel, tocá la pantalla una vez: el navegador no deja sonar una página hasta que la tocás. Mientras falte, vas a ver el botón <b>Activar sonido</b>.
        </p>
        <p>
          El sonido se repite cada 10 segundos hasta que confirmes el pedido o lo abras. En Ajustes, <b>Sonido y avisos</b>, elegís cuál suena (campana de cocina, timbre, alarma o pitidos), lo escuchás antes y podés sacar la repetición.
        </p>
        <h3>Avisos, con el celular guardado</h3>
        <p>
          Tocá <b>Activar avisos</b> y aceptá el permiso: te llega uno de muestra. En Ajustes, <b>Sonido y avisos</b>, podés mandarte otro o apagarlos.
        </p>
        <h3>Instalar el panel en el celular</h3>
        <ul>
          <li>
            <b>Android:</b> en Chrome, abrí el menú de los tres puntos y elegí “Agregar a la pantalla principal”.
          </li>
          <li>
            <b>iPhone:</b> tocá Compartir y después “Agregar a inicio”. Abrí el panel desde ese ícono y activá los avisos ahí: en iPhone solo funcionan con el panel instalado.
          </li>
        </ul>
        <h3>Ponerle otro sonido a los avisos</h3>
        <p>
          Los avisos usan el sonido de notificación del celular. En Android, con el panel instalado, podés darle uno propio para distinguirlo de WhatsApp y del resto:
        </p>
        <ol className="ay-pasos">
          <li>Mantené apretado el ícono del panel y tocá “Información de la app” (o la “i”).</li>
          <li>Entrá en “Notificaciones”.</li>
          <li>Tocá el nombre de la categoría de avisos, no la llave que la prende y la apaga.</li>
          <li>Tocá “Sonido” y elegí el que quieras.</li>
        </ol>
        <p>Los nombres cambian un poco según la marca del celular. En iPhone no se puede: siempre suena el del sistema.</p>
        <Ojo>Los avisos se activan en cada celular por separado. Si el local usa dos, hacelo en los dos.</Ojo>
      </ConCaptura>
    ),
  },
  {
    id: "atender",
    titulo: "Atender un pedido",
    contenido: (
      <>
        <ConCaptura foto="confirmar" alto={350} alt="Tarjeta de un pedido nuevo con la pregunta ¿En cuánto está listo? y los minutos para elegir">
          <p>Cada pedido es una tarjeta con lo que hay que preparar, a dónde va, cómo paga y un botón que lo lleva al paso siguiente. Tu cliente ve cada cambio en su celular.</p>
          <ol className="ay-pasos">
            <li>
              <b>Confirmar.</b> Elegí en cuántos minutos va a estar listo.
            </li>
            <li>
              <b>Empezar,</b> cuando entra a la cocina.
            </li>
            <li>
              <b>Listo,</b> cuando está terminado.
            </li>
            <li>
              <b>En camino,</b> si es delivery. Los que se retiran saltean este paso.
            </li>
            <li>
              <b>Entregado.</b> Pasa a “Terminados hoy” y suma en tus ventas.
            </li>
          </ol>
          <p>
            La etiqueta <b>Demorado</b> aparece cuando un pedido espera confirmación hace rato o pasó el tiempo que prometiste. Es solo un aviso para vos.
          </p>
        </ConCaptura>
        <ConCaptura foto="detalle" alt="Detalle de un pedido con los datos del cliente, los productos, el total y la casilla Cobrado">
          <h3>Ver el detalle, cobrar o cancelar</h3>
          <p>Tocá la tarjeta para ver el pedido completo, con el celular del cliente, las aclaraciones y el historial. También lo podés confirmar desde ahí.</p>
          <ul>
            <li>
              <b>Cobrado:</b> marcalo cuando recibís la plata. En las transferencias, primero fijate que haya llegado.
            </li>
            <li>
              <b>Rechazar o Cancelar:</b> está abajo de todo y pide un motivo. Tu cliente lo ve cancelado en su seguimiento.
            </li>
            <li>
              <b>Imprimir:</b> saca un ticket con los productos, la dirección y el total. No es un comprobante fiscal.
            </li>
          </ul>
          <h3>Cargar un pedido vos</h3>
          <p>
            Si alguien te pide por WhatsApp, por teléfono o en el mostrador, tocá <b>Nuevo pedido</b>. Elegís los productos, completás lo que sepas del cliente y entra ya confirmado, con su comanda. Descuenta stock y suma en tus ventas como cualquier otro. Si cargás el celular, después podés mandarle el seguimiento por WhatsApp.
          </p>
          <h3>Imprimir la comanda sola</h3>
          <p>
            En Ajustes, <b>Impresora</b>, elegís la impresora de comandas y activás que imprima al confirmar cada pedido.
          </p>
          <ul>
            <li>
              <b>En Android o en la compu con Chrome,</b> imprime directo por Bluetooth, sin preguntar. Sirve con impresoras de 58 y 80 mm compatibles con ESC/POS. Primero vinculala desde los ajustes de Bluetooth.
            </li>
            <li>
              <b>En iPhone</b> no se puede imprimir directo: se abre la ventana de impresión y confirmás cada vez.
            </li>
            <li>El panel tiene que estar abierto en Pedidos. Activalo en un solo dispositivo, para que la comanda no salga repetida.</li>
          </ul>
          <Ojo>Si se corta internet, el panel te muestra lo último que tenía y bloquea los botones hasta que vuelve la conexión.</Ojo>
        </ConCaptura>
      </>
    ),
  },
  {
    id: "whatsapp",
    titulo: "Avisar por WhatsApp",
    contenido: (
      <ConCaptura foto="whatsapp" alto={350} alt="Tarjeta de un pedido confirmado con el botón WhatsApp">
        <p>
          Desde que confirmás un pedido, la tarjeta tiene un botón <b>WhatsApp</b>. Abre el chat del cliente con el mensaje ya escrito para ese momento: confirmado, en preparación, listo, en camino, entregado o cancelado. Mientras el pedido está en curso, suma el link para seguirlo.
        </p>
        <p>
          El mensaje no sale solo: <b>tenés que tocar enviar</b>. Si el pago es por transferencia, al confirmar incluye tu alias y el total.
        </p>
        <h3>Recibir también los pedidos por WhatsApp</h3>
        <p>En Ajustes, Datos del local, activá “Recibir los pedidos también por WhatsApp”. Cuando tu cliente confirma, se le abre WhatsApp con el pedido escrito y solo tiene que tocar enviar. Aunque no lo envíe, en el panel te llega igual.</p>
      </ConCaptura>
    ),
  },
  {
    id: "pausar",
    titulo: "Pausar los pedidos",
    contenido: (
      <ConCaptura foto="pausa" alto={420} alt="Formulario para pausar los pedidos, con un mensaje opcional para los clientes">
        <p>Si la cocina no da más o te quedaste sin internet firme, frená los pedidos nuevos sin cerrar el local.</p>
        <ol className="ay-pasos">
          <li>
            En Pedidos, tocá <b>Pausar</b>.
          </li>
          <li>Si querés, escribí un mensaje. Lo ven quienes entren al menú.</li>
          <li>
            Tocá <b>Pausar ahora</b>. Los pedidos que ya tenías siguen igual.
          </li>
          <li>
            Cuando puedas, tocá <b>Reanudar pedidos</b>.
          </li>
        </ol>
        <Ojo>La pausa no termina sola: el menú queda frenado hasta que toques Reanudar.</Ojo>
      </ConCaptura>
    ),
  },
  {
    id: "menu",
    titulo: "Cambiar el menú",
    contenido: (
      <>
        <ConCaptura foto="menu" alto={690} alt="Pantalla Menú del panel con las categorías, los productos y la casilla Agotado">
          <p>Lo que cambiás en Menú queda publicado al momento. Tocá una categoría para ver sus productos, o buscá por nombre.</p>
          <h3>Agotado u oculto</h3>
          <ul>
            <li>
              <b>Agotado:</b> se sigue viendo, pero no se puede pedir. Para lo que se terminó hoy.
            </li>
            <li>
              <b>Ocultar</b> (el ojo): desaparece del menú. Para lo que no vas a ofrecer por un tiempo.
            </li>
          </ul>
          <p>Las flechas cambian el orden y el lápiz abre el producto para editarlo. Las categorías tienen los mismos botones.</p>
        </ConCaptura>
        <ConCaptura foto="producto" alt="Formulario Nuevo producto con nombre, categoría, precio, forma de venta y descripción">
          <h3>Agregar un producto</h3>
          <ol className="ay-pasos">
            <li>
              Tocá <b>Producto</b>, arriba en Menú.
            </li>
            <li>Poné el nombre, la categoría y el precio.</li>
            <li>Elegí si se vende por unidad o por peso. Por peso, cargás el precio del kilo y el cliente elige de a 50 g.</li>
            <li>Sumá una foto y una descripción. Son opcionales, pero ayudan a elegir.</li>
            <li>Guardá.</li>
          </ol>
        </ConCaptura>
        <div>
          <h3>Controlar el stock</h3>
          <p>
            Es opcional y se activa en cada producto, con <b>Controlar el stock</b>. Cargás cuántos quedan y cada pedido los descuenta solo. Cuando queda poco, tu cliente lo ve y en Menú aparece el aviso “Para reponer”. Al llegar a cero, se muestra agotado.
          </p>
          <ul>
            <li>
              <b>Para corregirlo o reponer,</b> tocá el número al lado del producto, en Menú. También lo puede hacer el personal.
            </li>
            <li>
              <b>Si cancelás un pedido,</b> lo que había descontado vuelve.
            </li>
            <li>
              <b>Lo que vendés en el mostrador</b> no se descuenta solo: ajustá el número a mano.
            </li>
          </ul>
        </div>
        <ConCaptura foto="opciones" alt="Edición de un grupo de opciones, con mínimo, máximo y la lista de opciones">
          <h3>Tamaños, agregados y variantes</h3>
          <p>
            Se cargan en <b>Opciones</b>, dentro de Menú, como grupos. Un mismo grupo sirve para varios productos: si cambiás un precio, cambia en todos.
          </p>
          <ul>
            <li>
              <b>Obligatorio, uno solo</b> (el tamaño): mínimo 1 y máximo 1.
            </li>
            <li>
              <b>Opcional, hasta tres</b> (agregados): mínimo 0 y máximo 3.
            </li>
            <li>
              <b>Para sacar</b> (sin cebolla): elegí el tipo “Para sacar”.
            </li>
          </ul>
          <p>Después abrí cada producto y marcá los grupos que lleva.</p>
        </ConCaptura>
      </>
    ),
  },
  {
    id: "importar",
    titulo: "Cargar o actualizar desde Excel",
    contenido: (
      <ConCaptura foto="importar" alto={690} alt="Pantalla Importar productos, para subir un Excel o pegar la lista">
        <p>Sirve para cargar todo el menú de una vez y para aumentar precios sin entrar producto por producto.</p>
        <h3>La primera carga</h3>
        <ol className="ay-pasos">
          <li>
            En Menú, tocá <b>Importar</b> y bajá la plantilla de ejemplo.
          </li>
          <li>
            Completala. Hacen falta las columnas <b>Producto</b> y <b>Precio</b>. También podés usar Categoría, Código, Se vende, Descripción y Stock.
          </li>
          <li>Subí el archivo. Vas a ver qué se crea y qué cambia.</li>
          <li>Si está bien, guardá.</li>
        </ol>
        <h3>Aumentar precios</h3>
        <p>
          Tocá <b>Descargar catálogo</b>, cambiá los precios en Excel y volvé a subir el mismo archivo. Lo que no esté en la planilla queda como está.
        </p>
      </ConCaptura>
    ),
  },
  {
    id: "ajustes",
    titulo: "Horarios, envío, pagos y aspecto",
    contenido: (
      <>
        <ConCaptura foto="horarios" alto={725} alt="Horarios del local, con una franja por día y el botón Agregar otro turno">
          <h3>Horarios</h3>
          <p>
            Cada día puede tener más de un turno: tocá <b>Agregar otro turno</b> para mediodía y noche. Si cerrás después de las 12, poné la hora tal cual: de 20:00 a 01:00 termina al día siguiente.
          </p>
          <p>Un día sin horarios figura cerrado. Para un feriado, sacá el turno o pausá los pedidos.</p>
        </ConCaptura>
        <ConCaptura foto="envio" alto={725} alt="Envío y pagos, con delivery, costo de envío, pedido mínimo y medios de pago">
          <h3>Envío y pagos</h3>
          <p>Esta parte la cambia solo el dueño.</p>
          <ul>
            <li>
              <b>Casa en el mapa:</b> en Ajustes, Local, tocá “Marcar el local en el mapa”. Desde ahí, en los envíos tu cliente puede poner un pin en su casa. Lo abrís desde el pedido con “Ver en el mapa”, y “Mandar al delivery” prepara un WhatsApp con la dirección, el pin y lo que hay que cobrar.
            </li>
            <li>
              <b>Costo de envío:</b> puede ser el mismo para todos o según el barrio. Si cargás barrios, tu cliente elige el suyo de la lista y ve el costo exacto; a los que no estén, no se les puede enviar.
            </li>
            <li>
              <b>Pedido mínimo:</b> no cuenta el envío. El carrito le muestra al cliente cuánto le falta.
            </li>
            <li>
              <b>Transferencia:</b> tu cliente ve el alias en el seguimiento, después de pedir. La plata va directo a tu cuenta.
            </li>
            <li>
              <b>Confirmar automáticamente:</b> los pedidos entran aceptados. Usalo solo si siempre hay alguien mirando el panel.
            </li>
          </ul>
        </ConCaptura>
        <ConCaptura foto="estilos" alto={725} alt="Selector del estilo del menú con sus miniaturas">
          <h3>Aspecto del menú</h3>
          <p>En Datos del local elegís el estilo, el color y el logo. Cada estilo dice para qué tipo de negocio va mejor, y podés cambiarlo cuando quieras sin volver a cargar nada.</p>
        </ConCaptura>
      </>
    ),
  },
  {
    id: "cupones",
    titulo: "Dar un descuento",
    contenido: (
      <>
        <p>
          En Ajustes, <b>Cupones</b>, creás un código que tu cliente escribe al confirmar el pedido. Sirve para la primera compra, para un día flojo o para quienes te siguen en Instagram.
        </p>
        <ul>
          <li>
            <b>Descuento:</b> un porcentaje o un importe fijo. Se resta de los productos, no del envío.
          </li>
          <li>
            <b>Límites, si querés:</b> compra mínima, cantidad de usos, último día y uno por persona, que se controla por el número de celular.
          </li>
          <li>
            <b>Para frenarlo,</b> tocá el ojo. Los pedidos que ya lo usaron no cambian.
          </li>
        </ul>
        <p>Si cancelás un pedido, el cupón recupera ese uso.</p>
      </>
    ),
  },
  {
    id: "metricas",
    titulo: "Ver cómo te fue",
    contenido: (
      <ConCaptura foto="metricas" alto={725} alt="Métricas con pedidos recibidos, ventas completadas, ticket promedio y productos más pedidos">
        <p>En Métricas elegís un período, de hoy a un año, y ves pedidos, ventas, productos más pedidos y horas de mayor demanda.</p>
        <ul>
          <li>
            <b>Ventas completadas:</b> solo lo entregado.
          </li>
          <li>
            <b>Importe de pedidos:</b> todo menos lo cancelado, aunque todavía no se haya entregado.
          </li>
          <li>
            <b>Cobrado:</b> lo que marcaste como cobrado.
          </li>
          <li>
            <b>Ticket promedio:</b> cuánto gasta en promedio cada pedido entregado.
          </li>
        </ul>
        <Ojo>Son ventas, no ganancia: el sistema no conoce tus costos.</Ojo>
      </ConCaptura>
    ),
  },
  {
    id: "equipo",
    titulo: "Sumar a tu equipo",
    contenido: (
      <>
        <ConCaptura foto="usuarios" alto={640} alt="Usuarios del local con su rol y el botón Nuevo usuario">
          <p>Cada persona entra con su propio usuario, así podés quitarle el acceso sin cambiarle la contraseña al resto.</p>
          <ol className="ay-pasos">
            <li>
              En Ajustes, Usuarios, tocá <b>Nuevo usuario</b>.
            </li>
            <li>Poné el nombre, el email y el rol.</li>
            <li>Copiá la contraseña temporal y pasásela. Se muestra una sola vez.</li>
          </ol>
          <p>
            Si alguien se olvida la contraseña, la llave le genera una nueva. Si deja de trabajar con vos, tocá <b>Desactivar</b>: se le cierra la sesión en el momento.
          </p>
        </ConCaptura>
        <div className="ay-tabla">
          <table>
            <caption>Qué puede hacer cada rol</caption>
            <thead>
              <tr>
                <th scope="col">Tarea</th>
                <th scope="col">Personal</th>
                <th scope="col">Encargado</th>
                <th scope="col">Dueño</th>
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ["Atender, cobrar y cancelar pedidos", 1],
                  ["Marcar agotados, ajustar stock y pausar", 1],
                  ["Cambiar el menú y los precios", 2],
                  ["Datos del local, horarios y cupones", 2],
                  ["Ver métricas", 2],
                  ["Envío y medios de pago", 3],
                  ["Usuarios e historial de cambios", 3],
                ] as const
              ).map(([tarea, desde]) => (
                <tr key={tarea}>
                  <th scope="row">{tarea}</th>
                  {[1, 2, 3].map((rol) => (
                    <td key={rol}>{rol >= desde ? "Sí" : <span>No</span>}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    ),
  },
  {
    id: "taller",
    titulo: "Servicio técnico",
    contenido: (
      <ConCaptura foto="taller" alt="Pantalla Taller con una reparación nueva y el botón Recibí el equipo">
        <p>Para negocios que reparan equipos. Se activa en Ajustes, Datos del local, con “Ofrecer servicio técnico”, y suma la sección Taller al panel.</p>
        <ol className="ay-pasos">
          <li>
            En Taller, <b>Trabajos y precios</b>, cargá los arreglos que hacés. Es la lista que ve el cliente.
          </li>
          <li>Cuando alguien pide una reparación, aparece en Nuevas con el equipo, la falla y el presupuesto.</li>
          <li>Avanzala con el botón en cada paso: equipo recibido, en reparación, lista y entregada.</li>
        </ol>
        <h3>Mandar un presupuesto</h3>
        <p>
          Si el cliente no sabe qué tiene el equipo, o al revisarlo aparece otra falla, tocá <b>Mandar presupuesto</b> con el equipo ya recibido. Cargá todos los trabajos con su precio, guardá y avisale con el botón de WhatsApp: el mensaje lleva el link para aceptarlo o no.
        </p>
        <p>
          Hasta que responda, la reparación no avanza. Si te contesta de otra forma, marcalo vos con <b>Lo aceptó</b> o <b>No lo aceptó</b>.
        </p>
        <h3>Diagnóstico y garantía</h3>
        <p>En Ajustes, Datos del local, podés poner un costo de diagnóstico, que se cobra solo si el cliente no acepta el presupuesto, y los días de garantía. La garantía corre desde que marcás la entrega y el cliente ve la fecha en su seguimiento.</p>
        <Ojo>Las reparaciones no se pueden volver un paso atrás. Fijate antes de tocar el botón.</Ojo>
      </ConCaptura>
    ),
  },
  {
    id: "problemas",
    titulo: "Si algo no anda",
    contenido: (
      <dl className="ay-problemas">
        {[
          ["No suena cuando entra un pedido", "Tocá Activar sonido: hay que hacerlo cada vez que abrís el panel. Revisá también el volumen y que el celular no esté en silencio."],
          ["No me llegan los avisos", "Tocá Probar aviso. Si no aparece, revisá en los ajustes del celular que las notificaciones estén permitidas. Si sigue igual, desactivá los avisos y volvé a activarlos."],
          ["El botón dice “Avisos bloqueados”", "En algún momento se rechazó el permiso. Habilitá las notificaciones para este sitio en la configuración del navegador y recargá el panel."],
          ["Mis clientes no pueden pedir", "Fijate en este orden: que los pedidos no estén pausados, que el horario de hoy esté cargado y que el carrito llegue al pedido mínimo."],
          ["Un producto no aparece en el menú", "Mirá si está oculto (el ojo tachado) o si lo está su categoría."],
          ["Me olvidé la contraseña", "Pedile al dueño que te genere una nueva en Ajustes, Usuarios. Si el dueño sos vos, escribinos."],
          ["Cancelé un pedido por error", "No se puede recuperar. Escribile al cliente y pedile que lo haga de nuevo."],
        ].map(([problema, solucion]) => (
          <div key={problema}>
            <dt>{problema}</dt>
            <dd>{solucion}</dd>
          </div>
        ))}
      </dl>
    ),
  },
];

export default function Ayuda() {
  return <Guia parte="negocio" titulo="Manual de uso" bajada="Cómo hacer cada cosa en el panel, con las pantallas que vas a ver." temas={TEMAS} />;
}
