# Menú QR — Pedidos y pagos desde la mesa

Proyecto académico: sistema web para un restaurante de **3 pisos y 11 empleados** que pierde dinero por:

- **Mala atención:** los clientes esperan demasiado para pedir, recibir su comida o pagar, y no vuelven.
- **Descuido:** algunos clientes se van sin pagar y nadie lo nota a tiempo.

El cliente escanea el QR de su mesa, ve la carta, pide, llama al mozo y paga desde su celular. Cada mozo atiende su piso y el encargado ve los tres pisos y las mesas con saldo pendiente.

## Stack

| Parte | Tecnología |
|---|---|
| Backend | Node.js + Express 5 |
| Base de datos | MySQL 8 o MariaDB |
| ORM | Sequelize |
| Autenticación | JWT (`jsonwebtoken`) + `bcryptjs` |
| Frontend | React + Vite + React Router |
| Estilos | Bootstrap 5 |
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
│       ├── database/seed.js   datos de prueba
│       ├── app.js             configuración de Express
│       └── server.js          punto de entrada
├── frontend/
│   └── src/
│       ├── pages/             una carpeta por tipo de usuario: cliente, admin, mozo, cocina, caja
│       ├── components/        barra superior y rutas protegidas
│       ├── context/           sesión del empleado
│       └── api.js             cliente HTTP (axios)
└── docker-compose.yml
```

## Modelo de datos

```
Piso 1──* Mesa 1──* Cuenta 1──* Pedido 1──* DetallePedido *──1 Plato
 │                     └──* Pago
 └──* Empleado (mozos)          Mesa 1──* Llamada
```

- **Cuenta:** la visita de un grupo a una mesa. Estados: `abierta`, `cerrada` (pagó todo) o `fuga` (se fue sin pagar).
- **Pago:** los pagos por Yape o Plin quedan `pendiente` hasta que el mozo o la caja ven la notificación en el celular del negocio.

## Cómo ejecutarlo (sin Docker)

Requisitos: Node.js 20 o superior y MySQL o MariaDB.

1. **Base de datos** (una sola vez):
   ```bash
   sudo mariadb < backend/database/setup.sql
   ```
2. **Backend:**
   ```bash
   cd backend
   cp .env.example .env      # y cambia JWT_SECRET
   npm install
   npm run db:seed           # crea las tablas y carga datos de prueba (borra lo que haya)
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

El seed crea 3 pisos, 24 mesas (8 por piso), 13 platos y 11 empleados. **Todos usan la contraseña `demo1234`.**

| Rol | Correo | Piso |
|---|---|---|
| Administración | admin@restaurante.test | — |
| Caja | caja@restaurante.test | — |
| Cocina | cocina1@, cocina2@, cocina3@restaurante.test | — |
| Mozos | mozo1@ y mozo2@restaurante.test | 1.er piso |
| Mozos | mozo3@ y mozo4@restaurante.test | 2.º piso |
| Mozos | mozo5@ y mozo6@restaurante.test | 3.er piso |

Para ver la carta como cliente: ingresa como administración → **Mesas y QR** → elige una mesa → **Abrir como cliente**.

**Probar con el celular:** conéctalo al mismo WiFi y cambia `FRONTEND_URL` en `backend/.env` por la IP de tu computadora (por ejemplo `http://192.168.1.10:5173`). Reinicia el backend y escanea el QR desde la pantalla.

## API

| Método | Ruta | Quién |
|---|---|---|
| GET | `/api/salud` | público |
| POST | `/api/auth/login` | público |
| GET | `/api/auth/yo` | personal |
| GET | `/api/publico/mesas/:token` | cliente (QR) |
| GET | `/api/platos` | personal |
| POST / DELETE | `/api/platos`, `/api/platos/:id` | admin |
| PUT | `/api/platos/:id` | admin, cocina |
| GET | `/api/pisos` | personal |
| POST | `/api/mesas` | admin |
| GET | `/api/mesas/:id/qr` | admin |
| POST | `/api/mesas/:id/nuevo-qr` | admin |
| GET / POST | `/api/empleados` | admin |
| PATCH | `/api/empleados/:id/activo` | admin |

## Avance

- [x] Estructura base: modelos, login con roles, carta, mesas por piso y QR
- [ ] Pedidos del cliente → cocina
- [ ] Panel del mozo por piso: llamadas y platos listos
- [ ] Cuenta en vivo y pagos (efectivo, tarjeta, Yape/Plin)
- [ ] Alerta de mesas con saldo pendiente y registro de "se fue sin pagar"
- [ ] Reportes: ventas, pérdidas y tiempos de atención por piso
- [ ] (Opcional, IA) Predicción de demanda con regresión lineal y TensorFlow.js
