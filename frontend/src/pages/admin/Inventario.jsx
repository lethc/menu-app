/**
 * PÁGINA: Inventario (/admin/inventario) — solo administración
 * Controla los productos con los que se preparan los platos:
 *   - tabla de insumos: stock, reservado por pedidos aceptados, libre y mínimo
 *   - registrar ingresos de mercadería o el resultado de un conteo
 *   - recetas: cuánto usa cada plato
 * El stock baja solo cuando la cocina toca "Empezar". Se actualiza cada 10 segundos.
 */
import { useState } from 'react'
import { Formik, Form, Field, ErrorMessage } from 'formik'
import * as Yup from 'yup'
import api, { mensajeDeError } from '../../api'
import EditorReceta from '../../components/inventario/EditorReceta'
import FilaInsumo from '../../components/inventario/FilaInsumo'
import useIntervalo from '../../hooks/useIntervalo'

const numero = Yup.number().typeError('Debe ser un número').min(0, 'No puede ser negativo').required('Obligatorio')
const esquema = Yup.object({
  nombre: Yup.string().trim().required('Obligatorio'),
  unidad: Yup.string().required('Obligatorio'),
  stock: numero,
  stockMinimo: numero,
})

export default function Inventario() {
  const [insumos, setInsumos] = useState([])
  const [platos, setPlatos] = useState([])
  const [error, setError] = useState('')

  async function cargar() {
    try {
      const [resInsumos, resPlatos] = await Promise.all([api.get('/inventario'), api.get('/platos')])
      setInsumos(resInsumos.data)
      setPlatos(resPlatos.data)
    } catch (e) {
      setError(mensajeDeError(e))
    }
  }

  useIntervalo(cargar, 10000)

  // Ejecuta una acción en el backend y recarga. Devuelve true si salió bien.
  async function ejecutar(peticion) {
    setError('')
    try {
      await peticion()
      await cargar()
      return true
    } catch (e) {
      setError(mensajeDeError(e))
      return false
    }
  }

  const mover = (insumo, accion, cantidad) => ejecutar(() => api.post(`/inventario/${insumo.id}/stock`, { accion, cantidad }))
  const cambiarMinimo = (insumo, stockMinimo) => ejecutar(() => api.put(`/inventario/${insumo.id}`, { stockMinimo }))
  function eliminar(insumo) {
    if (confirm(`¿Eliminar "${insumo.nombre}" del inventario?`)) ejecutar(() => api.delete(`/inventario/${insumo.id}`))
  }
  async function crear(valores, { resetForm }) {
    if (await ejecutar(() => api.post('/inventario', valores))) resetForm()
  }

  const porComprar = insumos.filter((i) => i.bajo)
  const sinStock = platos.filter((p) => p.porciones === 0)

  return (
    <>
      <h1 className="h3 mb-3">Inventario</h1>
      {error && <div className="alert alert-danger py-2">{error}</div>}
      {porComprar.length > 0 && (
        <div className="alert alert-warning py-2">
          <strong>Hay que comprar:</strong> {porComprar.map((i) => i.nombre).join(', ')}.
          {sinStock.length > 0 && ` Platos fuera de la carta por falta de insumos: ${sinStock.map((p) => p.nombre).join(', ')}.`}
        </div>
      )}

      <div className="table-responsive carta-admin-tabla mb-4">
        <table className="table table-sm align-middle">
          <thead>
            <tr>
              <th>Insumo</th>
              <th className="text-end">Stock</th>
              <th className="text-end">Reservado</th>
              <th className="text-end">Libre</th>
              <th>Mínimo</th>
              <th>Actualizar stock</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {/* Primero lo que hay que comprar; el resto queda en orden alfabético */}
            {[...insumos].sort((a, b) => b.bajo - a.bajo).map((insumo) => (
              <FilaInsumo key={insumo.id} insumo={insumo} onMover={mover} onMinimo={cambiarMinimo} onEliminar={eliminar} />
            ))}
          </tbody>
        </table>
      </div>

      <div className="row g-4">
        <div className="col-lg-6">
          <div className="card">
            <div className="card-body">
              <h2 className="h5">Agregar insumo</h2>
              <Formik initialValues={{ nombre: '', unidad: 'kg', stock: '', stockMinimo: '' }} validationSchema={esquema} onSubmit={crear}>
                <Form className="row g-2">
                  <div className="col-8">
                    <Field name="nombre" className="form-control" placeholder="Nombre" />
                    <ErrorMessage name="nombre" component="div" className="text-danger small" />
                  </div>
                  <div className="col-4">
                    <Field as="select" name="unidad" className="form-select" aria-label="Unidad">
                      <option value="kg">kg</option>
                      <option value="l">litros</option>
                      <option value="und">unidades</option>
                    </Field>
                  </div>
                  <div className="col-6">
                    <Field name="stock" type="number" step="any" className="form-control" placeholder="Stock actual" />
                    <ErrorMessage name="stock" component="div" className="text-danger small" />
                  </div>
                  <div className="col-6">
                    <Field name="stockMinimo" type="number" step="any" className="form-control" placeholder="Stock mínimo" />
                    <ErrorMessage name="stockMinimo" component="div" className="text-danger small" />
                  </div>
                  <div className="col-12 d-grid">
                    <button type="submit" className="btn btn-primary">
                      Agregar
                    </button>
                  </div>
                </Form>
              </Formik>
            </div>
          </div>
        </div>
        <div className="col-lg-6">
          <EditorReceta platos={platos} insumos={insumos} onGuardado={cargar} />
        </div>
      </div>
    </>
  )
}
