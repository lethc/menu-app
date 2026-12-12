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
  const [categoria, setCategoria] = useState(null) // categoría elegida en la carta (null = todas)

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
  if (error) return <div className="carta-cliente"><div className="alert alert-warning mt-5">{error}</div></div>
  if (!datos) return <div className="carta-cliente text-muted pt-5">Cargando la carta…</div>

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
  // Foto de la portada: el lomo saltado si está en la carta; si no, el primer fondo con foto.
  const destacado =
    datos.platos.find((p) => p.imagen && /lomo saltado/i.test(p.nombre)) ||
    datos.platos.find((p) => p.imagen && /fondo/i.test(p.categoria)) ||
    datos.platos.find((p) => p.imagen)
  const hora = new Date().getHours()
  const saludo = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches'
  const secciones = Object.entries(porCategoria).filter(([nombre]) => !categoria || nombre === categoria)

  function irA(nuevaVista) {
    setVista(nuevaVista)
    setAviso('')
    window.scrollTo({ top: 0 })
  }

  return (
    <div className="carta-cliente">
      <header className="carta-arriba">
        <Marca />
        <div className="chip-mesa">
          <strong>Mesa {datos.mesa.numero}</strong>
          <span>{datos.mesa.Piso.nombre}</span>
        </div>
      </header>

      {aviso && (
        <div className={`alert ${aviso.startsWith('¡Listo!') ? 'alert-success' : 'alert-danger'} py-2`}>
          {aviso}
        </div>
      )}

      {vista === 'carta' && (
        <>
          <section
            className="portada"
            style={destacado ? { backgroundImage: `url(${destacado.imagen})` } : undefined}
            aria-label="Bienvenida"
          >
            <p className="mb-1">{saludo}</p>
            <h1>¿Qué se te antoja hoy?</h1>
            <p>Elige tus platos, envíalos a la cocina y sigue tu pedido desde aquí.</p>
            {destacado && (
              <button type="button" className="btn btn-sm" onClick={() => setFichaId(destacado.id)}>
                Ver {destacado.nombre}
              </button>
            )}
          </section>

          <LlamarMozo token={token} />

          {/* Categorías: cada una con la foto de uno de sus platos */}
          <nav className="categorias" aria-label="Categorías de la carta">
            <button type="button" className="categoria" aria-pressed={!categoria} onClick={() => setCategoria(null)}>
              <span className="categoria-todo" aria-hidden="true">🍽️</span>
              Todo
            </button>
            {Object.entries(porCategoria).map(([nombre, platos]) => {
              const foto = platos.find((p) => p.imagen)?.imagen
              return (
                <button
                  key={nombre}
                  type="button"
                  className="categoria"
                  aria-pressed={categoria === nombre}
                  onClick={() => setCategoria(categoria === nombre ? null : nombre)}
                >
                  {foto ? <img src={foto} alt="" loading="lazy" /> : <span className="categoria-todo" aria-hidden="true">🍴</span>}
                  {nombre}
                </button>
              )
            })}
          </nav>

          {secciones.map(([nombre, platos]) => (
            <section key={nombre} className="seccion-carta">
              <h2>
                {nombre} <small>{platos.length} platos</small>
              </h2>
              <ul className="platos">
                {platos.map((plato) => (
                  <li key={plato.id} className={`plato ${carrito[plato.id] ? 'en-pedido' : ''}`}>
                    <button type="button" className="plato-foto" onClick={() => setFichaId(plato.id)} aria-label={`Ver ${plato.nombre}`} tabIndex={-1}>
                      {plato.imagen && <img src={plato.imagen} alt="" loading="lazy" />}
                    </button>
                    <div className="plato-cuerpo">
                      <button type="button" className="plato-nombre" onClick={() => setFichaId(plato.id)}>
                        {plato.nombre}
                      </button>
                      {plato.descripcion && <p className="plato-descripcion">{plato.descripcion}</p>}
                      <div className="plato-pie">
                        <span className="plato-precio">{soles(plato.precio)}</span>
                        <ControlCantidad
                          cantidad={carrito[plato.id] || 0}
                          nombre={plato.nombre}
                          onCambiar={(c) => cambiarCantidad(plato.id, c)}
                        />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}

      {vista === 'carrito' && (
        <>
          <h1 className="titulo-vista">Tu pedido</h1>
          <Carrito
            lineas={lineas}
            nota={nota}
            onNota={setNota}
            onCambiar={cambiarCantidad}
            onEnviar={enviarPedido}
            onVolver={() => irA('carta')}
            // El botón solo aparece si el asistente está activo y al pedido le falta bebida o postre.
            onCompletar={
              datos.asistente && lineas.length > 0 && !lineas.some((l) => esBebidaOPostre(l.plato))
                ? () => abrirChat(true)
                : undefined
            }
          />
        </>
      )}

      {vista === 'pedidos' && (
        <>
          <h1 className="titulo-vista">Estado de tus pedidos</h1>
          <MisPedidos token={token} />
        </>
      )}

      {vista === 'cuenta' && (
        <>
          <h1 className="titulo-vista">Tu cuenta</h1>
          <div className="mb-3"><LlamarMozo token={token} /></div>
          <MiCuenta token={token} />
        </>
      )}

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
            irA('carrito')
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

      {/* Aparece en la carta cuando hay algo en el pedido */}
      {vista === 'carta' && unidades > 0 && (
        <button type="button" className="ver-pedido" onClick={() => irA('carrito')}>
          <span>
            <span className="contador">{unidades}</span>
            Ver mi pedido
          </span>
          <span>{soles(total)}</span>
        </button>
      )}

      {/* Pestañas de la mesa, fijas abajo como en una app */}
      <nav className="barra-mesa" aria-label="Secciones de tu mesa">
        {PESTANAS.map(({ clave, texto, icono }) => (
          <button
            key={clave}
            type="button"
            className="pestana"
            aria-current={vista === clave ? 'page' : undefined}
            onClick={() => irA(clave)}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d={icono} />
            </svg>
            {texto}
            {clave === 'carrito' && unidades > 0 && <span className="burbuja-contador">{unidades}</span>}
          </button>
        ))}
      </nav>
    </div>
  )
}

// Pestañas de la barra inferior con su icono (trazos SVG de 24 × 24).
const PESTANAS = [
  { clave: 'carta', texto: 'Carta', icono: 'M12 6Q8 3 3 4.5v14q5-1.5 9 1.5 4-3 9-1.5v-14Q16 3 12 6z M12 6v14' },
  { clave: 'carrito', texto: 'Pedido', icono: 'M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z M9 8V6a3 3 0 0 1 6 0v2' },
  { clave: 'pedidos', texto: 'Estado', icono: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3 2' },
  { clave: 'cuenta', texto: 'Cuenta', icono: 'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6 M9 16h3' },
]
