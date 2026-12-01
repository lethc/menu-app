/**
 * COMPONENTE: FormCobro
 * Formulario para que el personal registre un cobro directo (por ejemplo, efectivo en caja).
 * Hecho con Formik + Yup. Si el pago es en efectivo, se puede escribir cuánto entregó
 * el cliente y el formulario calcula el vuelto.
 * Props:
 *   - disponible: monto máximo que se puede cobrar
 *   - onCobrar:   ({ monto, metodo }) envía el cobro al backend; devuelve una promesa
 *   - onCancelar: cierra el formulario
 */
import { Formik, Form, Field, ErrorMessage } from 'formik'
import * as Yup from 'yup'
import { soles } from '../../api'

export default function FormCobro({ disponible, onCobrar, onCancelar }) {
  // El esquema depende de "disponible", por eso se crea dentro del componente.
  const esquema = Yup.object({
    monto: Yup.number()
      .typeError('Escribe un monto')
      .positive('Debe ser mayor que 0')
      .max(disponible, `Máximo ${soles(disponible)}`)
      .required('Escribe un monto'),
    metodo: Yup.string().required(),
    // Yup.ref('monto') compara con el valor de otro campo del mismo formulario.
    recibido: Yup.number().typeError('Escribe un número').min(Yup.ref('monto'), 'Es menor que el monto'),
  })

  return (
    <Formik
      initialValues={{ monto: disponible, metodo: 'efectivo', recibido: '' }}
      validationSchema={esquema}
      onSubmit={({ monto, metodo }) => onCobrar({ monto: Number(monto), metodo })}
    >
      {({ values, isSubmitting }) => {
        // "values" son los valores actuales del formulario: el vuelto se recalcula en cada tecla.
        const vuelto = Number(values.recibido) - Number(values.monto)
        return (
          <Form className="border rounded p-2 mt-2 bg-light">
            <div className="row g-2">
              <div className="col-6">
                <label className="form-label small mb-0" htmlFor="monto">
                  Monto
                </label>
                <Field id="monto" name="monto" type="number" step="0.10" className="form-control" />
                <ErrorMessage name="monto" component="div" className="text-danger small" />
              </div>
              <div className="col-6">
                <label className="form-label small mb-0" htmlFor="metodo">
                  Medio
                </label>
                <Field id="metodo" as="select" name="metodo" className="form-select">
                  <option value="efectivo">Efectivo</option>
                  <option value="tarjeta">Tarjeta</option>
                  <option value="yape">Yape</option>
                  <option value="plin">Plin</option>
                </Field>
              </div>
              {values.metodo === 'efectivo' && (
                <div className="col-12">
                  <label className="form-label small mb-0" htmlFor="recibido">
                    Recibido (opcional, para calcular el vuelto)
                  </label>
                  <Field id="recibido" name="recibido" type="number" step="0.10" className="form-control" />
                  <ErrorMessage name="recibido" component="div" className="text-danger small" />
                  {vuelto > 0 && <div className="fw-bold mt-1">Vuelto: {soles(vuelto)}</div>}
                </div>
              )}
            </div>
            <div className="d-flex gap-2 mt-2">
              <button type="submit" className="btn btn-success btn-sm" disabled={isSubmitting}>
                Registrar cobro
              </button>
              <button type="button" className="btn btn-link btn-sm" onClick={onCancelar}>
                Cancelar
              </button>
            </div>
          </Form>
        )
      }}
    </Formik>
  )
}
