@AGENTS.md

# Pedidos para casas de comida — contexto para Claude

Plataforma multi-negocio de menú digital, pedidos y panel para casas de comida de barrio. Cada negocio se
identifica por su `slug` (`/{slug}`).

- Plan funcional y técnico, reglas de negocio y modelo de datos: [docs/PLAN.md](docs/PLAN.md). Es la fuente de verdad.
- Decisiones aprobadas: [docs/adr/](docs/adr/) (ADR-001 a ADR-010, todas la opción A del plan).
- Setup local y scripts: [README.md](README.md).

## Cómo trabajar con el usuario

- Desarrollador freelance en Argentina. Hablarle en **español rioplatense (voseo)**.
- Proponer antes de programar cambios grandes; los chicos, directo.
- Commits en español, solo cuando lo pide. El push a `main` va a desplegar producción.
- Textos de la app en español de Argentina, con voseo ("Elegí", "Confirmá").

## Estado (22/10/2026)

- Fases 1 a 3 hechas: docs y ADRs, proyecto base con CI, esquema y migración, seed, módulos de dinero,
  teléfono, cálculo de pedidos, estados, autenticación, permisos y auditoría, con tests.
- Fase 0 (entrevistas, local piloto, consulta legal) pendiente: la hace el usuario. Guion en `docs/fase-0/`.
- Fase 4 hecha (se adelantó a la 6a porque el menú del piloto ya estaba cargado): menú público `/{slug}`, hoja de
  producto, carrito `/{slug}/carrito` en localStorage y `GET /api/v1/public/{slug}/menu`. El botón "Continuar" del
  carrito queda deshabilitado hasta la Fase 5 (crear pedidos).
- Fase 6a hecha: panel en `/admin` (ingreso en `/admin/ingresar`, `proxy.ts` hace el chequeo optimista), menú del
  panel con agotado/visible en un toque (STAFF) y CRUD de categorías, productos y grupos de opciones (MANAGER),
  con auditoría, `menu_version` y `revalidateTag(etiquetaMenu(slug), { expire: 0 })`. Servicio en `modulos/menu/admin.ts`.
  Fotos: `POST /api/v1/admin/uploads/image` (tipo por contenido, ≤ 5 MB) a Vercel Blob (store **público**); en Vercel autentica con `BLOB_STORE_ID` + OIDC, en local sirve `BLOB_READ_WRITE_TOKEN`.
  Las opciones quitadas de un grupo se archivan (`option.archived_at`).
- Fase 5a hecha: `/{slug}/confirmar` (datos y pago; recuerda nombre, celular y dirección en el dispositivo),
  `POST /api/v1/public/{slug}/orders` (`modulos/pedidos/publico.ts`: idempotencia por `clientRequestId`, horario,
  límites RN-17, cálculo fresco, código corto con reintento), seguimiento `/{slug}/pedido/{token}` (cada 15 s, sin
  teléfono ni dirección) y panel de pedidos en `/admin` (`use-pedidos.ts`: polling 5/10 s con cursor `since`, sonido
  con "Activar sonido", contador en el título, demorados, confirmar con minutos, cancelar con motivo, cobrado).
  El cliente no puede cancelar (decisión diferida del plan).
- Fase 5b hecha: PWA del panel (manifest en `/panel.webmanifest`, fuera de `/admin` para que se lea sin cookie, y
  enlazado solo desde `src/app/admin/layout.tsx`; íconos en `public/panel/`) y push con `web-push`
  (`modulos/notificaciones`). Service worker `public/sw.js` con scope `/admin` (sin barra: con `/admin/` la pantalla de pedidos quedaba afuera), sin caché. El aviso sale con
  `after()` en `POST /orders`; las suscripciones 404/410 se borran; al salir del panel se da de baja el navegador.
  Claves `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (sensible) y `VAPID_SUBJECT` en `.env` y en Vercel (Production y
  Preview). Sin claves, el botón "Activar avisos" no aparece. En iPhone el push solo anda con la PWA instalada.
  "Probar aviso" (`POST /admin/push/test`) se lo manda al propio usuario; cada envío deja `push_enviado` en los logs.
- Fase 6b hecha: Ajustes en `/admin/ajustes` (Local, Usuarios, Historial, Mi contraseña).
  `modulos/ajustes`: `GET/PATCH /admin/settings` por secciones (`datos` y `horarios` MANAGER, `envioYPagos` OWNER;
  si una sección no está permitida no se guarda ninguna) y `POST /admin/settings/pause` (STAFF, botón en Pedidos).
  Todo cambio invalida `etiquetaMenu(slug)`. `modulos/usuarios`: alta con contraseña temporal que se muestra una
  sola vez, cambio de rol, desactivar (cierra sesiones y borra push) y contraseña nueva; RN-20 se verifica dentro de
  la transacción (`LAST_OWNER`). Historial en `auditoria/historial.ts` (textos en castellano, sin `auth.login`).
  El personal ve Ajustes en solo lectura y puede cambiar su contraseña.
- Fase 7 hecha: WhatsApp con enlaces `wa.me` (`modulos/whatsapp`, archivo puro que usa el panel; no importa
  `lib/telefono` para no cargar libphonenumber en el navegador). Mensaje por estado (6 estados; pendiente no lleva)
  con link de seguimiento; el botón dice "Mensaje preparado", nunca "enviado", y `POST /admin/orders/{id}/whatsapp`
  deja `order.whatsapp_opened` en la auditoría (se ve en el detalle del pedido, no en el Historial). Métricas en
  `/admin/metricas` (MANAGER) con `GET /admin/metrics?from=&to=` (`modulos/metricas`): por `business_date` y estado
  actual, hasta 366 días, tiempo de preparación solo con 10 o más entregados, nunca "ganancia". En el celular, el
  encargado y el dueño ven Métricas en la barra y "Ver menú" pasa a Ajustes.
- Fase 8 (QA y seguridad): informe en `docs/fase-8/informe.md`. CSP sin nonce en `next.config.ts` (el nonce rompería
  el prerender parcial); cualquier origen nuevo de scripts, imágenes o conexiones hay que agregarlo ahí. Fotos del menú
  con `next/image` (`remotePatterns` del Blob). `tests/e2e/calidad.spec.ts` (axe + violaciones de CSP) y
  `tests/e2e/ataques.spec.ts` (T1 a T5). Nada de zod en componentes del navegador: Zod prueba `new Function` y la CSP lo
  reporta (por eso `pedidos/motivos.ts`). `overrides` en `package.json` fuerza el zod del proyecto en `@vercel/cli-config`.
- `manejar()` (`lib/http.ts`) llama a `connection()` fuera del try: si no, la señal de prerender de Next se
  registraba como error 500 en el build.
- Formularios del panel: `method="post"` y botón deshabilitado hasta hidratar (`useHidratado`), para que un envío
  nativo nunca ponga datos (ni la contraseña) en la URL.
- PGlite admite una sola conexión: no correr `npm test` con `npm run dev` abierto (da "Connection terminated").
- Menú público: `obtenerMenuPublico` (`modulos/menu/publico.ts`) con `"use cache"` y la etiqueta `etiquetaMenu(slug)`;
  todo cambio de menú tiene que llamar a `revalidateTag(etiquetaMenu(slug))`. Abierto/cerrado se calcula en el navegador
  (`useAhora`, sin diferencias de hidratación); el servidor valida al confirmar.
- e2e: `npm run test:e2e` compila y levanta el build de producción (`next build && next start`) contra la base local,
  porque el Fast Refresh de `next dev` recarga páginas en medio de las pruebas. Usa el seed y el piloto; fija la hora
  del navegador con `page.clock` (el servidor usa la hora real: `pedido.spec.ts` abre la-esquina todo el día y después
  restaura sus horarios). Después de los e2e, PGlite a veces queda cortando conexiones ("Server has closed the
  connection"): `npx prisma dev stop menu-local` y volver a levantarla con `npm run db:dev`.
- Estilos del menú público (`business.menu_style`: NOCTURNO, MANTEL, MOSTRADOR, CARAMELO, PLANCHA, BANCO, HORNO, BARRA, VEREDA; `modulos/menu/estilos.ts`, puro): se
  eligen en Ajustes. Toda pantalla del cliente va dentro de `MarcoMenu` (`componentes/menu/marco.tsx`), que pone
  `data-estilo`, las fuentes (`fuentes.ts`, next/font sin precarga) y el color. En globals.css: tokens (`bg-lienzo`,
  `text-tinta`, `text-tinta-suave`, `border-linea`, `bg-acento`, `rounded-tarjeta`, `.titulo`) y variantes `nocturno:`,
  `mantel:`, `mostrador:`, `caramelo:`. Animaciones solo con transform y opacidad, curvas `ease-salida` / `ease-hoja`, y
  `prefers-reduced-motion` las apaga. La hoja de producto anima la salida antes de `dialog.close()` y se cierra arrastrando.
- Estilo Caramelo (`componentes/menu/caramelo.tsx`, demo `demo-ada` "Supercito Ada"): toldo animado, las 4 primeras categorías con
  foto, el resto en grilla y debajo el catálogo completo por secciones (de a tandas). Producto en `tarjeta-caramelo.tsx` (memo: pasarle
  funciones estables); sin foto lleva un ícono según nombre y categoría (`icono-producto.ts`). Barra del carrito en `barra-caramelo.tsx`; el carrito es un ticket
  (`.ticket`, `.perforado`, `.minimo` en globals.css). La foto sale de `category.image_url` (panel, Menú) o del primer producto con foto. Las listas aparecen con
  `use-aparicion.ts`, que oculta recién en el navegador: nunca poner `opacity: 0` en el HTML del servidor. Fotos CC0 en `public/demos/ada`.
- Estilo Plancha (`componentes/menu/plancha.tsx`, es el de Hawken's y Bauty Burger): oscuro, Bowlby One + Barlow, precios en amarillo (`--precio`). Rehecho el 29/12/2026: la hamburguesa son las fotos recortadas de la
  landing, más livianas (`public/plancha`), que caen capa por capa y se abren con el scroll (`animation-timeline`, sin JavaScript); humo y brasas se apagan solos y a quien ya la vio se le arma más rápido (`plancha:vista`).
  Productos sin foto, sin ícono; una elección obligatoria de 2 o 3 opciones muestra sus precios (`variantes`) y "desde" no cuenta los agregados opcionales.
  `movimiento.ts`: la foto crece hasta la hoja, el producto salta al carrito y el total sube contando. Los estilos oscuros comparten la variante `oscuro:` (avisos rojo/ámbar/verde aclarados).
  Marca de Hawken's (30/12/2026, vidriera para mostrar la calidad de Bauty sin mandar el link del cliente): mostaza `#f5b62b`, el halcón en `public/marcas/hawkens/logo.webp`, logo propio en piezas, mosaico y fotos hechas con IA; nada es de Bauty; `logoUrl` acepta `/marcas/…` y `/demos/…`.
  `npm run db:piloto -- --marca` (o `db:prod:piloto -- --marca`) se la aplica a un Hawken's que ya existe, con las fotos y la categoría Promos.
- Portada propia de un local en Plancha (`componentes/menu/portada.tsx`; datos por slug en `PORTADAS` de `logo-cartel.tsx`; hoy Bauty y Hawken's): pantalla completa con el logo en piezas (`logo-piezas.webp`, posiciones en `logos/{local}.ts`) y la foto separada en bandeja, hamburguesa y sándwich, que caen al entrar.
  Queda pegada atrás (`sticky`) y el menú (`HojaMenu`, `#menu`) sube y la tapa, con el movimiento atado al scroll en CSS; un gesto a medias se completa solo hacia donde iba. Al volver del carrito en la misma visita se entra directo al menú.
  Precarga (`precarga.tsx`, solo esos locales): la primera vez que un dispositivo abre el local (`menu:precarga:{slug}`), el logo se arma pieza por pieza y vuela hasta el encabezado. Un script en el HTML decide y mide; un toque la saltea y con animaciones reducidas no aparece. Los tiempos están en la sección Precarga de globals.css.
  Fondo de mosaico por local: imagen repetible en `public/marcas/{local}` y una línea en `fondo-local.ts` (`MarcoMenu` con `slug`); hoy Bauty y Hawken's. Los locales con mosaico llevan tarjetas de vidrio (sección Vidrio de globals.css, `[data-mosaico]`); el `backdrop-filter` va solo en las promos y las barras, porque en cada tarjeta frena el scroll.
- Estilos Horno (`componentes/menu/horno.tsx`, pizzerías: tomate, cuadrillé, Alfa Slab One; la pizza se arma y se separa una porción) y Barra
  (`barra.tsx`, cafeterías: dulce de leche y espresso, Caprasimo; el cortado se sirve por capas), dic. 2026. Un solo momento animado cada uno, en CSS (secciones
  Horno y Barra de globals.css). Un estilo nuevo es un valor del enum: migrar primero, desplegar el código y recién después asignarlo a un local.
- Estilo Vereda (`componentes/menu/vereda.tsx`, 28/12/2026, casas de comida; demo `demo-rotiseria` "Casa de comida Los primos"): sobrio, azul petróleo, Schibsted Grotesk + Figtree,
  sin animación propia. Cada sección es una franja con su color (`--tono`, `tonoVereda`) y la foto de la categoría; el encabezado usa la primera foto que haya. Migración `20261228170000_estilo_vereda`.
- Bauty Burger (primer cliente, `/bauty-burger`, en producción desde el 29/12/2026): `prisma/bauty.ts` (`npm run db:bauty` o `db:prod:bauty`) lo crea con la carta y los datos que confirmó el cliente; si ya existe no lo toca. Titular y dueño salen de variables `BAUTY_*` del entorno, porque el repositorio es público. Con `-- --fotos` solo pone las fotos de los productos, sin pisar las que subió el local.
  Fotos y logo en `public/marcas/bauty`. En Plancha, una categoría que se llame "Promos" muestra sus
  productos con foto en grande (`esDePromos` en `menu-negocio.tsx`): el primero destacado y el resto en fila deslizable en el celular.
- Pedidos cargados por el local (29/12/2026; migración `20261229150000_origen_del_pedido`): botón "Nuevo pedido" → `/admin/pedidos/nuevo` (`componentes/panel/nuevo-pedido.tsx`, usa el carrito y la hoja del menú) y `POST /admin/orders`
  (`pedidos/manual.ts`, STAFF). Entra CONFIRMED con `order.source` (`pedidos/origen.ts`), sin exigir celular, horario, pausa ni mínimo; suspendido no deja. Lo común con el pedido del cliente (cálculo fresco y guardado) está en `pedidos/armado.ts`.
  El borrador queda 2 h en el dispositivo (`panel:pedido-borrador`; se borra al salir).
- Panel (29/12/2026): se entra a Pedidos. En la compu, columnas fijas (`COLUMNAS` en `panel-pedidos.tsx`, `ancho-panel.tsx` da el ancho); en el celular, los totales del día van después de los pedidos y Salir está en Ajustes (`salir.tsx`).
  Sonido por dispositivo en Ajustes, "Sonido y avisos" (`panel:sonido`): notas en `sonidos.ts` (puro) y Web Audio en `alerta-sonido.ts`. Se activa con cualquier toque y se repite cada 10 s mientras haya un pedido PENDING sin abrir. El push no
  puede llevar sonido propio desde la web: en Android se cambia en el celular (guía en `/ayuda#avisos`, sin probar en un equipo real). Menú con más de 20 productos: buscador y categorías plegadas. Prueba: `panel-pedidos.spec.ts`.
- Impresión de comandas (29/12/2026): Ajustes → Impresora, configuración por dispositivo (`componentes/panel/impresora.ts`). "Directa" manda ESC/POS (`modulos/impresion/escpos.ts`, puro, sin acentos a propósito) con Web Serial a una térmica Bluetooth vinculada:
  Chrome en Android (138 o más) y en la compu; en iPhone, ventana de impresión. `use-impresion.ts` imprime lo confirmado que todavía no salió en ese dispositivo (`panel:impresos`), con el panel abierto en Pedidos. Falta probarla con una impresora real.
- Métricas: el importe se achica para entrar en su tarjeta con `--m-ancho` (ancho medio de una cifra, en em); un estilo con letra ancha tiene que definirlo.
- Casa en el mapa (30/12/2026; migración `20261230120000_ubicacion_en_el_mapa`): si el local marcó su punto (`business.latitude/longitude`, Ajustes → Local), en un envío aparece "Ubicá tu casa acá" y el pin queda en `order.address_latitude/longitude`. Diálogo en `componentes/mapa` (Leaflet, carga
  diferida, usado también en Ajustes), con baldosas de OpenStreetMap (origen en la CSP; sin garantía de servicio) y GPS (`Permissions-Policy: geolocation=(self)`). El panel abre Google Maps y "Mandar al delivery" (`mensajeParaRepartidor`). El dispositivo recuerda el pin solo para la misma dirección (`ubicacionVigente`).
  Es dato personal: nunca en el seguimiento público, y al anonimizar hay que vaciarlo (CHECK). No está en los pedidos que carga el local ni en el taller. Prueba: `ubicacion.spec.ts`.
- Dirección de entrega: el cliente completa Barrio, Dirección (`street`: manzana y casa, o avenida y altura) y Referencia. `number` y
  `unit` solo quedan por pedidos viejos; para mostrarla, `lineaDireccion` (`pedidos/direccion.ts`, puro).
- Estética del panel: `MarcoPanel` (`componentes/panel/marco-panel.tsx`) aplica al panel el estilo, las fuentes y el color del local, los
  mismos del menú público. En el panel usar solo los tokens (`bg-superficie`, `bg-realce`, `text-tinta`, `text-tinta-suave`, `border-linea`,
  `bg-acento`, `rounded-tarjeta`, `.titulo`), nunca `stone-*` ni `bg-white`; `red`, `emerald` y `amber` se dan vuelta solos en Nocturno
  (globals.css). El acento puede ser muy claro: no usarlo como color de texto. El ingreso recuerda el último local en `localStorage`
  (`panel:aspecto`). Prueba: `tests/e2e/panel-estetica.spec.ts`.
- Demos: `prisma/demos.ts` (`npm run db:demos` / `db:prod:demos`, `-- --reset` para recrearlos, `-- --marca` para ponerles nombre, estilo y color sin tocar pedidos) carga 7 locales
  ficticios (`demo-pizzeria`, `demo-resto`, `demo-cafe`, `demo-market`, `demo-ada`, `demo-celulares` y `demo-rotiseria`; los cuatro últimos en `prisma/demo-market.ts`, `prisma/demo-celulares.ts` y `prisma/demo-rotiseria.ts`) con usuarios
  `dueno|encargado|personal@<slug>.test` (`DEMO_PASSWORD`) e historial de pedidos. Recorrido de prueba en `docs/demos.md`.
  Los scripts fuera de Next importan de `autenticacion/contrasenas` directo: el `index.ts` arrastra `next/navigation`.
- Locales de muestra (`esDeMuestra`: `demo-*` y `hawkens-food`): nunca cierran por horario (`estadoApertura`, 28/12/2026); la pausa y la suspensión sí valen.
- Minimarkets (dic. 2026): con más de 60 productos el menú público pasa solo a catálogo (`componentes/menu/catalogo.tsx`:
  góndolas, buscador en el navegador y contador por tarjeta; `MINIMO_CATALOGO` en `buscar.ts`). Pensado para ~500 productos:
  baja todo el menú y dibuja de a tandas. Venta por peso: `product.sale_unit = WEIGHT` guarda el precio y la cantidad en
  pasos de 50 g (`pedidos/peso.ts`); en pantalla siempre usar `precioDeLista`, `textoPeso` y `textoCantidad`. Los productos
  por peso no llevan grupos de opciones. Topes: 50 unidades o 5 kg por ítem, 80 ítems por pedido.
- Importar productos (`/admin/menu/importar`, MANAGER): el navegador lee .xlsx (fflate), CSV o texto pegado
  (`modulos/menu/planilla.ts`, puro) y `POST /admin/products/import` revisa (`soloRevisar`) o guarda. Reconoce por
  `product.code` (único por negocio, índice parcial) o por nombre; no toca lo que no viene en la lista.
- Pedido por WhatsApp al local (`business.whatsapp_orders`, en Ajustes): el seguimiento ofrece enviarlo con `mensajeParaLocal`. Al confirmar se abre solo, una vez (`pedirAbrirWhatsapp`, en `sessionStorage`): en el celular navega la misma pestaña y en la compu abre otra; el botón queda para repetirlo.
  La dirección y el teléfono salen del dispositivo del cliente (`guardarContactoDelPedido`), nunca del seguimiento público.
- Plataforma (Fase 10, dic. 2026): `/plataforma` para administrar todos los locales (`modulos/plataforma`, API en
  `/api/v1/platform`). Usuarios y sesiones propios (`platform_admin`, `platform_session`, cookie `__Host-plataforma`
  con SameSite strict, 12 h sin renovación): una sesión del panel nunca sirve ahí. No hay registro: el usuario se crea con
  `npm run plataforma:admin -- email "Nombre"` (o `plataforma:prod:admin`), que muestra la contraseña una sola vez y, si
  el email ya existe, la cambia. Alta de locales (horario 11 a 23 y dueño con contraseña temporal), abono a mano
  (`plan_name`, `monthly_fee_cents`, `paid_until` = último día cubierto; `abono.ts` es puro), pagos en `subscription_payment`
  (un pago sigue desde `paid_until`), suspensión (`suspended_at`: el menú se ve con `MENSAJE_SUSPENDIDO`, `crearPedido` rechaza
  y el panel muestra un aviso; nunca es automática) y soporte en solo lectura (sin datos de clientes) con contraseña nueva.
  Todo queda en `platform_audit`; lo que el local tiene que ver va a su historial como `support.*` ("Soporte"). Estética
  propia: tokens `pf-*` y `.plataforma` en globals.css, cada local es un cupón con talón (`componentes/plataforma`).
- Servicio técnico (dic. 2026, etapa 1): `business.repairs_enabled` (Ajustes) suma "Reparar mi equipo" (`/{slug}/reparar`, seguimiento
  `/{slug}/reparacion/{token}`) y la sección Taller (`/admin/reparaciones`, trabajos con precio en `/admin/reparaciones/trabajos`, MANAGER).
  `modulos/reparaciones`: tablas `repair*` aparte de los pedidos; estados REQUESTED → RECEIVED → REPAIRING → READY → DELIVERED, sin vuelta atrás. Una
  reparación sin trabajos es "No sé qué tiene": no tiene precio de arreglo. Se puede pedir fuera de horario, no en pausa ni suspendido. El retiro a
  domicilio usa el envío del local (`deliveryEnabled`, `deliveryFeeCents`). `MenuPublico.repairs` es null si el local no repara; con servicio técnico se dice
  "catálogo" en vez de "menú" (`nombreDeLista`). Estilo Banco (`componentes/menu/banco.tsx`) y demo `demo-celulares`. Faltan: métricas del taller.
- Mejoras de venta (24/12/2026; migración `20261224220000_zonas_stock_cupones_presupuestos`): envío por barrio (`delivery_zone`,
  `pedidos/envio.ts`; sin barrios vale el costo único; con una sola zona, esa es la cobertura y el cliente escribe su barrio), stock opcional (`product.stock`, null = no se controla; `menu/stock.ts` descuenta con SQL atómico y condicionado, y devuelve al
  cancelar; por peso, en pasos de 50 g), cupones (`modulos/cupones`; descuentan del subtotal, el mínimo se compara antes y cancelar libera el uso), ticket y cartel QR (`hoja-impresion.tsx`: se imprime solo
  eso, reglas `@media print` al final de globals.css), "Repetir tu último pedido" (sale del dispositivo) y productos a la vista en la tarjeta. Taller: `reparaciones/presupuesto.ts` (con presupuesto pendiente no
  avanza; el cliente responde desde el seguimiento con `quotedAt` para no aceptar uno viejo), `diagnosis_fee_cents` y garantía fijada al entregar. Prueba: `tests/e2e/ventas.spec.ts`.
- Landing "Ecovex Pedidos" en `/` (dic. 2026, `componentes/landing`, `landing.css` con todo bajo `.lp`): $ 30.000 por mes para todos los rubros, primer
  mes gratis; WhatsApp en `contacto.ts`. Parte 1 hecha: el viaje de un pedido, un escenario sticky con una sola línea de tiempo de GSAP atada al scroll
  (`coreografia.ts`; los tiempos son unidades de esa línea). Los ingredientes son fotos generadas con IA y recortadas (`public/landing`), en planos que miran
  de frente dentro de una escena de three.js (`hamburguesa.ts`); la cajita es 3D por código y las fotos del celular salen de ahí. Las piezas de interfaz (`escenografia.tsx`) son decorado con aria-hidden y se buscan por `data-v`. Sin JS o
  con animaciones reducidas el CSS muestra las escenas quietas, en lista. Precio (`precio.tsx`, `impresion.ts`): el abono se imprime como una comanda, con soporte y ajustes chicos incluidos (los desarrollos nuevos se presupuestan aparte). Parte 2 hecha: `dueno.tsx` y `amanecer.ts` (la ruta se endereza, amanece y pasa a ser el gráfico de horas;
  el panel cambia agotado, precio y pausa y el celular lo refleja; después toma la cara de cada demo, piezas por `data-d`) y `preguntas.tsx`. La sección muestra cinco locales (`DEMOS` en `dueno.tsx`: Fugazza, Hawken's,
  Alma, Ada y Niko Celu). Sus capturas (`public/landing/demos`) salen de `node scripts/capturas-landing.cjs`: si cambia un estilo, rehacerlas. Está en producción desde el 24/12/2026.
- Manual de uso (dic. 2026): `/ayuda` (negocio) y `/ayuda/clientes`, estáticas, con el marco de `componentes/ayuda` y los colores de `.lp`. Se enlaza desde
  la landing y desde Ajustes. Las capturas de `public/ayuda` salen de las demos locales con `node scripts/capturas-ayuda.cjs` (servidor andando, café abierto):
  si cambia una pantalla o un texto del panel, rehacerlas y revisar el manual. `ayuda` es un slug reservado. Prueba: `tests/e2e/ayuda.spec.ts`.
- Buscadores y medición (dic. 2026, `componentes/sitio`): `metadatosDelSitio` arma título, dirección principal y vista previa de landing, manual y rubros. Las páginas
  `/menu-digital/{rubro}` salen de `rubros.ts` (solo funciones que existen) y se enlazan desde el pie. Sitemap con los locales reales; los ficticios (`esDeMuestra`) llevan
  `noindex`. Imágenes al compartir: `node scripts/imagenes-compartir.cjs`; la de cada local la arma `[slug]/opengraph-image.tsx`, salvo los de `COMPARTIR` en `[slug]/page.tsx` (Bauty y Hawken's: `node scripts/imagen-compartir-local.cjs bauty|hawkens`). Google Analytics (`medicion.tsx`,
  `NEXT_PUBLIC_GA_ID`) solo en esas páginas y en el dominio real, con los eventos `generate_lead` y `ver_demo`; la CSP lo bloquea en los menús y el panel. Prueba: `buscadores.spec.ts`.
- Operación (Fase 9, en curso): guía en `docs/operacion.md`. Workflows `copia-semanal.yml` (lunes: `pg_dump` 18 de la rama
  production con el rol `copias`, solo lectura; restaura en un Postgres vacío, compara conteos y guarda la copia cifrada con
  openssl 90 días; secretos `BACKUP_DATABASE_URL` y `BACKUP_PASSPHRASE`) y `disponibilidad.yml` (cada hora: health, un menú y
  el ingreso; falla = email de GitHub). La conexión del rol `copias` está en `.env.produccion`. Producción es PostgreSQL 18.
- Piloto: **Hawken's Food** (`/hawkens-food`), local ficticio con el nombre de la marca Hawken y su menú real. Fotos
  genéricas (todavía no cargadas). Se carga con `npm run db:piloto` (local) o `npm run db:prod:piloto` (Neon).

### Infraestructura

- **GitHub:** https://github.com/elias-pomo/Menu-Sistem (rama `main`).
- **Neon:** proyecto `steep-flower-76462263` (org `org-divine-sunset-27667948`), rama `production`, región `aws-sa-east-1`.
  Vinculado con `.neon` y `neon.ts` (solo Postgres). Migración inicial aplicada y piloto cargado.
- **Vercel:** plan **Hobby** hasta el primer cliente que pague (ADR-002); después Pro. Proyecto `ecovex-menu-sistem`
  (scope `elias-projects-51814171`), producción en https://pedidos.ecovexapp.com, región `gru1`. El DNS está en Cloudflare
  (CNAME sin proxy). La dirección vieja, https://ecovex-menu-sistem.vercel.app, sigue andando sin redirigir: hay paneles instalados y links ahí.
  `DATABASE_URL` (pooled, sensible) apunta a la rama `production` de Neon en Production y a una rama de preview
  (`ep-silent-feather`) en Preview. `DATABASE_POOL_MAX=3` en los dos. Si se cambian variables, hace falta un redeploy.
- `.env.preview` (no está en git): conexiones de la rama de preview. Cada migración nueva se aplica también ahí con
  `npm run db:preview:migrate`, antes de mergear a `main`.
- `.env.produccion` (no está en git): variables de Neon (`neon env pull --file .env.produccion`) y el usuario dueño del
  piloto. Lo usan `npm run db:prod:*`, `npm run prod:smoke` y `npm run start:prod`. **No renombrarlo a `.env.production*`**:
  Next lo cargaría solo en el build. El `.env` queda para la base local.
- CLI de Neon: `neon` (instalada global). Skills y MCP de Neon instalados como plugin de Claude Code (scope usuario);
  el MCP pide OAuth con /mcp. Preferir la CLI.

## Reglas del código

- Identificadores en inglés (`Business`, `Order`); carpetas de módulos y textos en español.
- `src/app/api/v1`: rutas finas (validar con Zod, llamar al servicio, responder). Sin reglas de negocio.
- `src/modulos/*`: reglas de negocio. Un módulo importa de otro por su `index.ts`. Excepción: los archivos
  puros que también usa el navegador (`pedidos/calculo`, `pedidos/estados`, `autenticacion/permisos`,
  `negocio/horarios`, `negocio/alcance`, `reparaciones/estados`, `reparaciones/equipos`, `reparaciones/mensajes`, `menu/estilos`, `menu/planilla`, `pedidos/motivos`, `pedidos/peso`, `pedidos/direccion`, `pedidos/envio`, `cupones/calculo`, `plataforma/abono`, `plataforma/slug`) se pueden importar directo, porque el `index.ts` arrastra `server-only`.
- **Multi-negocio:** los repositorios exigen un `NegocioId` (tipo con marca, `negocio/alcance.ts`). Solo sale de la
  sesión (`validarSesion`) o del slug resuelto en el servidor (`obtenerNegocioPorSlug`). Nunca del cuerpo de la solicitud.
  Consultas por ID: siempre con `businessId` en el WHERE; si no coincide, 404 (no 403).
- **Dinero:** enteros en centavos (`lib/dinero.ts`). El servidor recalcula todo con `calcularPedido`; los precios del
  navegador solo sirven para detectar cambios (409 `MENU_CHANGED`).
- **Estados:** solo las transiciones de `pedidos/estados.ts`. Se aplican con `updateMany` filtrando por el estado
  esperado (409 `STATUS_CONFLICT` si otro usuario lo cambió) y cada cambio deja fila en `order_status_history`.
- Autorización del panel: `requerirRol` / `requerirPermiso` (`autenticacion/sesion-actual.ts`) en cada ruta.
- Errores con `AppError` y `respuestaError` (`lib/errores.ts`): formato único de la sección 15 del plan.

## Base de datos y trampas conocidas

- La app usa node-postgres (`pg.Pool` + `@prisma/adapter-pg`) con `attachDatabasePool` de `@vercel/functions`, como
  recomienda Neon para Vercel. La app va por la conexión pooled (`DATABASE_URL`); migraciones y scripts por la directa
  (`DATABASE_URL_UNPOOLED`).
- **Prisma 7.10**: generator `prisma-client` en `src/generated/prisma`, adapter `@prisma/adapter-pg`, `prisma.config.ts`.
- La migración inicial tiene SQL escrito a mano al final (CHECK, índices parciales y triggers). Una migración ya
  aplicada no se edita: los cambios van en una migración nueva.
- **Prisma borra las FKs que no conoce** en la siguiente migración. Por eso las referencias opcionales al mismo
  negocio (`order_item.product_id`, `order_item_option.option_id`, `customer_order.paid_by`,
  `order_status_history.user_id`, `audit_log.user_id`) se validan con el trigger `assert_same_business_ref`, no con FKs.
  Antes de crear una migración nueva, revisar que no traiga `DROP` inesperados.
- `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` debe dar migración vacía.
- `prisma migrate reset` y `migrate dev` pueden quedar esperando confirmación: correrlos en una terminal interactiva.
- Local con `prisma dev` (PGlite): `DATABASE_POOL_MAX=1` y `SHADOW_DATABASE_URL` aparte.
- El seed corre con `tsx --conditions=react-server` para que `server-only` no falle fuera de Next.
- Next.js 16 con `cacheComponents`: los datos de runtime van dentro de `<Suspense>` o después de `connection()`.
  Leer `node_modules/next/dist/docs/` antes de usar APIs que no conozcas.
- Inputs a 16 px (iOS no hace zoom). `localStorage` solo dentro de efectos.
