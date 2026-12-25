/** Una página por rubro en /menu-digital/…. Cada una cuenta lo que el sistema hace para ese negocio: nada que no exista. */
export type Rubro = {
  ruta: string;
  nombre: string;
  titulo: string;
  descripcion: string;
  h1: string;
  bajada: string;
  foto: string;
  demo: { slug: string; nombre: string };
  puntos: readonly { titulo: string; texto: string }[];
  preguntas: readonly (readonly [string, string])[];
};

const COMISION = ["¿Cobran comisión por pedido?", "No. Pagás $ 30.000 por mes, con el primer mes gratis, y los pedidos son todos tuyos. La plata va directo a vos, en efectivo o por transferencia."] as const;

export const RUBROS: readonly Rubro[] = [
  {
    ruta: "pizzerias",
    nombre: "Pizzerías",
    titulo: "Menú digital y pedidos online para pizzerías · Ecovex Pedidos",
    descripcion: "Tus clientes arman la pizza desde el celular: tamaño, media y media y adicionales con el total ya sumado. Sin comisión por pedido y con el primer mes gratis.",
    h1: "Menú digital para pizzerías",
    bajada: "Tamaño, media y media, adicionales y sin aceitunas. El cliente lo elige desde el celular y a vos te llega escrito y con el total sumado.",
    foto: "pizzeria",
    demo: { slug: "demo-pizzeria", nombre: "Pizzería La Fugazza" },
    puntos: [
      { titulo: "Media y media sin confusiones", texto: "El cliente elige los dos gustos de tu lista y no puede seguir si le falta uno. Se terminó el “¿de qué era la otra mitad?”." },
      { titulo: "Cada tamaño con su precio", texto: "Mediana, grande o familiar: cargás la diferencia una vez y el total se calcula solo, también con el queso extra." },
      { titulo: "El viernes a la noche, en orden", texto: "Los pedidos entran a una pantalla con sonido. Confirmás con los minutos de demora y el cliente ve en qué anda el suyo sin llamarte." },
      { titulo: "Abierto pasada la medianoche", texto: "Cargás el horario de cada día, aunque cierres a las dos. Fuera de hora el menú se ve igual y avisa cuándo abrís." },
      { titulo: "Se terminó la muzza", texto: "Marcás un producto como agotado con un toque y deja de poder pedirse. Si el horno no da más, pausás los pedidos." },
    ],
    preguntas: [
      ["¿Puedo ofrecer promos de dos pizzas?", "Sí. Cargás la promo como un producto con su precio y le ponés las opciones para que el cliente elija los gustos."],
      ["¿Puedo pedir un mínimo para el delivery?", "Sí. Definís el mínimo y el costo de envío, que puede ser uno solo o según el barrio, y el cliente los ve antes de confirmar."],
      COMISION,
    ],
  },
  {
    ruta: "hamburgueserias",
    nombre: "Hamburgueserías",
    titulo: "Menú digital y pedidos online para hamburgueserías · Ecovex Pedidos",
    descripcion: "Menú online para tu hamburguesería: extras, combos y “sin cebolla” ya escritos en el pedido, delivery y seguimiento. Sin comisión y con el primer mes gratis.",
    h1: "Menú digital para hamburgueserías",
    bajada: "Medallón extra, sin cebolla, papas grandes. Cada pedido llega con todos los detalles, listo para la plancha.",
    foto: "hawkens",
    demo: { slug: "hawkens-food", nombre: "Hawken’s Food" },
    puntos: [
      { titulo: "Los “sin” y los “con”, bien escritos", texto: "El cliente marca qué sacar y qué sumar. En la cocina se lee clarito, sin interpretar un audio." },
      { titulo: "Los extras se ofrecen solos", texto: "Al abrir cada hamburguesa aparecen el medallón extra, el cheddar o la panceta, con su precio al lado." },
      { titulo: "Una marca que se reconoce", texto: "Tu logo, tu color y un estilo con carácter. El link es tuyo: va en Instagram, en la bolsa y en el mostrador." },
      { titulo: "La hora pico, bajo control", texto: "Ves los pedidos por estado y cuáles vienen demorados. Si se llena la plancha, pausás con un toque y avisás cuándo volvés." },
      { titulo: "Sabés qué hamburguesa vende más", texto: "El panel te muestra los productos más pedidos, las horas fuertes y las ventas de cada período." },
    ],
    preguntas: [
      ["¿Puedo cargar combos?", "Sí. El combo es un producto con su precio y las opciones que quieras: qué bebida, qué papas, qué salsa."],
      ["¿El cliente sabe cuándo sale su pedido?", "Sí. Al confirmar le ponés los minutos estimados y sigue el estado desde su celular."],
      COMISION,
    ],
  },
  {
    ruta: "cafeterias",
    nombre: "Cafeterías y panaderías",
    titulo: "Menú digital para cafeterías y panaderías · Ecovex Pedidos",
    descripcion: "Menú online para cafeterías, panaderías y pastelerías: tamaños, tipo de leche, docenas surtidas y retiro en el local. Con el primer mes gratis.",
    h1: "Menú digital para cafeterías",
    bajada: "El café con la leche que le gusta, la docena surtida y la torta entera. Tu cliente lo pide desde el celular y pasa a buscarlo.",
    foto: "cafe",
    demo: { slug: "demo-cafe", nombre: "Café Alma" },
    puntos: [
      { titulo: "Cada café a su manera", texto: "Tamaño, leche de almendras, un shot extra: el cliente lo arma y ve cuánto suma cada cosa." },
      { titulo: "Docenas y surtidos", texto: "Ponés cuántas variedades se pueden elegir y el sistema las hace respetar. Vos recibís la lista armada." },
      { titulo: "Pedir antes y pasar a retirar", texto: "El que sale apurado pide desde la oficina, vos le ponés los minutos y lo encuentra listo." },
      { titulo: "Lo que salió del horno hoy", texto: "Si se terminaron las medialunas las marcás agotadas, y mañana las volvés a activar. No hay que reimprimir nada." },
      { titulo: "Horario cortado o corrido", texto: "Mañana y tarde, o solo la mañana del domingo. El menú le dice al cliente si estás abierto y hasta qué hora." },
    ],
    preguntas: [
      ["¿Sirve si no hago envíos?", "Sí. Apagás el delivery y el cliente solo puede pedir para retirar en el local."],
      ["¿Puedo usarlo como carta en las mesas?", "Sí. Desde el panel imprimís un cartel con el código QR de tu menú. Los pedidos son para retirar o para delivery, no por mesa."],
      COMISION,
    ],
  },
  {
    ruta: "restaurantes",
    nombre: "Restaurantes y rotiserías",
    titulo: "Menú digital y pedidos online para restaurantes · Ecovex Pedidos",
    descripcion: "Carta digital con pedidos para restaurantes, rotiserías y viandas: guarniciones, punto de la carne, doble turno y delivery propio. Sin comisión por pedido.",
    h1: "Menú digital para restaurantes",
    bajada: "Tu carta completa en un link, con la guarnición, el punto de la carne y la salsa. Para retirar o para tu propio delivery.",
    foto: "resto",
    demo: { slug: "demo-resto", nombre: "Restó Los Arrayanes" },
    puntos: [
      { titulo: "El plato sale como lo pidieron", texto: "Jugoso, con puré y sin sal. Las opciones obligatorias no se pueden saltear, así que no hay que llamar para preguntar." },
      { titulo: "Mediodía y noche", texto: "Cargás los dos turnos de cada día, con el lunes cerrado si hace falta. Entre turno y turno el menú avisa cuándo abrís." },
      { titulo: "Precios al día en un minuto", texto: "Cambiás uno desde el celular o subís la lista completa desde Excel, con una revisión antes de guardar." },
      { titulo: "Tu equipo, con permisos", texto: "Quien atiende recibe pedidos y marca agotados. Los precios y los ajustes quedan para el encargado y el dueño." },
      { titulo: "Tus clientes siguen siendo tuyos", texto: "El pedido llega con nombre, celular y dirección, y le escribís por WhatsApp con el mensaje ya redactado." },
    ],
    preguntas: [
      ["¿Reemplaza a las aplicaciones de delivery?", "Es otro canal, propio y sin comisión por pedido. El reparto lo hacés vos o tu cadete: el sistema no pone repartidores."],
      ["¿Puedo sacar el menú del día?", "Sí. Lo mostrás o lo ocultás con un toque, y le cambiás el plato y el precio cuando quieras."],
      COMISION,
    ],
  },
  {
    ruta: "minimarkets",
    nombre: "Minimarkets y almacenes",
    titulo: "Catálogo online con pedidos para minimarkets y almacenes · Ecovex Pedidos",
    descripcion: "Subí tu lista de productos desde Excel y recibí pedidos por la web y por WhatsApp. Con buscador, venta por peso y envío a domicilio. Primer mes gratis.",
    h1: "Catálogo online para minimarkets",
    bajada: "Tus góndolas en el celular del vecino: busca, suma fiambre por gramo y te manda el pedido completo.",
    foto: "ada",
    demo: { slug: "demo-ada", nombre: "Supercito Ada" },
    puntos: [
      { titulo: "Subís la lista, no cargás uno por uno", texto: "Importás el Excel con nombre, precio, categoría y código. Cuando aumentan los precios subís la lista de nuevo y se actualizan solos." },
      { titulo: "Fiambre y queso por peso", texto: "El cliente elige 150 o 300 gramos y ve cuánto le sale. El total se calcula con tu precio por kilo." },
      { titulo: "Un buscador que encuentra", texto: "Con cientos de productos nadie baja hasta el final. Escribe “yerba” y suma las que quiere desde la misma lista." },
      { titulo: "También por WhatsApp", texto: "Si lo activás, el cliente te manda el detalle del pedido a tu WhatsApp con un toque, además de entrar al panel." },
      { titulo: "Envío en el barrio", texto: "Barrio, manzana y casa, y una referencia para ubicarse. Ponés el costo de envío, igual para todos o por barrio, y el mínimo." },
    ],
    preguntas: [
      ["¿Cuántos productos puedo tener?", "Está pensado para catálogos de unos 500 productos. Si tenés más, escribinos y lo vemos."],
      ["¿Lleva el stock?", "Sí, en los productos que elijas. Cada pedido descuenta, el cliente ve cuando quedan pocos y al llegar a cero se muestra agotado. Lo que vendés en el mostrador lo ajustás vos."],
      COMISION,
    ],
  },
  {
    ruta: "servicio-tecnico",
    nombre: "Servicio técnico de celulares",
    titulo: "Sistema para servicio técnico de celulares · Ecovex Pedidos",
    descripcion: "Catálogo de accesorios y pedidos de reparación online para tu local de celulares: precios de cada arreglo, taller por estados y seguimiento para el cliente.",
    h1: "Sistema para servicio técnico de celulares",
    bajada: "Vendés fundas y cargadores, y también recibís reparaciones. El cliente elige el arreglo, ve el precio y sigue su equipo desde el celular.",
    foto: "celulares",
    demo: { slug: "demo-celulares", nombre: "Niko Celu" },
    puntos: [
      { titulo: "Los arreglos, con su precio", texto: "Cambio de pantalla, batería o pin de carga. El cliente marca lo que necesita y el presupuesto se suma solo." },
      { titulo: "“No sé qué tiene” también vale", texto: "Si no sabe cuál es la falla, la describe con sus palabras. Vos revisás el equipo, le mandás el presupuesto y lo acepta desde su celular." },
      { titulo: "Un taller ordenado", texto: "Recibido, en reparación, listo y entregado. Cada equipo tiene su código, y sabés cuál falta terminar." },
      { titulo: "“¿Ya está mi celular?”", texto: "El cliente mira el estado en su link de seguimiento, y vos le avisás por WhatsApp con el mensaje ya escrito." },
      { titulo: "Accesorios en el mismo lugar", texto: "Un catálogo con fundas, vidrios y cargadores, para retirar o con envío." },
    ],
    preguntas: [
      ["¿Puedo recibir pedidos de reparación con el local cerrado?", "Sí. Las reparaciones se pueden pedir a cualquier hora y las ves cuando abrís."],
      ["¿Puedo cobrar el diagnóstico y dar garantía?", "Sí. Ponés el costo de la revisión, que se cobra solo si el cliente no acepta el arreglo, y los días de garantía. El cliente ve hasta qué fecha la tiene."],
      ["¿Puedo retirar el equipo por la casa del cliente?", "Sí. Si tenés activado el envío, el cliente puede pedir que pases a buscarlo."],
      COMISION,
    ],
  },
];
