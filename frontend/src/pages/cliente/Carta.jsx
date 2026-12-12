/**
 * PÁGINA: Carta del cliente (/mesa/:token)
 * Es lo que ve el cliente al escanear el QR de su mesa. Tiene cuatro vistas:
 *   - "carta":    los platos agrupados por categoría, con botón para agregarlos
 *   - "carrito":  lo elegido, la nota para la cocina y el botón para enviar
 *   - "pedidos":  el estado de lo que ya pidió y el total consumido
 *   - "cuenta":   lo que debe la mesa y el pago desde el celular (Yape, Plin, efectivo, tarjeta)
 *
 * Al tocar un plato se abre su ficha con la foto en grande, y si el asistente está
 * configurado aparece un botón para pedirle recomendaciones.
 *
 * El carrito se guarda en localStorage: si el cliente recarga la página o se
 * le cierra el navegador, no pierde lo que había elegido.
 */
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import api, { mensajeDeError, soles } from '../../api'
import Marca from '../../components/Marca'
import Asistente from '../../components/cliente/Asistente'
import Carrito from '../../components/cliente/Carrito'
import ControlCantidad from '../../components/cliente/ControlCantidad'
import FichaPlato from '../../components/cliente/FichaPlato'
import { esBebidaOPostre } from '../../components/cliente/categorias'
import LlamarMozo from '../../components/cliente/LlamarMozo'
import MiCuenta from '../../components/cliente/MiCuenta'
import MisPedidos from '../../components/cliente/MisPedidos'

// Lee el carrito guardado de esta mesa: { platoId: cantidad }
function leerCarrito(token) {
  try {
    return JSON.parse(localStorage.getItem(`carrito-${token}`)) || {}
  } catch {
    return {}
  }
}

export default function Carta() {
  const { token } = useParams()
  // Estados: datos = mesa y platos (null mientras carga), error = mensaje si falla.
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')
  const [vista, setVista] = useState('carta') // 'carta' | 'carrito' | 'pedidos' | 'cuenta'
  // El carrito es un objeto { platoId: cantidad }. Ejemplo: { 4: 2, 9: 1 } = 2 ceviches y 1 chicha.
  // Se pasa una función a useState para que leerCarrito se ejecute solo la primera vez.
  const [carrito, setCarrito] = useState(() => leerCarrito(token))
  const [aviso, setAviso] = useState('') // mensaje de éxito o error al enviar el pedido
  // La nota para la cocina se guarda como el carrito. También la puede completar el asistente.
  const [nota, setNota] = useState(() => localStorage.getItem(`nota-${token}`) || '')
  const [fichaId, setFichaId] = useState(null) // plato abierto en grande (null = ninguno)
  const [chatAbierto, setChatAbierto] = useState(false)
  const [completarAlAbrir, setCompletarAlAbrir] = useState(false) // el chat se abrió desde el resumen del pedido

  // Carga la carta al abrir la página.
  function cargarCarta() {
    return api
      .get(`/publico/mesas/${token}`)
      .then((res) => setDatos(res.data))
      .catch((e) => setError(mensajeDeError(e)))
  }

  useEffect(() => {
    cargarCarta()
  }, [token])

  // Cada vez que cambia el carrito, se guarda en localStorage.
  useEffect(() => {
    localStorage.setItem(`carrito-${token}`, JSON.stringify(carrito))
  }, [carrito, token])

  useEffect(() => {
    localStorage.setItem(`nota-${token}`, nota)
  }, [nota, token])

  // Mientras no hay datos se muestra un mensaje; así evitamos leer datos.mesa cuando aún es null.
  if (error) return <div className="container mt-5 alert alert-warning">{error}</div>
  if (!datos) return <div className="container mt-5 text-muted">Cargando carta…</div>

  // Cambia la cantidad de un plato. Con 0 se quita del carrito.
  function cambiarCantidad(platoId, cantidad) {
    // Se crea una COPIA del carrito ({ ...anterior }) en lugar de modificar el original:
    // React solo vuelve a dibujar la pantalla si el estado es un objeto nuevo.
    setCarrito((anterior) => {
      const nuevo = { ...anterior }
      if (cantidad <= 0) delete nuevo[platoId]
      else nuevo[platoId] = cantidad
      return nuevo
    })
  }

  // Suma unidades a lo que ya hay en el carrito (lo usa el asistente). El máximo es el del backend.
  function agregarAlCarrito(platoId, cantidad) {
    setCarrito((anterior) => ({ ...anterior, [platoId]: Math.min(20, (anterior[platoId] || 0) + cantidad) }))
  }

  // Convierte el carrito { platoId: cantidad } en líneas con los datos del plato.
  // Si un plato se agotó y ya no está en la carta, se ignora.
  const lineas = Object.entries(carrito)
    .map(([id, cantidad]) => ({ plato: datos.platos.find((p) => p.id === Number(id)), cantidad }))
    .filter((linea) => linea.plato)
  // reduce recorre la lista acumulando un valor: aquí, el total de unidades y el total en soles.
  const unidades = lineas.reduce((suma, l) => suma + l.cantidad, 0)
  const total = lineas.reduce((suma, l) => suma + l.plato.precio * l.cantidad, 0)

  const ficha = datos.platos.find((p) => p.id === fichaId)

  // Se vuelve a pedir la carta al abrir el chat: así recomienda sobre lo que hay ahora.
  function abrirChat(completar = false) {
    cargarCarta()
    setCompletarAlAbrir(completar)
    setChatAbierto(true)
  }

  // Suma una frase a la nota para la cocina (la usa el asistente). Devuelve false si no cabe.
  function agregarNota(texto) {
    const actual = nota.trim()
    if (actual.toLowerCase().includes(texto.toLowerCase())) return true
    const nueva = actual ? `${actual}; ${texto}` : texto
    if (nueva.length > 255) return false // el mismo límite que valida el backend
    setNota(nueva)
    return true
  }

  async function enviarPedido() {
    setAviso('')
    try {
      // Solo se envían ids y cantidades: el precio lo calcula el backend.
      const items = lineas.map((l) => ({ platoId: l.plato.id, cantidad: l.cantidad }))
      const { data } = await api.post(`/publico/mesas/${token}/pedidos`, { items, nota: nota.trim() })
      setCarrito({}) // vacía el carrito y lleva al cliente al seguimiento
      setNota('')
      setVista('pedidos')
      // El primer pedido de una mesa espera que el mozo confirme que está ocupada (contra pedidos falsos).
      setAviso(
        data.estado === 'por_confirmar'
          ? '¡Listo! El mozo confirmará tu pedido en un momento y pasará a la cocina.'
          : '¡Listo! Tu pedido llegó a la cocina.',
      )
    } catch (e) {
      setAviso(mensajeDeError(e))
      cargarCarta() // por si algún plato se agotó mientras elegía
    }
  }

  // Agrupa los platos por categoría: { Entradas: [...], Fondos: [...] }
  const porCategoria = {}
  for (const plato of datos.platos) {
    porCategoria[plato.categoria] ??= []
    porCategoria[plato.categoria].push(plato)
  }

  return (
    <div className="container carta-cliente">
      <Marca />
      <header className="mb-3">
        <h1 className="h3 mb-0">Mesa {datos.mesa.numero}</h1>
        <small className="text-muted">{datos.mesa.Piso.nombre}</small>
      </header>

      <LlamarMozo token={token} />

      {/* Pestañas para cambiar de vista */}
      <ul className="nav nav-pills nav-fill mb-4">
        {[
          ['carta', 'Carta'],
          ['carrito', `Pedido${unidades ? ` (${unidades})` : ''}`],
          ['pedidos', 'Estado'],
          ['cuenta', 'Cuenta'],
        ].map(([clave, texto]) => (
          <li key={clave} className="nav-item">
            <button
              type="button"
              className={`nav-link w-100 ${vista === clave ? 'active' : ''}`}
              onClick={() => {
                setVista(clave)
                setAviso('')
              }}
            >
              {texto}
            </button>
          </li>
        ))}
      </ul>

      {aviso && (
        <div className={`alert ${aviso.startsWith('¡Listo!') ? 'alert-success' : 'alert-danger'} py-2`}>
          {aviso}
        </div>
      )}

      {/* Renderizado condicional: según "vista" se muestra una sola de las tres secciones */}
      {vista === 'carta' &&
        Object.entries(porCategoria).map(([categoria, platos]) => (
          <section key={categoria} className="mb-4">
            <h2 className="h5 border-bottom pb-2">{categoria}</h2>
            <ul className="list-group">
              {platos.map((plato) => (
                <li key={plato.id} className="list-group-item d-flex justify-content-between align-items-center">
                  <button type="button" className="plato-abrir me-3" onClick={() => setFichaId(plato.id)}>
                    {plato.imagen && <img src={plato.imagen} alt="" loading="lazy" />}
                    <span>
                      <span className="fw-semibold d-block">{plato.nombre}</span>
                      {plato.descripcion && <small className="text-muted d-block">{plato.descripcion}</small>}
                      <span className="fw-semibold">{soles(plato.precio)}</span>
                    </span>
                  </button>
                  <ControlCantidad
                    cantidad={carrito[plato.id] || 0}
                    onCambiar={(c) => cambiarCantidad(plato.id, c)}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}

      {vista === 'carrito' && (
        <Carrito
          lineas={lineas}
          nota={nota}
          onNota={setNota}
          onCambiar={cambiarCantidad}
          onEnviar={enviarPedido}
          onVolver={() => setVista('carta')}
          // El botón solo aparece si el asistente está activo y al pedido le falta bebida o postre.
          onCompletar={
            datos.asistente && lineas.length > 0 && !lineas.some((l) => esBebidaOPostre(l.plato))
              ? () => abrirChat(true)
              : undefined
          }
        />
      )}

      {vista === 'pedidos' && <MisPedidos token={token} />}

      {vista === 'cuenta' && <MiCuenta token={token} />}

      {datos.asistente && vista === 'carta' && !chatAbierto && !ficha && (
        <button type="button" className={`boton-asistente ${unidades ? 'sobre-barra' : ''}`} onClick={() => abrirChat()}>
          ✦ Asistente
        </button>
      )}

      {chatAbierto && (
        <Asistente
          token={token}
          platos={datos.platos}
          carrito={carrito}
          completarAlAbrir={completarAlAbrir}
          onElegir={setFichaId}
          onAgregar={agregarAlCarrito}
          onAgregarNota={agregarNota}
          unidades={unidades}
          total={total}
          onVerPedido={() => {
            setChatAbierto(false)
            setVista('carrito')
          }}
          onCerrar={() => setChatAbierto(false)}
        />
      )}

      {/* La ficha va después del chat para quedar encima: al cerrarla se vuelve a la conversación */}
      {ficha && (
        <FichaPlato
          plato={ficha}
          cantidad={carrito[ficha.id] || 0}
          onCambiar={(c) => cambiarCantidad(ficha.id, c)}
          onCerrar={() => setFichaId(null)}
        />
      )}

      {/* Barra fija abajo: aparece en la carta cuando hay algo en el carrito */}
      {vista === 'carta' && unidades > 0 && (
        <div className="fixed-bottom p-3 bg-white border-top shadow">
          <div className="container" style={{ maxWidth: 640 }}>
            <button type="button" className="btn btn-success btn-lg w-100" onClick={() => setVista('carrito')}>
              Ver mi pedido ({unidades}) · {soles(total)}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
