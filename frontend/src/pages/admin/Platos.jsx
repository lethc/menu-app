/**
 * PÁGINA: Administración de la carta (/admin/platos)
 * Ejemplo completo de CRUD en React:
 *   - Leer:       cargar() trae los platos al abrir la página (useEffect).
 *   - Crear:      formulario con Formik + Yup.
 *   - Actualizar: botón Disponible / Agotado (además, sin insumos el plato sale solo de la carta).
 *   - Fotos:      se suben desde la columna Foto (las ve el cliente en la carta).
 *   - Eliminar:   botón Eliminar, con confirmación (retira el plato sin borrar su historial).
 *   - Sugerencias: arriba se ven los platos que los clientes pidieron y no existen (FaltantesAdmin).
 * Después de cada cambio se vuelve a llamar a cargar() para mostrar la lista actualizada.
 */
import { useEffect, useState } from 'react'
import { Formik, Form, Field, ErrorMessage } from 'formik'
import * as Yup from 'yup'
import api, { mensajeDeError, soles } from '../../api'
import FotoAdmin from '../../components/FotoAdmin'
import FaltantesAdmin from '../../components/FaltantesAdmin'

const esquema = Yup.object({
  nombre: Yup.string().required('Obligatorio'),
  categoria: Yup.string().required('Obligatorio'),
  precio: Yup.number().typeError('Debe ser un número').positive('Debe ser mayor que 0').required('Obligatorio'),
  descripcion: Yup.string(),
})

export default function Platos() {
  const [platos, setPlatos] = useState([])
  const [error, setError] = useState('')
  const [sugerido, setSugerido] = useState('') // nombre que viene de "Lo que piden y no está en la carta"
  const [altas, setAltas] = useState(0) // cuenta los platos agregados para refrescar esa lista

  async function cargar() {
    try {
      const { data } = await api.get('/platos')
      setPlatos(data)
    } catch (e) {
      setError(mensajeDeError(e))
    }
  }

  // El arreglo vacío [] significa "ejecutar solo una vez, al abrir la página".
  useEffect(() => {
    cargar()
  }, [])

  // Formik llama a esta función con los valores del formulario ya validados por Yup.
  async function crear(valores, { resetForm }) {
    setError('')
    try {
      await api.post('/platos', valores)
      resetForm()
      setSugerido('')
      setAltas((n) => n + 1)
      cargar()
    } catch (e) {
      setError(mensajeDeError(e))
    }
  }

  // Lleva el nombre al formulario y lo muestra: solo falta la categoría y el precio.
  function pasarAlFormulario(nombre) {
    setSugerido(nombre)
    document.getElementById('agregar-plato')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  async function cambiarDisponible(plato) {
    await api.put(`/platos/${plato.id}`, { disponible: !plato.disponible })
    cargar()
  }

  async function eliminar(plato) {
    if (!confirm(`¿Eliminar "${plato.nombre}" de la carta? Los pedidos anteriores y los reportes se conservan.`)) return
    await api.delete(`/platos/${plato.id}`)
    cargar()
  }

  return (
    <>
      <h1 className="h3 mb-4">Carta</h1>
      {error && <div className="alert alert-danger">{error}</div>}

      <FaltantesAdmin version={altas} onAgregar={pasarAlFormulario} />

      <div className="card mb-4" id="agregar-plato">
        <div className="card-body">
          <h2 className="h6 mb-3">Agregar plato</h2>
          <Formik
            initialValues={{ nombre: sugerido, categoria: '', precio: '', descripcion: '' }}
            enableReinitialize
            validationSchema={esquema}
            onSubmit={crear}
          >
            <Form className="row g-2 align-items-start">
              <div className="col-md-3">
                <Field name="nombre" className="form-control" placeholder="Nombre" />
                <ErrorMessage name="nombre" component="div" className="text-danger small" />
              </div>
              <div className="col-md-2">
                <Field name="categoria" className="form-control" placeholder="Categoría" list="categorias" />
                {/* datalist sugiere las categorías que ya existen mientras se escribe */}
                <datalist id="categorias">
                  {[...new Set(platos.map((p) => p.categoria))].map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
                <ErrorMessage name="categoria" component="div" className="text-danger small" />
              </div>
              <div className="col-md-2">
                <Field name="precio" type="number" step="0.10" className="form-control" placeholder="Precio S/" />
                <ErrorMessage name="precio" component="div" className="text-danger small" />
              </div>
              <div className="col-md-3">
                <Field name="descripcion" className="form-control" placeholder="Descripción (opcional)" />
              </div>
              <div className="col-md-2 d-grid">
                <button type="submit" className="btn btn-primary">
                  Agregar
                </button>
              </div>
            </Form>
          </Formik>
        </div>
      </div>

      <div className="table-responsive carta-admin-tabla">
        <table className="table table-hover bg-white align-middle">
          <thead>
            <tr>
              <th>Foto</th>
              <th>Plato</th>
              <th>Categoría</th>
              <th className="text-end">Precio</th>
              <th>Estado</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {platos.map((plato) => (
              <tr key={plato.id}>
                <td>
                  <FotoAdmin plato={plato} onCambio={cargar} onError={setError} />
                </td>
                <td>
                  {plato.nombre}
                  {plato.descripcion && <div className="small text-muted">{plato.descripcion}</div>}
                </td>
                <td>{plato.categoria}</td>
                <td className="text-end">{soles(plato.precio)}</td>
                <td>
                  <button
                    type="button"
                    className={`btn btn-sm ${plato.disponible ? 'btn-success' : 'btn-outline-secondary'}`}
                    onClick={() => cambiarDisponible(plato)}
                  >
                    {plato.disponible ? 'Disponible' : 'Agotado'}
                  </button>
                  {/* Lo que dice el inventario (solo platos con receta; ver la página Inventario) */}
                  {plato.porciones === 0 && <div className="badge text-bg-warning d-block mt-1">Sin insumos</div>}
                  {plato.porciones > 0 && <div className="small text-muted mt-1">Alcanza para {plato.porciones}</div>}
                </td>
                <td className="text-end">
                  <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => eliminar(plato)}>
                    Eliminar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
