// Logo de al punto: un plato visto desde arriba con el punto amarillo al centro y el nombre en serif.
// Con "lema" se muestra la frase debajo del nombre (pantallas amplias).
export default function Marca({ lema = false }) {
  return (
    <span className="marca">
      <svg className="marca-icono" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
        <circle cx="24" cy="24" r="23" fill="#1d1d20" />
        <circle cx="24" cy="24" r="14" fill="none" stroke="#f5f4f1" strokeWidth="3" />
        <circle cx="24" cy="24" r="6" fill="#f5a31a" />
      </svg>
      <span className="marca-texto">
        <span className="marca-nombre">
          al punto<span className="marca-punto" aria-hidden="true">.</span>
        </span>
        {lema && <span className="marca-lema">Pide, sigue y paga desde tu mesa</span>}
      </span>
    </span>
  )
}
