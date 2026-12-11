/**
 * COMPONENTE: FotoAdmin
 * La foto de un plato en la pantalla de administración: miniatura, subir o cambiar, y quitar.
 */
import { useState } from 'react'
import api, { mensajeDeError } from '../api'

const LADO_MAXIMO = 1000 // píxeles: suficiente para un celular y la foto pesa poco

// Reduce la foto en el navegador antes de subirla: una foto de celular puede pesar varios MB
// y haría lenta la carta del cliente.
async function reducir(archivo) {
  const imagen = await createImageBitmap(archivo)
  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.width, imagen.height))
  const lienzo = document.createElement('canvas')
  lienzo.width = Math.round(imagen.width * escala)
  lienzo.height = Math.round(imagen.height * escala)
  const dibujo = lienzo.getContext('2d')
  dibujo.fillStyle = '#fff' // fondo blanco para los PNG transparentes
  dibujo.fillRect(0, 0, lienzo.width, lienzo.height)
  dibujo.drawImage(imagen, 0, 0, lienzo.width, lienzo.height)
  return new Promise((resolver) => lienzo.toBlob(resolver, 'image/jpeg', 0.82))
}

export default function FotoAdmin({ plato, onCambio, onError }) {
  const [subiendo, setSubiendo] = useState(false)

  async function subir(evento) {
    const archivo = evento.target.files[0]
    evento.target.value = '' // permite volver a elegir el mismo archivo
    if (!archivo) return
    onError('')
    setSubiendo(true)
    try {
      let foto
      try {
        foto = await reducir(archivo)
      } catch {
        onError('No se pudo leer esa imagen. Prueba con una foto JPG o PNG.')
        return
      }
      await api.put(`/platos/${plato.id}/imagen`, foto, { headers: { 'Content-Type': 'image/jpeg' } })
      await onCambio()
    } catch (e) {
      onError(mensajeDeError(e))
    } finally {
      setSubiendo(false)
    }
  }

  async function quitar() {
    if (!confirm(`¿Quitar la foto de "${plato.nombre}"?`)) return
    onError('')
    try {
      await api.delete(`/platos/${plato.id}/imagen`)
      await onCambio()
    } catch (e) {
      onError(mensajeDeError(e))
    }
  }

  return (
    <div className="foto-admin">
      {plato.imagen ? <img src={plato.imagen} alt="" /> : <span className="sin-foto">Sin foto</span>}
      <div>
        {/* El input de archivo está oculto: la etiqueta hace de botón. */}
        <label className={`btn btn-sm btn-link p-0 ${subiendo ? 'disabled' : ''}`}>
          {subiendo ? 'Subiendo…' : plato.imagen ? 'Cambiar' : 'Subir foto'}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="visually-hidden"
            aria-label={`Foto de ${plato.nombre}`}
            onChange={subir}
            disabled={subiendo}
          />
        </label>
        {plato.imagen && (
          <button type="button" className="btn btn-sm btn-link link-danger p-0 d-block" onClick={quitar}>
            Quitar
          </button>
        )}
      </div>
    </div>
  )
}
