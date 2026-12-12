# al punto — Pedidos y pagos desde la mesa

Proyecto académico: sistema web para un restaurante de **3 pisos y 11 empleados** que pierde dinero por:

- **Mala atención:** los clientes esperan demasiado para pedir, recibir su comida o pagar, y no vuelven.
- **Descuido:** algunos clientes se van sin pagar y nadie lo nota a tiempo.

El cliente escanea el QR de su mesa, ve la carta, pide, llama al mozo y paga desde su celular. Cada mozo atiende su piso y el encargado ve los tres pisos y las mesas con saldo pendiente.

## Capturas

Capturas de la aplicación con los datos de prueba (el comprobante está en modo de prueba, sin valor tributario).

**El cliente** escanea el QR, ve la carta con fotos, pide con ayuda del asistente de IA, y sigue y paga su cuenta desde el celular:

![Carta, asistente de IA, pedido y pago del cliente](docs/img/cliente.png)

**El mozo** acepta el primer pedido de la mesa, lleva los pedidos listos y confirma los pagos por Yape o Plin; **la cocina** ve los pedidos con su tiempo de espera y los insumos que quedan pocos:

![Panel del mozo: aceptar, entregar y confirmar el pago](docs/img/personal.png)

![Panel de cocina](docs/img/cocina.png)

**El comprobante** electrónico llega al celular del cliente y se puede descargar en PDF con su código QR:

![Boleta electrónica en el celular y en PDF](docs/img/comprobante.png)

**La administración** compara ventas, pérdidas y tiempos de atención por piso y por cocinero:

![Reportes por piso y por cocinero](docs/img/reportes.png)

La arquitectura del sistema, en capas:

![Arquitectura en capas](docs/img/arquitectura.png)

## Cómo funciona un pedido

```
Cliente (celular)        Cocina (tablet)              Mozo del piso (celular)
─────────────────        ───────────────              ───────────────────────
Elige platos y envía ──► aparece "Recibido" + bip
                         toca "Empezar" ──► el cliente ve "En preparación"
                         toca "Listo"   ──► aparece en "Para llevar" + bip
                                                      toca "Entregado" ──► el cliente lo ve
```

Las pantallas se actualizan solas consultando la API cada pocos segundos (*polling*): cocina y mozo cada 3 s, el cliente cada 5 s.

### Cocinas: quién prepara cada pedido

Cada cuenta de cocina es una cocina con nombre propio. Quien toca **Empezar** queda como el cocinero del pedido: el resto de las cocinas lo ve como *«Lo prepara Cocina 1 · Jorge»*, sin botón **Listo**, para que nadie termine lo que otro está haciendo. Solo ese cocinero (o el administrador) lo marca **Listo**. Si necesita ayuda, otra cocina toca **Tomar yo este pedido** y el pedido pasa a su nombre. El mozo del piso ve en su panel qué cocina lo preparó, para saber dónde retirarlo; el cliente solo ve «En preparación».

En **Equipo de cocina** (administración) se decide cómo se llama cada cocina:

- **Por número** (predeterminado): «Cocina 1», «Cocina 2»… Sirve aunque varias cocinas compartan piso. Recibe los pedidos de todos los pisos que no tengan una cocina propia.
- **Por piso**: «Cocina · Segundo piso». Esa cocina recibe solo los pedidos de ese piso.

Un piso sin cocina propia manda sus pedidos a todas las cocinas, de modo que ningún pedido queda sin ver. No puede haber dos cocinas con el mismo nombre (si comparten piso, usa números). Una cocina nueva se llama «Cocina N» con el siguiente número libre.

### Protección contra pedidos falsos

Cualquiera puede fotografiar un QR y pedir desde su casa. Por eso el **primer pedido de una mesa** queda como *"Esperando al mozo"* y no llega a la cocina hasta que el mozo del piso confirma que la mesa está ocupada (**Aceptar**) o lo descarta (**Rechazar**). Desde ese momento la mesa queda *verificada* y sus siguientes pedidos van directo a la cocina. Si el mozo **abre la mesa** al sentar a los clientes, ni siquiera el primer pedido necesita confirmación.

Además: máximo 3 pedidos sin empezar por mesa, una sola llamada activa por mesa y el QR de una mesa se puede cambiar desde **Mesas y QR**.

### Cuenta y pagos (contra los clientes que se van sin pagar)

- **El cliente** ve su cuenta en vivo (pestaña **Cuenta**) y paga desde el celular: todo, dividido entre varias personas u otro monto. Con **Yape/Plin** ve el número del negocio, paga desde su app y toca **Ya pagué**. Con **efectivo/tarjeta** avisa al mozo para que venga a cobrar.
- **Todo pago avisado por el cliente queda "por confirmar"**. El mozo o la caja revisan la notificación **en el celular del negocio** (nunca una captura de pantalla) y tocan **Llegó** o **No llegó**.
- **La caja** ve las cuentas abiertas de los 3 pisos, cobra directamente (con cálculo de vuelto) y **una mesa solo se cierra cuando no debe nada**. Si ya está todo pagado y entregado, la cuenta se cierra sola.
- **Alertas:** las cuentas con pagos por confirmar, las que *pidieron la cuenta* y las que *comieron y no pagaron* (todo entregado hace 20 min o más y con saldo) aparecen primero y resaltadas.
- **"Se fue sin pagar"**: solo la caja o el administrador pueden registrarlo (así un mozo no puede quedarse con el efectivo y decir que se fueron). Se guarda el monto perdido y quién lo registró.

### Boletas y facturas electrónicas (sistema propio, sin proveedor)

Cada cuenta cerrada genera su comprobante electrónico. El sistema arma el XML (UBL 2.1), lo **firma con el certificado digital del restaurante** y lo envía **directo a SUNAT**; guarda la constancia (CDR) que SUNAT devuelve. No hay plan ni proveedor intermedio (PSE): solo hacen falta el certificado y un usuario SOL secundario.

**Cómo lo vive cada quien**

- **El cliente**, en la pestaña **Cuenta**, ve *Tu comprobante*: puede escribir su **DNI** (boleta con datos) o su **RUC** (factura). Si no hace nada, se emite una boleta a «Clientes varios» (lo permite SUNAT hasta S/ 700; con más monto el DNI es obligatorio). Al cerrar la mesa recibe su comprobante en el celular: **ver/descargar el PDF**, recibirlo **por correo** (si el negocio lo configuró) o copiar su **enlace privado** (`/comprobante/…`) para verlo después. No tiene que ir a caja.
- **La emisión espera 5 minutos** después de cerrar la mesa (`FACTURACION_ESPERA_MINUTOS`) por si el cliente aún quiere factura o dar su DNI: una boleta aceptada por SUNAT no se puede cambiar sin una nota de crédito. Si el cliente confirma sus datos, se emite al instante; la caja también puede tocar **Emitir ahora**.
- **La caja** ve en cada cuenta si el cliente pidió factura o boleta con DNI, puede escribir o corregir sus datos (**Datos del comprobante**) y, debajo de las cuentas, la lista **Boletas y facturas de hoy** con su estado, **PDF** para imprimir, **Correo**, y **Reintentar / Volver a emitir**. Las cuentas cerradas sin comprobante aparecen aparte con el motivo (por ejemplo, boleta de más de S/ 700 sin DNI).
- **El administrador** tiene **Comprobantes**: estado de la facturación (modo, certificado y su vencimiento, correo, pendientes/rechazados), filtros por fecha, tipo y estado, búsqueda y descarga del XML y del CDR para el contador. El mozo solo ve la etiqueta «Pidió factura»: el DNI y el RUC son de la caja.
- Una **fuga** o una cuenta sin consumo no genera comprobante.

**Modos (`FACTURACION_MODO` en `backend/.env`)**

| Modo | Qué hace |
|---|---|
| `simulado` (predeterminado) | Arma el comprobante pero **no** lo envía a SUNAT. El PDF dice «sin valor tributario». Sirve para probar todo el flujo sin RUC ni certificado. |
| `beta` | Firma y envía al **ambiente de pruebas de SUNAT** con el RUC de prueba `20000000001`. Antes ejecuta `npm run facturacion:certificado-prueba` (crea `backend/certs/prueba.pfx`, ignorado por git). Los comprobantes son de prueba y no tienen valor real. |
| `produccion` | Envía a SUNAT de verdad. Necesita todo lo de la lista siguiente. |

Cada modo lleva **su propia numeración**, así las pruebas nunca gastan números de la serie real, y cada comprobante guarda con qué modo se emitió.

**Para pasar a producción** (la lista completa de variables está en `backend/.env.example`):

1. Tener el RUC del restaurante habilitado como **emisor electrónico** ante SUNAT (SEE del contribuyente). El trámite y los plazos exactos conviene confirmarlos con tu contador.
2. Crear en SOL un **usuario secundario** con permiso para enviar comprobantes y poner `SUNAT_USUARIO_SOL` y `SUNAT_CLAVE_SOL` (no uses el usuario principal).
3. Un **certificado digital** (.pfx) del RUC, guardado en `backend/certs/` (carpeta ignorada por git, nunca se sube), con `CERTIFICADO_RUTA` y `CERTIFICADO_CLAVE`. El administrador ve cuántos días faltan para que venza.
4. Completar los datos del emisor (`EMISOR_RUC`, `EMISOR_RAZON_SOCIAL`, `EMISOR_DIRECCION`, `EMISOR_UBIGEO`…) y las series (`SERIE_BOLETA`, `SERIE_FACTURA`).
5. Confirmar con el contador la **tasa de IGV** (`IGV_PORCENTAJE`, 18 por defecto; los precios de la carta ya lo incluyen), cómo tratar la propina o el recargo al consumo y cuánto tiempo deben conservarse el XML y el CDR (el sistema los guarda en la base de datos).
6. Probar varios días en modo `beta` antes de cambiar a `produccion`.

**Cómo se protege la entrega**

- Si SUNAT no responde, el comprobante queda **pendiente** y se reintenta solo (cada vez más espacio, hasta 1 hora). Una tarea cada minuto reintenta y emite los que falten; la caja y el administrador lo ven y pueden forzar el reintento.
- Un comprobante **rechazado** se corrige (datos del cliente) y se vuelve a emitir con **el mismo número**, para que la numeración no tenga saltos. Los números nunca se repiten aunque cierren varias mesas a la vez.
- El enlace privado de la cuenta solo está en el celular del cliente que pagó: otra persona que se siente después en la mesa no ve su comprobante ni sus datos.
- El correo del cliente solo se usa para enviarle ese comprobante. El envío tiene un límite de 3 por comprobante por hora.

**Todavía no incluye:** notas de crédito (corregir o anular un comprobante ya aceptado: hoy se hace desde SOL con el contador), la consulta automática de la razón social por RUC (no existe un servicio gratuito oficial: se escribe a mano y se valida el dígito verificador), comprobantes separados por comensal cuando la mesa divide la cuenta (se emite uno por mesa) ni el resumen diario de boletas (se envían una por una).

### Llamadas al mozo

El cliente toca **Llamar al mozo** o **Pedir la cuenta**. **Pedir la cuenta** solo se activa cuando el mozo ya marcó como entregado al menos un pedido de la mesa (antes aparece desactivado con una explicación, y el servidor responde 409 si se intenta igual): así nadie llama al mozo a cobrar una mesa que todavía no comió. El mozo del piso recibe un bip, toca **Voy** (sus compañeros ven que ya va alguien y el cliente lee *"Diego va en camino"*) y luego **Atendida**. Las llamadas sin respuesta por 3 minutos o más se marcan en rojo; el administrador ve las de los 3 pisos.

## Fotos de los platos

Los 31 productos de la carta inicial incluyen fotos de muestra, con una foto por cada tamaño de pollo a la brasa. Si la base de datos ya existe, ejecuta `npm run db:fotos` desde `backend` (o `docker compose exec api npm run db:fotos` después de reconstruir la imagen). El comando completa las fotos faltantes y actualiza las porciones de pollo que aún usan la foto de muestra del cuarto. Conserva las fotos subidas desde **Carta**.

En **Carta**, el administrador puede subir o cambiar la foto de cada plato. El navegador la reduce a 1000 px antes de enviarla. El cliente ve la miniatura en la carta y, al tocar el plato, la foto en grande. Las fotos subidas se guardan en `backend/uploads/` (inclúyelas en las copias de seguridad).

## Asistente de la carta (IA)

El cliente toca **✦ Asistente**, escribe lo que tiene ganas de comer y recibe hasta 3 platos con foto, precio y una cantidad sugerida ("dos lomos y dos chichas" → 2 × cada uno). **Agregar al pedido** (o **Agregar todo**) los pasa a su carrito; el pedido solo se envía cuando él lo decide, desde la pestaña **Pedido**. Al tocar un plato se abre su ficha.

- **Completar la comida:** la primera vez que el cliente agrega platos desde el chat y su pedido aún no tiene bebida ni postre, el asistente le sugiere uno (una sola vez por visita, con sus propios botones para agregar). Las categorías se reconocen por el nombre (*Bebidas*, *Postres*). Si pidió sus platos desde la carta, en **Pedido** tiene el botón **✦ ¿Completo mi comida?**, que pide la misma sugerencia (aparece mientras al pedido le falte bebida o postre).
- **Notas para la cocina:** si el cliente pide un cambio ("el lomo sin cebolla"), el asistente propone una nota corta y el cliente la confirma con un botón. Recién entonces pasa al campo de nota del pedido (junto al resto del texto, máx. 255 caracteres, y se conserva si recarga la página). El chat nunca la anota solo, no la usa para alergias y la cocina la revisa sin garantía.
- **Filtro de notas absurdas:** el servidor rechaza pedir un plato sin lo que lo define (*arroz chaufa sin arroz*, *salchipapa sin papa*, *ceviche sin pescado*). Se considera esencial lo que aparece en el nombre del plato y el ingrediente principal de su receta; lo demás (cebolla, ají, papas de acompañamiento…) sí se puede quitar. Aplica al enviar el pedido (400 con la explicación) y en el chat, donde se corta antes de consultar a la IA. Si la nota no nombra un plato y hay varios en el pedido, se revisa contra todos: para quitar el arroz solo a uno se escribe su nombre («Lomo saltado: sin arroz»). Es una regla fija (`backend/src/utils/notas.js`), no una consulta a la IA, así que funciona sin clave de OpenRouter.
- **La nota tiene que tratar de la comida:** al enviar el pedido, el servidor rechaza notas sin relación con los platos (*six seven*, *hola*, *jajaja*). Acepta de inmediato las que usan vocabulario de cocina, un ingrediente o un plato (*sin cebolla*, *poco picante*, *salsa aparte*, *para llevar*). Si no reconoce nada, un juez de IA decide si aun así es una indicación razonable (*que no quede reseco*); sin conexión con la IA se rechaza y el cliente puede reescribirla o quitar la nota, sin perder el pedido.
- **«Sin X» en las recomendaciones:** cuando el cliente pide algo sin un ingrediente ("otro plato sin arroz", o un "dale" a esa oferta), el servidor calcula con las recetas qué platos no lo llevan, se los da al modelo (fondos primero) y descarta cualquier sugerencia que sí lo lleve, porque la IA se equivoca con eso. Si el cliente nombra un plato ("el ceviche sin cebolla"), se trata como nota de cocina. El historial del chat incluye también lo que el asistente sugirió por su cuenta, y un "sí"/"dale" se interpreta como aceptar su última oferta.
- **Preguntas sobre la cuenta:** «¿cuánto llevo?», «¿ya viene mi pedido?» o «somos 4, ¿cuánto pagamos cada uno?». La IA solo interpreta qué se pregunta (y cuántas personas son); los montos, los estados de los pedidos y la división los calcula y redacta el servidor con los datos de la mesa (`backend/src/utils/cuentaMesa.js`). La división es en partes iguales sobre lo que falta pagar, en céntimos enteros (si sobra un céntimo, algunas personas pagan uno más: la suma siempre es exacta) y admite de 2 a 30 personas. Si el cliente dice «dividir la cuenta» sin decir cuántos, el chat pregunta y el número que conteste se resuelve sin consultar a la IA. Los datos de la cuenta nunca se envían a OpenRouter.
- **Lo que piden y no está en la carta (administración):** cuando un cliente le pide al asistente un plato que no existe (por ejemplo «arroz con pollo» antes de agregarlo), el asistente lo anota. En **Carta → Lo que piden y no está en la carta** aparece agrupado y ordenado por cuántas mesas distintas lo pidieron, con los botones **Agregar a la carta** (lleva el nombre al formulario) y **Descartar** (no vuelve a aparecer). Solo se guarda el nombre del plato, nunca el mensaje completo del cliente. Una mesa cuenta una vez cada 12 horas y hasta 10 por día, y los platos que luego agregues desaparecen solos de la lista. Requiere la tabla nueva: ejecuta `npm run db:actualizar`.
- Solo recomienda platos que se pueden pedir en ese momento. No envía pedidos, no llama al mozo ni cobra. Ante una alergia no ofrece el botón de agregar.
- Si el mensaje menciona alergias o intolerancias, en lugar del texto de la IA se muestra un aviso fijo que pide confirmarlo con el mozo: las recetas no incluyen todos los ingredientes. Las preguntas siguientes de esa conversación también llevan el aviso.
- A OpenRouter se envían la carta (con los ingredientes) y lo que escribe el cliente. Si una nota del pedido no se reconoce por reglas, se envía a OpenRouter solo ella y los nombres de los platos del pedido. Los datos de la cuenta de la mesa (consumo, pagos, estado de los pedidos) no se envían: se responden desde el servidor. La conversación queda en la pestaña de su celular.
- Cada mensaje cuesta saldo: hay un límite de 20 por mesa por hora y 500 al día en total (`ASISTENTE_LIMITE_DIARIO`). Los contadores se reinician con el servidor.

Para activarlo, escribe tu clave en la línea `OPENROUTER_API_KEY=` de `backend/.env` (agrégala si no está) y reinicia el backend y el menú público. **Sin clave, el botón no aparece.**

## Inventario: stock de insumos y recetas

En **Inventario** el administrador registra los **insumos** (pescado, limón, gaseosas…) con su stock y su mínimo, y la **receta** de cada plato: cuánto de cada insumo usa una porción.

- Un pedido **aceptado** que la cocina aún no empieza **reserva** sus insumos. Cuando la cocina toca **Empezar**, se **descuentan** del stock. Como un pedido empezado ya no se puede cancelar, nunca hay que devolver stock.
- Un pedido *por confirmar* no reserva nada, para que un pedido falso no agote la carta. Cuando el mozo lo acepta se vuelve a comprobar si alcanza.
- Si ya no alcanza para un plato, **sale solo de la carta** del cliente y vuelve al reponer los insumos. El cliente no puede pedir más porciones de las que quedan, ni siquiera si dos mesas piden a la vez.
- Los insumos que llegan a su mínimo se avisan en **Inventario** y en la pantalla de **Cocina**.
- El stock se actualiza con **Ingreso** (llegó mercadería, se suma) o **Conteo** (lo que hay de verdad, reemplaza). Si al cocinar el sistema creía que no alcanzaba, no detiene a la cocina: deja el insumo en 0 y avisa que hay que contar.
- Un plato sin receta no se controla; el botón **Disponible / Agotado** de la carta sigue funcionando.

Todavía no se guarda un historial de ingresos y conteos (quién cambió el stock y cuándo).

Si ya tenías la base de datos creada, actualízala **sin borrar nada** (la API lo necesita). Este comando también agrega a la carta los platos nuevos de la carta inicial, con sus insumos y recetas, sin tocar tus platos, tu stock ni lo que hayas eliminado:

```bash
cd backend
npm run db:actualizar
```

### Eliminar un plato

**Eliminar** en la carta no borra el plato de la base: lo marca como *retirado*. Deja de aparecer en la carta y no se puede volver a pedir, pero las cuentas y los reportes anteriores no cambian. La base de datos además impide borrar un plato que ya se pidió. Para quitarlo solo por un rato usa el botón **Agotado** (un plato eliminado no se recupera desde la pantalla).

## Reportes (solo administración)

En **Reportes** el administrador elige un rango de fechas (hoy, 7, 14 o 30 días, o fechas exactas) y ve:

- **Cuánto se vende:** ventas totales (pagos confirmados), mesas atendidas, ticket promedio, ventas por día, ventas por medio de pago (Yape, Plin, efectivo, tarjeta) y los platos más pedidos.
- **Cuánto se pierde:** dinero de las mesas que se fueron sin pagar, su porcentaje sobre lo que se debía cobrar, y el detalle de cada caso (mesa, piso, monto y quién lo registró).
- **Qué tan rápido se atiende, por piso:** minutos de la cocina (desde que se hace el pedido hasta que está listo), minutos de entrega (de listo a la mesa), pedidos lentos (más de 30 min en llegar) y cuánto tarda un mozo en responder cuando el cliente lo llama (demorada = más de 3 min).
- **Tiempos por cocinero:** pedidos y platos que preparó cada cocinero, su tiempo promedio de preparación y su pedido más lento, junto al promedio de toda la cocina. La preparación se mide desde que toca **Empezar** (o toma el pedido de otro) hasta **Listo**: no incluye la espera antes de empezar ni la entrega del mozo, y si alguien rescata un pedido que otro empezó, solo se le cuenta desde que lo tomó. Se marca en rojo a quien tarda más de 30 % sobre el promedio de la cocina, con 5 pedidos o más. Los pedidos anteriores a este reporte no tienen cocinero y se avisan aparte. El asistente administrativo no recibe estos datos (llevan nombres del personal).
- Un **resumen en palabras** arriba señala el piso con más pérdidas y el más lento. Los valores malos se marcan en rojo.

Un detalle al interpretar los tiempos: en el primer pedido de una mesa nueva, el tiempo de cocina incluye la espera de la confirmación del mozo (ver *Protección contra pedidos falsos*), así que parte de esa demora es del mozo y no de la cocina.

Para ver los reportes con datos sin esperar días de operación, genera un historial inventado:

```bash
cd backend
npm run db:historial          # últimos 14 días  ·  npm run db:historial -- 30 para 30 días
```

El historial simula que la terraza (3.er piso) es más lenta y pierde más clientes. No borra nada; si quieres empezar de cero usa `npm run db:seed`.

### Asistente administrativo

En **Reportes → Asistente administrativo**, pregunta cómo usar la aplicación o elige un período para consultar ventas, platos, pérdidas y tiempos de atención. El backend valida el tema con OpenRouter antes de enviar las métricas agregadas para las preguntas de reportes. Configura `OPENROUTER_API_KEY` en `backend/.env` y reinicia el backend. El modelo predeterminado es `openai/gpt-4.1-mini` y se puede cambiar con `OPENROUTER_MODEL`.

Para ensayarlo con datos ficticios en Windows, usa la base `menu_app_asistente_demo`. Si necesitas crearla de nuevo, ejecuta `source database/setup-asistente-demo.sql` como administrador de MariaDB desde `backend`, después del `setup.sql` habitual. En PowerShell, desde `backend`, ejecuta lo siguiente:

```powershell
$env:DB_NAME = 'menu_app_asistente_demo'
$env:PORT = '3003'
$env:API_BIND_HOST = '127.0.0.1'
$env:FRONTEND_URL = 'http://localhost:5174'
# Solo para cargar una base de demostración vacía:
# npm.cmd run db:seed
# npm.cmd run db:historial -- 14
npm.cmd start
```

En otra ventana de PowerShell, desde `frontend`:

```powershell
$env:API_PROXY_TARGET = 'http://127.0.0.1:3003'
npm.cmd run build
npm.cmd run preview -- --host localhost --port 5174 --strictPort
```

Abre [localhost:5174](http://localhost:5174) e ingresa como `admin@restaurante.test` con `demo1234`. Selecciona **14 días** y prueba «¿En qué piso se perdió más dinero?» o «¿Qué piso tardó más en entregar los pedidos?».

## Diseño

Paleta **carbón y ají**: carbón (`#1d1d20`) para botones y lo seleccionado, **ají amarillo** (`#f5a31a`) como único acento (lo que pide atención y la barra "Ver mi pedido"), **rocoto** (`#d64035`) para lo urgente y los errores, y un verde discreto solo para estados buenos (listo, confirmado, a tiempo). Fondo cálido `#f5f4f1` con tarjetas blancas redondeadas: las fotos de los platos son las protagonistas.

- **Cliente (celular):** portada con un plato de la carta, categorías con foto, platos en cuadrícula con botón `+`, barra de pestañas abajo (Carta, Pedido, Estado, Cuenta) y avance del pedido paso a paso. El pago se elige con fichas (Yape, Plin, efectivo, tarjeta).
- **Personal:** menú lateral para administración, saludo y usuario arriba; indicadores con número grande en mozo, cocina, caja y reportes. Los pedidos se muestran como tickets: la franja de arriba pasa de verde a amarillo (10 min) y a rojo (20 min).
- Todo el diseño vive en `frontend/src/tema.css`, que ajusta las variables de Bootstrap; los componentes siguen usando sus clases.

## Stack

| Parte | Tecnología |
|---|---|
| Backend | Node.js + Express 5 |
| Base de datos | MySQL 8 o MariaDB |
| ORM | Sequelize |
| Autenticación | JWT (`jsonwebtoken`) + `bcryptjs` |
| Frontend | React + Vite + React Router |
| Estilos | Bootstrap 5 + tema propio (`src/tema.css`) y tipografía Plus Jakarta Sans (`@fontsource-variable`, sin depender de Google Fonts) |
| Formularios | Formik + Yup |
| QR | `qrcode` |
| Despliegue | Docker Compose |

## Estructura

```
menu-app-project/
├── backend/
│   ├── database/setup.sql     crea la base y el usuario (una sola vez)
│   └── src/
│       ├── config/            conexión a la base de datos
│       ├── models/            tablas (Sequelize) y sus relaciones en index.js
│       ├── controllers/       lógica de cada ruta
│       ├── routes/            URLs de la API
│       ├── middlewares/       login (JWT), permisos por rol y errores
│       ├── utils/             cuenta, inventario, carta, fotos y conexión con OpenRouter
│       ├── facturacion/       boletas y facturas: XML, firma, SUNAT, PDF, correo y reintentos
│       ├── database/          seed.js (datos base), inventario.js e historial.js (datos de ejemplo)
│       ├── app.js             configuración de Express
│       └── server.js          punto de entrada
├── frontend/
│   └── src/
│       ├── pages/             una carpeta por tipo de usuario: cliente, admin, mozo, cocina, caja
│       ├── components/        menú lateral, rutas protegidas, tickets de pedido, indicadores y carrito
│       ├── tema.css           diseño de toda la app: colores, tarjetas, carta del cliente, tickets
│       ├── hooks/             useIntervalo (actualización automática)
│       ├── context/           sesión del empleado
│       └── api.js             cliente HTTP (axios)
└── docker-compose.yml
```

## Modelo de datos

![Modelo de datos](docs/img/modelo-datos.png)

En resumen:

```
Piso 1──* Mesa 1──* Cuenta 1──* Pedido 1──* DetallePedido *──1 Plato 1──* Ingrediente *──1 Insumo
 │                     └──* Pago
 └──* Empleado (mozos)          Mesa 1──* Llamada
```

- **Cuenta:** la visita de un grupo a una mesa. Estados: `abierta`, `cerrada` (pagó todo) o `fuga` (se fue sin pagar).
- **Pago:** los pagos por Yape o Plin quedan `pendiente` hasta que el mozo o la caja ven la notificación en el celular del negocio.
- **Comprobante:** la boleta (03) o factura (01) de una cuenta, con su XML firmado, la constancia (CDR) de SUNAT y el estado de envío (`pendiente`, `aceptado`, `rechazado`, `simulado`, `anulado`). `SerieComprobante` lleva el último número de cada serie y modo. Los datos que pide el cliente (DNI/RUC) se guardan en la propia cuenta.

## Cómo ejecutarlo (sin Docker)

Requisitos: Node.js 20 o superior y MySQL o MariaDB.

1. **Base de datos** (una sola vez):
   ```bash
   sudo mariadb < backend/database/setup.sql
   ```
2. **Backend** (en `.env` también puedes cambiar el nombre del restaurante y el número de Yape/Plin):
   ```bash
   cd backend
   cp .env.example .env      # y cambia JWT_SECRET
   npm install
   npm run db:seed           # crea las tablas y carga datos de prueba (borra lo que haya)
   # npm run db:sync         # si cambiaste un modelo: agrega columnas nuevas SIN borrar datos
   npm run dev               # http://localhost:3001
   ```
3. **Frontend** (en otra terminal):
   ```bash
   cd frontend
   npm install
   npm run dev               # http://localhost:5173
   ```

### Con Docker
```bash
docker compose up -d --build
docker compose exec api npm run db:seed
cd frontend && npm install && npm run dev
```

## Datos de prueba

El seed crea 3 pisos, 24 mesas (8 por piso), 31 platos (6 entradas, 14 fondos, 6 bebidas y 5 postres) con sus recetas, 34 insumos y 11 empleados. **Todos usan la contraseña `demo1234`.**

| Rol | Correo | Piso |
|---|---|---|
| Administración | admin@restaurante.test | — |
| Caja | caja@restaurante.test | — |
| Cocina | cocina1@, cocina2@, cocina3@restaurante.test | — |
| Mozos | mozo1@ y mozo2@restaurante.test | 1.er piso |
| Mozos | mozo3@ y mozo4@restaurante.test | 2.º piso |
| Mozos | mozo5@ y mozo6@restaurante.test | 3.er piso |

Para ver la carta como cliente: ingresa como administración → **Mesas y QR** → elige una mesa → **Abrir como cliente**.

**Probar un pedido completo:** abre la carta de una mesa del 2.º piso (por ejemplo la 12) y envía un pedido. En otra pestaña ingresa como `mozo3@restaurante.test` (2.º piso) y toca **Aceptar**. Luego ingresa como `cocina1@restaurante.test` y toca **Empezar** y **Listo**. Vuelve como `mozo3` y toca **Entregado**. Para pagar, abre la pestaña **Cuenta** en la carta del cliente; confirma el pago como `mozo3` (**Llegó**) o cobra el resto como `caja@restaurante.test`. Para ver los reportes con datos, ejecuta `npm run db:historial` y entra como `admin@restaurante.test` → **Reportes**. La sesión del personal es una por navegador: usa una ventana de incógnito si quieres tener cocina y mozo abiertos a la vez.

**Probar con el celular:** conéctalo al mismo WiFi y cambia `FRONTEND_URL` en `backend/.env` por la IP de tu computadora (por ejemplo `http://192.168.1.10:5173`). Reinicia el backend y escanea el QR desde la pantalla.

**Probar desde otra red:** ejecuta `npm run build` en `frontend` y `npm run menu:publico` en `backend`. En otra terminal, inicia `cloudflared tunnel --url http://127.0.0.1:3002`. Pon la URL HTTPS que devuelve el túnel en `PUBLIC_MENU_URL` en `backend/.env`, reinicia la API del personal y vuelve a abrir el QR en **Mesas y QR**. El enlace temporal funciona mientras la PC, la base de datos, el menú público y el túnel sigan activos. Si vuelves a crear el túnel, actualiza la URL y los QR.

## API

| Método | Ruta | Quién |
|---|---|---|
| GET | `/api/salud` | público |
| POST | `/api/auth/login` | público |
| GET | `/api/auth/yo` | personal |
| GET | `/api/publico/mesas/:token` | cliente (QR) |
| POST | `/api/publico/mesas/:token/pedidos` | cliente (QR) |
| GET | `/api/publico/mesas/:token/pedidos` | cliente (QR) |
| GET / POST | `/api/publico/mesas/:token/llamadas` | cliente (QR) |
| POST | `/api/publico/mesas/:token/asistente` | cliente (QR) |
| GET | `/api/publico/imagenes/:archivo` | público |
| GET | `/api/llamadas` | mozo (solo su piso), admin |
| PATCH | `/api/llamadas/:id` | mozo, admin |
| GET | `/api/mesas/mi-piso` | mozo (solo su piso), admin |
| POST | `/api/mesas/:id/abrir` | mozo, admin |
| GET | `/api/publico/mesas/:token/cuenta` | cliente (QR) |
| POST | `/api/publico/mesas/:token/pagos` | cliente (QR) |
| PUT / DELETE | `/api/publico/mesas/:token/comprobante` | cliente (QR): datos para su boleta o factura |
| GET | `/api/publico/comprobantes/:codigo` (y `/pdf`) | cliente (código privado de su cuenta) |
| POST | `/api/publico/comprobantes/:codigo/correo` | cliente (código privado) |
| GET | `/api/cuentas` | caja, admin · mozo (su piso) |
| PATCH | `/api/cuentas/pagos/:pagoId` | caja, admin · mozo (su piso) |
| POST | `/api/cuentas/:id/pagos` | caja, admin · mozo (su piso) |
| POST | `/api/cuentas/:id/cerrar` | caja, admin · mozo (su piso) |
| POST | `/api/cuentas/:id/fuga` | caja, admin |
| GET | `/api/comprobantes`, `/api/comprobantes/estado` | caja, admin |
| POST | `/api/comprobantes/cuenta/:cuentaId` (datos y emisión), `/cuenta/:cuentaId/emitir` | caja, admin |
| GET | `/api/comprobantes/:id/pdf`, `/xml`, `/cdr` | caja, admin |
| POST | `/api/comprobantes/:id/reintentar`, `/api/comprobantes/:id/correo` | caja, admin |
| GET | `/api/reportes?desde=&hasta=` | admin |
| GET | `/api/inventario` | admin, cocina |
| POST / PUT / DELETE | `/api/inventario`, `/api/inventario/:id` | admin |
| POST | `/api/inventario/:id/stock` | admin |
| GET / PUT | `/api/inventario/recetas/:platoId` | admin |
| POST | `/api/reportes/asistente` | admin |
| GET | `/api/pedidos/cocina` | cocina, admin |
| GET | `/api/pedidos/mozo` | mozo (solo su piso), admin |
| PATCH | `/api/pedidos/:id/estado` | cocina: en_preparacion, listo (solo quien lo empezó) · mozo: pendiente (aceptar), entregado, cancelado |
| PATCH | `/api/pedidos/:id/tomar` | cocina, admin |
| GET | `/api/platos` | personal |
| POST / DELETE | `/api/platos`, `/api/platos/:id` | admin |
| PUT | `/api/platos/:id` | admin, cocina |
| PUT / DELETE | `/api/platos/:id/imagen` | admin |
| GET | `/api/faltantes` | admin (lo que piden y no está en la carta) |
| DELETE | `/api/faltantes/:termino` | admin (descartar) |
| GET | `/api/pisos` | personal |
| POST | `/api/mesas` | admin |
| GET | `/api/mesas/:id/qr` | admin |
| POST | `/api/mesas/:id/nuevo-qr` | admin |
| GET / POST | `/api/empleados` | admin |
| PATCH | `/api/empleados/:id/activo` | admin |
| PATCH | `/api/empleados/:id/cocina` | admin |

## Avance

- [x] Estructura base: modelos, login con roles, carta, mesas por piso y QR
- [x] Pedidos del cliente → cocina → mozo del piso, con seguimiento para el cliente
- [x] Llamadas al mozo y protección contra pedidos falsos
- [x] Cuenta en vivo y pagos (efectivo, tarjeta, Yape/Plin)
- [x] Alerta de mesas con saldo pendiente y registro de "se fue sin pagar"
- [x] Reportes: ventas, pérdidas y tiempos de atención por piso
- [x] Inventario: stock de insumos, recetas por plato y avisos
- [x] Fotos de los platos y asistente con IA en la carta del cliente
- [x] Boletas y facturas electrónicas con sistema propio (XML firmado y envío directo a SUNAT; probado contra el ambiente beta)
- [x] Rediseño visual: carta con fotos y pestañas tipo app, menú lateral del personal, tickets de cocina e indicadores
- [ ] (Opcional, IA) Predicción de demanda con regresión lineal y TensorFlow.js
