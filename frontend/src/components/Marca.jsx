// Logo de Mesa al punto. Con "lema" se muestra la frase debajo del nombre (pantallas amplias).
export default function Marca({ lema = false }) {
  return (
    <span className="marca">
      <span className="marca-icono" aria-hidden="true"><i /></span>
      {lema ? (
        <span className="marca-texto">
          Mesa al punto
          <span className="marca-lema">Pide, sigue y paga desde tu mesa</span>
        </span>
      ) : (
        'Mesa al punto'
      )}
    </span>
  )
}
