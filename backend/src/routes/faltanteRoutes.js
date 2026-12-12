/**
 * RUTAS DE LO QUE PIDEN Y NO ESTÁ EN LA CARTA → /api/faltantes (solo administración)
 */
const { Router } = require('express')
const faltantes = require('../controllers/faltanteController')
const { verificarToken, permitirRoles } = require('../middlewares/auth')

const router = Router()
router.use(verificarToken, permitirRoles('admin'))

router.get('/', faltantes.listar)
router.delete('/:termino', faltantes.descartar)

module.exports = router
