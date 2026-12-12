/**
 * COMPONENTE: FormDatosComprobante
 * Formulario (Formik + Yup) para escribir los datos de la boleta o la factura. Lo usan el cliente
 * desde su celular y la caja. Tres opciones:
 *   - Boleta sin datos ("Clientes varios"): no hace falta escribir nada.
 *   - Boleta con documento (DNI, carné de extranjería o pasaporte).
 *   - Factura con RUC (la razón social se escribe: no hay una consulta gratuita para traerla sola).
 * Props:
 *   - inicial:   lo que ya estaba guardado (o null)
 *   - consumido: total actual de la cuenta (con más de "limite", la boleta exige documento)
 *   - limite:    S/ 700
 *   - puedeCorreo: si el negocio puede enviar correos (si no, no se ofrece)
 *   - onGuardar: (peticion) envía los datos; devuelve una promesa (si falla, lanza el error)
 *   - onCancelar
 */
import { useState } from 'react'
import { Formik, Form, Field, ErrorMessage } from 'formik'
import { mensajeDeError } from '../../api'
import { DOCUMENTOS_PERSONA, aPeticion, esquemaComprobante, valoresIniciales } from '../../validacionesComprobante'

const OPCIONES = [
  ['varios', 'Boleta sin datos'],
  ['dni', 'Boleta con documento'],
  ['factura', 'Factura con RUC'],
]

export default function FormDatosComprobante({ inicial, consumido, limite, puedeCorreo, onGuardar, onCancelar, textoBoton = 'Guardar' }) {
  const [error, setError] = useState('')

  return (
    <Formik
      initialValues={valoresIniciales(inicial)}
      validationSchema={esquemaComprobante(consumido, limite)}
      onSubmit={async (valores) => {
        setError('')
        try {
          await onGuardar(aPeticion(valores))
        } catch (e) {
          setError(mensajeDeError(e))
        }
      }}
    >
      {({ values, isSubmitting, errors, touched, setFieldValue, setTouched }) => (
        <Form className="border rounded p-2 bg-light" noValidate>
          <div className="btn-group w-100 mb-2" role="group" aria-label="Tipo de comprobante">
            {OPCIONES.map(([clave, texto]) => (
              <button
                key={clave}
                type="button"
                className={`btn btn-sm ${values.opcion === clave ? 'btn-dark' : 'btn-outline-dark'}`}
                onClick={() => {
                  setFieldValue('opcion', clave)
                  setTouched({}, false) // al cambiar de opción no se muestran errores de campos que aún no se llenan
                }}
              >
                {texto}
              </button>
            ))}
          </div>
          {errors.opcion && <div className="text-danger small mb-2">{errors.opcion}</div>}

          {values.opcion === 'varios' && (
            <p className="small text-muted mb-2">Se emite a nombre de «Clientes varios».</p>
          )}

          {values.opcion === 'dni' && (
            <div className="mb-2">
              <label className="form-label small mb-0" htmlFor="docTipo">Documento</label>
              <Field id="docTipo" as="select" name="docTipo" className="form-select form-select-sm">
                {DOCUMENTOS_PERSONA.map(([valor, texto]) => (
                  <option key={valor} value={valor}>{texto}</option>
                ))}
              </Field>
            </div>
          )}

          {values.opcion !== 'varios' && (
            <>
              <div className="mb-2">
                <label className="form-label small mb-0" htmlFor="docNumero">
                  {values.opcion === 'factura' ? 'RUC' : 'Número de documento'}
                </label>
                <Field
                  id="docNumero"
                  name="docNumero"
                  inputMode={values.opcion === 'factura' || values.docTipo === '1' ? 'numeric' : 'text'}
                  autoComplete="off"
                  className={`form-control form-control-sm ${touched.docNumero && errors.docNumero ? 'is-invalid' : ''}`}
                />
                <ErrorMessage name="docNumero" component="div" className="text-danger small" />
              </div>
              <div className="mb-2">
                <label className="form-label small mb-0" htmlFor="nombre">
                  {values.opcion === 'factura' ? 'Razón social' : 'Nombre completo'}
                </label>
                <Field
                  id="nombre"
                  name="nombre"
                  autoComplete="off"
                  className={`form-control form-control-sm ${touched.nombre && errors.nombre ? 'is-invalid' : ''}`}
                />
                <ErrorMessage name="nombre" component="div" className="text-danger small" />
              </div>
            </>
          )}

          {values.opcion === 'factura' && (
            <div className="mb-2">
              <label className="form-label small mb-0" htmlFor="direccion">Dirección fiscal (opcional)</label>
              <Field id="direccion" name="direccion" autoComplete="off" className="form-control form-control-sm" />
            </div>
          )}

          {puedeCorreo && (
            <div className="mb-2">
              <label className="form-label small mb-0" htmlFor="email">Correo para enviar el comprobante (opcional)</label>
              <Field
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                className={`form-control form-control-sm ${touched.email && errors.email ? 'is-invalid' : ''}`}
              />
              <ErrorMessage name="email" component="div" className="text-danger small" />
              {values.email && <div className="form-text">Usaremos tu correo solo para enviarte este comprobante.</div>}
            </div>
          )}

          {error && <div className="alert alert-warning py-1 small mb-2">{error}</div>}
          <div className="d-flex gap-2">
            <button type="submit" className="btn btn-success btn-sm" disabled={isSubmitting}>{textoBoton}</button>
            {onCancelar && <button type="button" className="btn btn-link btn-sm" onClick={onCancelar}>Cancelar</button>}
          </div>
        </Form>
      )}
    </Formik>
  )
}
