/**
 * PÁGINA: Equipo de cocina (/admin/cocinas)
 * Cada cuenta de cocina es una cocina con nombre propio. Aquí el administrador decide cómo se ve cada una:
 *   - Por número (lo predeterminado): "Cocina 1", "Cocina 2"… Sirve cuando varias cocinas comparten piso.
 *   - Por piso: "Cocina · Segundo piso". Esa cocina solo recibe los pedidos de ese piso.
 * Los pisos que no tienen una cocina propia mandan sus pedidos a todas las cocinas, para que ninguno se pierda.
 * El nombre se ve en la pantalla de cocina y en la del mozo ("Lo prepara Cocina 2 · Lucía").
 */
import { useCallback, useEffect, useState } from 'react'
import { Formik, Form, Field, ErrorMessage } from 'formik'
import * as Yup from 'yup'
import api, { mensajeDeError } from '../../api'

const esquema = Yup.object({
  etiqueta: Yup.string().oneOf(['numero', 'piso']).required(),
  numero: Yup.number().when('etiqueta', {
    is: 'numero',
    then: (s) => s.typeError('Escribe un número').integer('Debe ser un número entero').min(1, 'Desde 1').max(99, 'Hasta 99').required('Obligatorio'),
    otherwise: (s) => s.nullable(),
  }),
  pisoId: Yup.string().when('etiqueta', { is: 'piso', then: (s) => s.required('Elige un piso'), otherwise: (s) => s.nullable() }),
})

// Cómo quedará el nombre con lo que está elegido en el formulario (misma regla que usa el servidor).
function vistaPrevia({ etiqueta, numero, pisoId }, pisos) {
  if (etiqueta === 'piso') {
    const piso = pisos.find((p) => String(p.id) === String(pisoId))
    return piso ? `Cocina · ${piso.nombre}` : 'Cocina · (elige un piso)'
  }
  return numero ? `Cocina ${numero}` : 'Cocina'
}

function FilaCocina({ cocina, pisos, onGuardada }) {
  const [mensaje, setMensaje] = useState(null) // { tipo: 'success' | 'danger', texto }

  async function guardar(valores, { resetForm }) {
    setMensaje(null)
    try {
      await api.patch(`/empleados/${cocina.id}/cocina`, {
        etiqueta: valores.etiqueta,
        numero: valores.etiqueta === 'numero' ? Number(valores.numero) : undefined,
        pisoId: valores.etiqueta === 'piso' ? Number(valores.pisoId) : undefined,
      })
      setMensaje({ tipo: 'success', texto: 'Guardado' })
      await onGuardada()
      resetForm({ values: valores })
    } catch (e) {
      setMensaje({ tipo: 'danger', texto: mensajeDeError(e) })
    }
  }

  return (
    <Formik
      enableReinitialize
      validationSchema={esquema}
      onSubmit={guardar}
      initialValues={{
        etiqueta: cocina.cocinaEtiqueta,
        numero: cocina.cocinaNumero ?? '',
        pisoId: cocina.pisoId ? String(cocina.pisoId) : '',
      }}
    >
      {({ values, dirty, isSubmitting }) => (
        <Form className="card mb-3">
          <div className="card-body">
            <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
              <div>
                <div className="fw-bold">{cocina.nombre}</div>
                <div className="small text-muted">{cocina.email}</div>
              </div>
              <span className="badge text-bg-dark fs-6" aria-label="Así se verá">
                {vistaPrevia(values, pisos)}
              </span>
            </div>

            <div className="row g-2 align-items-start">
              <div className="col-sm-4">
                <label className="form-label small mb-1" htmlFor={`etiqueta-${cocina.id}`}>Cómo se ve</label>
                <Field as="select" id={`etiqueta-${cocina.id}`} name="etiqueta" className="form-select">
                  <option value="numero">Por número</option>
                  <option value="piso">Por piso</option>
                </Field>
              </div>

              {values.etiqueta === 'numero' ? (
                <div className="col-sm-3">
                  <label className="form-label small mb-1" htmlFor={`numero-${cocina.id}`}>Número</label>
                  <Field id={`numero-${cocina.id}`} name="numero" type="number" min="1" max="99" className="form-control" />
                  <ErrorMessage name="numero" component="div" className="text-danger small" />
                </div>
              ) : (
                <div className="col-sm-5">
                  <label className="form-label small mb-1" htmlFor={`piso-${cocina.id}`}>Piso que atiende</label>
                  <Field as="select" id={`piso-${cocina.id}`} name="pisoId" className="form-select">
                    <option value="">Elige un piso…</option>
                    {pisos.map((piso) => (
                      <option key={piso.id} value={piso.id}>{piso.nombre}</option>
                    ))}
                  </Field>
                  <ErrorMessage name="pisoId" component="div" className="text-danger small" />
                </div>
              )}

              <div className="col-sm-auto d-flex align-items-end" style={{ minHeight: 58 }}>
                <button type="submit" className="btn btn-primary" disabled={!dirty || isSubmitting}>
                  Guardar
                </button>
              </div>
            </div>

            {mensaje && <div className={`small mt-2 text-${mensaje.tipo}`} role="status">{mensaje.texto}</div>}
          </div>
        </Form>
      )}
    </Formik>
  )
}

export default function EquipoCocina() {
  const [cocinas, setCocinas] = useState(null)
  const [pisos, setPisos] = useState([])
  const [error, setError] = useState('')

  const cargar = useCallback(async () => {
    try {
      const [empleados, resPisos] = await Promise.all([api.get('/empleados'), api.get('/pisos')])
      setCocinas(empleados.data.filter((e) => e.rol === 'cocina' && e.activo).sort((a, b) => (a.cocinaNumero ?? 0) - (b.cocinaNumero ?? 0)))
      setPisos(resPisos.data)
      setError('')
    } catch (e) {
      setError(mensajeDeError(e))
    }
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  // Pisos que ya tienen una cocina propia; los demás envían sus pedidos a todas las cocinas.
  const conCocinaPropia = new Set((cocinas || []).filter((c) => c.cocinaEtiqueta === 'piso' && c.pisoId).map((c) => c.pisoId))
  const sinCocinaPropia = pisos.filter((p) => !conCocinaPropia.has(p.id))

  return (
    <>
      <h1 className="h3 mb-2">Equipo de cocina</h1>
      <p className="text-muted">
        Elige cómo se llama cada cocina. <strong>Por número</strong> («Cocina 1», «Cocina 2»…) es lo predeterminado y sirve
        aunque varias cocinas compartan piso. <strong>Por piso</strong> («Cocina · Segundo piso») hace que esa cocina reciba
        solo los pedidos de ese piso.
      </p>
      {error && <div className="alert alert-danger">{error}</div>}
      {cocinas && cocinas.length === 0 && <p className="text-muted">No hay cuentas de cocina activas.</p>}

      <div className="row">
        <div className="col-lg-8">
          {(cocinas || []).map((cocina) => (
            <FilaCocina key={cocina.id} cocina={cocina} pisos={pisos} onGuardada={cargar} />
          ))}
        </div>
        <div className="col-lg-4">
          {cocinas && cocinas.length > 0 && (
            <div className="card">
              <div className="card-body">
                <h2 className="h6">¿A qué cocina llega cada piso?</h2>
                <ul className="list-unstyled small mb-2">
                  {pisos.map((piso) => {
                    const propia = cocinas.find((c) => c.cocinaEtiqueta === 'piso' && c.pisoId === piso.id)
                    return (
                      <li key={piso.id} className="mb-1">
                        <strong>{piso.nombre}:</strong> {propia ? propia.etiquetaCocina : 'todas las cocinas'}
                      </li>
                    )
                  })}
                </ul>
                {sinCocinaPropia.length > 0 && (
                  <p className="small text-muted mb-0">
                    Un piso sin cocina propia envía sus pedidos a todas las cocinas, para que ninguno se pierda.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
