# Negocios demo: qué tienen y cómo probarlos

Hay siete locales ficticios para probar el sistema de punta a punta. Se cargan con `npm run db:demos` (base local) y `npm run db:prod:demos` (producción).

| Local | Menú | Panel |
| --- | --- | --- |
| Pizzería La Fugazza | `/demo-pizzeria` | `dueno@demo-pizzeria.test` |
| Restó Los Arrayanes | `/demo-resto` | `dueno@demo-resto.test` |
| Café Alma | `/demo-cafe` | `dueno@demo-cafe.test` |
| Market Don Julián | `/demo-market` | `dueno@demo-market.test` |
| Supercito Ada | `/demo-ada` | `dueno@demo-ada.test` |
| Niko Celu | `/demo-celulares` | `dueno@demo-celulares.test` |
| Casa de comida Los primos | `/demo-rotiseria` | `dueno@demo-rotiseria.test` |

**Usuarios.** Cada local tiene tres usuarios con la misma contraseña, `DEMO_PASSWORD`, que está en `.env` y en `.env.produccion`:

- `dueno@<slug>.test`: dueño
- `encargado@<slug>.test`: encargado
- `personal@<slug>.test`: personal

**Pedidos cargados.** Cada local trae unos 55 pedidos de los últimos 30 días, dentro de su horario: casi todos entregados y algunos cancelados con distintos motivos. Además tiene un pedido por cada columna del panel. Esos pedidos "de hoy" se crean con la hora en que se corre el script.

**Volver a empezar.** `npm run db:demos -- --reset` (o `db:prod:demos -- --reset`) borra solo los demos y los crea de nuevo, con pedidos nuevos.

**Cambiar solo la marca.** `npm run db:demos -- --marca` (o `db:prod:demos -- --marca`) les pone el nombre, el estilo y el color del script, sin tocar el menú ni los pedidos.

## Qué tiene cada uno

| | Pizzería | Restó | Café |
| --- | --- | --- | --- |
| Horario | Mar a jue 19:30–00:30; vie y sáb 19:30–02:00; dom 19:30–00:00; **lunes cerrado** | Mediodía de lun a sáb 12:00–15:30 y dom 12:00–16:00; **noche de mar a sáb** 20:00–00:00 | Lun a sáb 7:30–20:30 corrido; dom 8:30–13:00 |
| Entrega | Delivery $ 2.000, **mínimo $ 15.000** | Delivery $ 2.500, mínimo $ 10.000 | **Delivery gratis**, mínimo $ 12.000 |
| Pago | Efectivo y transferencia | Efectivo y transferencia | Efectivo y transferencia |
| Opciones | Tamaño obligatorio; **media y media: exactamente 2 gustos**, los especiales suman; adicionales (hasta 3); cocción de empanadas; sin ingredientes | Guarnición obligatoria; punto de la carne; salsa con adicional; extras; sin sal, cebolla, ajo o picante | Tamaño y **tipo de leche** con adicional; **facturas: hasta 3 variedades**; porción o **torta entera** (+$ 32.000) |
| Casos especiales | Agotada: Rúcula y crudo. Oculta: Empanada de verdura. Opciones no disponibles: Rúcula y Palmitos | Agotado: Salmón. Oculto: Menú ejecutivo. Opción no disponible: Vegetales grillados | Agotado: Lemon pie. Oculta: Rosca de Pascua. Opción no disponible: Sacramentos |
| Aspecto | Estilo **Nocturno**, rojo oscuro, con descripciones | Estilo **Mantel**, verde, con descripciones; aviso de demora a los 10 min | Estilo **Mostrador**, **amarillo claro**: el texto de los botones pasa a oscuro. **Sin descripciones** |
| Platos y bebidas | 23 platos y 6 bebidas | 21 platos y 7 bebidas | 22 productos de desayuno, panadería, pastelería y salado, y 10 bebidas |

**Market Don Julián** es un minimarket: 151 productos genéricos en 11 categorías, fiambrería y verdulería por peso, delivery de $ 1.500 con mínimo de $ 8.000, abierto de 8:00 a 22:00 (domingo, 9:00 a 13:00 y 18:00 a 22:00) y pedidos también por WhatsApp.

**Supercito Ada** tiene el mismo catálogo con el estilo **Caramelo** (blanco, rosa y lila, con toldo). Las cuatro primeras categorías van como tarjeta con foto: se eligen con las flechas de Menú, y la foto se cambia con el botón de imagen de cada categoría. Fotos CC0: [pasta](https://stocksnap.io/photo/spaghetti-pasta-A06F9A9896), [soda](https://www.rawpixel.com/image/5922645/photo-image-background-public-domain-food), [salame](https://www.rawpixel.com/image/5925581/free-salami-image-public-domain-food-cc0-photo) y [confites](https://stocksnap.io/photo/m&ms-chocolate-7LZI1C9X75).

**Casa de comida Los primos** es una casa de comidas de barrio, con el estilo **Vereda** (azul petróleo, sobrio, con fotos y un color por sección): 39 productos en 8 categorías (sándwiches de milanesa, lomitos, hamburguesas, milanesas al plato, pizzas, empanadas, papas y bebidas). Las milanesas se eligen de carne o pollo, los sándwiches tienen tamaño, agregados y cosas para sacar, las hamburguesas van simples, dobles o triples, y las pizzas por media o entera. Delivery de $ 1.500 con mínimo de $ 8.000, abre al mediodía y a la noche (lunes solo al mediodía, domingo solo a la noche) y toma pedidos también por WhatsApp. Agotado: Lomito al plato. Oculta: Empanada de mondongo. Opción no disponible: Palta.

## Recorrido de prueba

### Accesorios y servicio técnico
1. **Pedir una reparación:** en `/demo-celulares`, "Pedir una reparación". Elegí equipo, marca, trabajos y falla: el presupuesto se suma en el botón.
2. **Sin saber qué tiene:** marcá "No sé qué tiene": no lleva precio, el local lo pasa después de revisarlo.
3. **Retiro a domicilio:** "Lo buscan" suma el costo de envío del local y pide la dirección.
4. **Taller:** en el panel, la solicitud aparece con sonido. Avanzala paso a paso y mirá el cambio en el link del cliente.
5. **Precios:** en Taller → Trabajos y precios, cambiá uno y fijate que la portada lo muestre.
6. **Presupuesto:** con una "No sé qué tiene" ya recibida, tocá "Mandar presupuesto", cargá los trabajos y aceptalo desde el link del cliente. Hasta entonces no se puede empezar la reparación.
7. **Diagnóstico y garantía:** se cargan en Ajustes → Datos del local. Al entregar, el cliente ve hasta cuándo tiene garantía.

### Ventas: barrios, stock, cupones y papel
1. **Barrios:** en Ajustes → Envío y pagos, "Según el barrio". Al confirmar, el cliente elige el suyo y cambia el total.
2. **Stock:** editá un producto y activá "Controlar el stock" con 3. El menú dice "Quedan 3", cada pedido descuenta y cancelarlo lo devuelve.
3. **Cupón:** en Ajustes → Cupones, creá uno del 10 % y usalo al confirmar.
4. **Ticket:** abrí un pedido y tocá Imprimir. Con impresora de tickets, elegí papel de 80 mm.
5. **Cartel QR:** en Ajustes → Cartel QR. Escaneá el código con la cámara.
6. **Repetir:** volvé al menú desde el mismo celular y tocá "Repetir tu último pedido".

### Minimarket
1. **Buscador:** escribí "limon" sin acento. Primero aparece Limón y después lo demás que lo lleva en el nombre.
2. **Fiambre:** entrá a Fiambrería y agregá jamón cocido. Arranca en ¼ kg y se ajusta de a 50 g; en la aclaración poné "cortado fino".
3. **Atrás:** desde una categoría, el botón "atrás" del celular vuelve a las categorías.
4. **WhatsApp:** antes de probar, poné tu número en Ajustes → Datos del local (el del demo es inventado). Confirmá un pedido y tocá "Enviar pedido por WhatsApp": el chat se abre con el carrito, la dirección y el pago.
5. **Importar:** en el panel, Menú → Importar. Descargá el catálogo, cambiá algunos precios en Excel y volvé a subirlo: antes de guardar te muestra qué cambia.

### Cliente, desde el celular
1. **Pizzería, de noche:** armá una media y media.
   - Con un solo gusto no te deja agregarla, y con 2 sí.
   - Un especial suma el adicional.
2. **Pizzería, mínimo de compra:** con una sola muzzarella mediana en delivery, el carrito avisa cuánto falta para el mínimo. Sumá empanadas (por ejemplo, 6 de carne fritas) hasta pasarlo.
3. **A cualquier hora:** las demos y Hawken's nunca cierran, para que cualquiera las pueda probar. El horario de la tabla se ve en Ajustes, pero no frena pedidos.
4. **Pausa:** tocá "Pausar pedidos" en Pedidos. El menú queda en lectura con "Pedidos pausados", también en las demos.
5. **Restó, plato con opciones:** pedí un bife de chorizo. Te tiene que pedir el punto y la guarnición; las papas españolas suman $ 1.500.
6. **Café, facturas:** en la docena surtida, después de 3 variedades no te deja elegir más.
7. **Café, torta entera:** en el cheesecake elegí "Torta entera" y mirá cómo cambia el precio.
8. **Café, envío gratis:** en delivery, el envío figura en $ 0.
9. **Agotados y ocultos:** el producto agotado se ve gris y no se puede pedir. El oculto no aparece.
10. **Seguimiento:** confirmá un pedido y dejá abierto el link de seguimiento.

### Panel, desde la PWA o el navegador
1. Con el **personal**:
   - Confirmá el pedido nuevo con minutos y mandá el WhatsApp (sale "Mensaje preparado").
   - Avanzalo hasta entregado y marcalo cobrado.
   - En el seguimiento del cliente se ve cada cambio en 15 s o menos.
2. **Pausa:** pausá los pedidos con un mensaje. El menú público lo muestra y no deja confirmar.
3. **Agotado en un toque:** marcá un producto como agotado desde Menú y fijate que el menú público lo refleje.
4. Con el **encargado**: Métricas con "Este mes", ranking de productos, horas pico y retiro contra delivery.
5. Con el **dueño**:
   - Ajustes, Envío y pagos: cambiá el mínimo o el envío y fijate que el carrito lo tome.
   - Usuarios: creá uno nuevo y probá su contraseña temporal.
   - Historial: tienen que aparecer los cambios que hiciste.
6. **Permisos:** con el personal no se ven Métricas ni las acciones de edición del menú.
7. **Avisos push:** con la PWA instalada y "Avisos activados", hacé un pedido desde otro celular y tiene que llegar la notificación.

## Notas

- Los nombres, celulares y direcciones de los pedidos son inventados. No mandes el WhatsApp a esos números.
- Los pedidos de prueba que hagas quedan en las métricas. Si molestan, se limpian con `--reset`.
