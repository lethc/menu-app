/**
 * COMPONENTE: EstadoFacturacion (admin)
 * Dice de un vistazo si la facturación electrónica está lista: modo, certificado digital, correo y
 * comprobantes que SUNAT todavía no aceptó. Cada problema se explica con una frase.
 */
const MODOS = {
  simulado: { texto: 'Simulado', color: 'secondary', ayuda: 'Los comprobantes se arman pero NO se envían a SUNAT y no tienen valor tributario.' },
  beta: { texto: 'Pruebas SUNAT (beta)', color: 'info', ayuda: 'Se envían al ambiente de pruebas de SUNAT. Sirven para probar, no tienen valor real.' },
  produccion: { texto: 'Producción', color: 'success', ayuda: 'Los comprobantes se envían a SUNAT y son válidos.' },
}

export default function EstadoFacturacion({ estado }) {
  if (!estado) return null
  const modo = MODOS[estado.modo]
  return (
    <div className={`card mb-4 ${estado.listo ? '' : 'border-warning'}`}>
      <div className="card-body">
        <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
          <span className={`badge text-bg-${modo.color} fs-6`}>{modo.texto}</span>
          <span className="small text-muted">{modo.ayuda}</span>
        </div>
        <div className="row g-2 small">
          <div className="col-md-4"><strong>Emisor:</strong> {estado.emisor.razonSocial || '—'}<br />RUC {estado.emisor.ruc || '—'}</div>
          <div className="col-md-4">
            <strong>Series:</strong> boleta {estado.series.boleta} · factura {estado.series.factura}<br />
            IGV {estado.igvPorcentaje}% (precios con IGV incluido)
          </div>
          <div className="col-md-4">
            <strong>Certificado digital:</strong>{' '}
            {estado.modo === 'simulado' ? 'no se usa en modo simulado' : estado.certificado ? `vence en ${estado.certificado.dias} días` : 'no disponible'}
            <br />
            <strong>Correo al cliente:</strong> {estado.correoConfigurado ? 'configurado' : 'sin configurar (el cliente descarga el PDF)'}
          </div>
        </div>
        {(estado.pendientes > 0 || estado.rechazados > 0) && (
          <div className="mt-2">
            {estado.pendientes > 0 && <span className="badge text-bg-warning me-2">{estado.pendientes} pendiente(s) de SUNAT</span>}
            {estado.rechazados > 0 && <span className="badge text-bg-danger">{estado.rechazados} rechazado(s): corrígelos</span>}
          </div>
        )}
        {estado.problemas.length > 0 && (
          <ul className="text-danger small mt-2 mb-0">
            {estado.problemas.map((p) => <li key={p}>{p}</li>)}
          </ul>
        )}
      </div>
    </div>
  )
}
