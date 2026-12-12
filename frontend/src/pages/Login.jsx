/**
 * PÁGINA: Login (/login)
 * Formulario de ingreso del personal hecho con Formik + Yup:
 *   - Formik maneja los valores del formulario y el envío.
 *   - Yup define las reglas de validación (esquema) y los mensajes de error.
 * Al ingresar, cada empleado va directo a la pantalla de su rol.
 */
import Marca from '../components/Marca'
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Formik, Form, Field, ErrorMessage } from 'formik'
import * as Yup from 'yup'
import { mensajeDeError } from '../api'
import { INICIO_POR_ROL, useAuth } from '../context/AuthContext'

// Reglas de validación del formulario: se revisan antes de enviar al backend.
const esquema = Yup.object({
  email: Yup.string().email('Correo no válido').required('Ingresa tu correo'),
  password: Yup.string().required('Ingresa tu contraseña'),
})

export default function Login() {
  const { empleado, login } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')

  // Si ya inició sesión, lo mandamos a su pantalla.
  if (empleado) return <Navigate to={INICIO_POR_ROL[empleado.rol]} replace />

  async function ingresar(valores) {
    setError('')
    try {
      const emp = await login(valores.email, valores.password)
      navigate(INICIO_POR_ROL[emp.rol])
    } catch (e) {
      setError(mensajeDeError(e))
    }
  }

  return (
    <div className="ingreso">
      {/* La foto es una de la carta inicial, que viene con la aplicación */}
      <section className="ingreso-portada" style={{ backgroundImage: 'url(/api/publico/imagenes/carta-base/ceviche-clasico.webp)' }} aria-hidden="true">
        <h2>Cada mesa, al punto.</h2>
        <p>Los pedidos llegan de la mesa a la cocina, el mozo sabe a quién atender y la caja cierra sin sorpresas.</p>
      </section>
      <div className="ingreso-personal">
      <Marca lema />
      <div className="card mt-5">
        <div className="card-body p-0">
          <h1 className="h3 mb-1">Ingreso del personal</h1>
          <p className="text-muted mb-4">Mozos, cocina, caja y administración</p>

          {/* Formik: initialValues = valores iniciales, validationSchema = reglas, onSubmit = qué hacer al enviar */}
          <Formik initialValues={{ email: '', password: '' }} validationSchema={esquema} onSubmit={ingresar}>
            {({ isSubmitting }) => (
              <Form noValidate>
                <div className="mb-3">
                  <label htmlFor="email" className="form-label">
                    Correo
                  </label>
                  <Field id="email" name="email" type="email" className="form-control" autoComplete="username" />
                  <ErrorMessage name="email" component="div" className="text-danger small mt-1" />
                </div>
                <div className="mb-3">
                  <label htmlFor="password" className="form-label">
                    Contraseña
                  </label>
                  <Field
                    id="password"
                    name="password"
                    type="password"
                    className="form-control"
                    autoComplete="current-password"
                  />
                  <ErrorMessage name="password" component="div" className="text-danger small mt-1" />
                </div>

                {error && <div className="alert alert-danger py-2">{error}</div>}

                <button type="submit" className="btn btn-primary btn-lg w-100 mt-2" disabled={isSubmitting}>
                  {isSubmitting ? 'Ingresando…' : 'Ingresar'}
                </button>
              </Form>
            )}
          </Formik>
        </div>
      </div>
      </div>
    </div>
  )
}
