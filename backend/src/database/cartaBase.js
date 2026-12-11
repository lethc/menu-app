const { PREFIJO_CARTA_BASE } = require('../utils/imagenes')

const foto = (nombre) => `${PREFIJO_CARTA_BASE}/${nombre}.webp`

module.exports = [
  { categoria: 'Entradas', nombre: 'Causa limeña', precio: 18, descripcion: 'Papa amarilla, pollo y palta', imagen: foto('causa-limena') },
  { categoria: 'Entradas', nombre: 'Papa a la huancaína', precio: 15, descripcion: 'Con huevo y aceituna', imagen: foto('papa-a-la-huancaina') },
  { categoria: 'Entradas', nombre: 'Leche de tigre', precio: 16, descripcion: 'Con chicharrón de calamar', imagen: foto('leche-de-tigre') },
  { categoria: 'Fondos', nombre: 'Ceviche clásico', precio: 35, descripcion: 'Pescado del día, camote y choclo', imagen: foto('ceviche-clasico') },
  { categoria: 'Fondos', nombre: 'Lomo saltado', precio: 38, descripcion: 'Con papas fritas y arroz', imagen: foto('lomo-saltado') },
  { categoria: 'Fondos', nombre: 'Ají de gallina', precio: 28, descripcion: 'Con arroz y papa', imagen: foto('aji-de-gallina') },
  { categoria: 'Fondos', nombre: 'Arroz con mariscos', precio: 36, imagen: foto('arroz-con-mariscos') },
  { categoria: 'Fondos', nombre: 'Jalea mixta', precio: 42, descripcion: 'Para compartir', imagen: foto('jalea-mixta') },
  { categoria: 'Bebidas', nombre: 'Chicha morada (jarra)', precio: 15, imagen: foto('chicha-morada') },
  { categoria: 'Bebidas', nombre: 'Limonada (jarra)', precio: 14, imagen: foto('limonada') },
  { categoria: 'Bebidas', nombre: 'Inca Kola 500 ml', precio: 6, imagen: foto('inca-kola') },
  { categoria: 'Postres', nombre: 'Suspiro a la limeña', precio: 12, imagen: foto('suspiro-a-la-limena') },
  { categoria: 'Postres', nombre: 'Mazamorra morada', precio: 10, disponible: false, imagen: foto('mazamorra-morada') },
]
