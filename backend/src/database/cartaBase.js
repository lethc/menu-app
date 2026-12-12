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

  // Ampliación de la carta (3 platos más por sección).
  { categoria: 'Entradas', nombre: 'Anticuchos de corazón', precio: 24, descripcion: 'Brochetas de corazón con papa dorada y ají', imagen: foto('anticuchos-de-corazon') },
  { categoria: 'Entradas', nombre: 'Choritos a la chalaca', precio: 26, descripcion: 'Choros con cebolla, tomate y limón', imagen: foto('choritos-a-la-chalaca') },
  { categoria: 'Entradas', nombre: 'Ensalada de quinua', precio: 20, descripcion: 'Quinua, palta, tomate y lechuga. Opción vegetariana', imagen: foto('ensalada-de-quinua') },
  { categoria: 'Fondos', nombre: 'Arroz chaufa de pollo', precio: 26, descripcion: 'Arroz frito con pollo, huevo y cebolla china', imagen: foto('arroz-chaufa-de-pollo') },
  { categoria: 'Fondos', nombre: 'Pollo a la brasa (1/4)', precio: 24, descripcion: 'Con papas fritas y ensalada', imagen: foto('pollo-a-la-brasa') },
  // El pollo a la brasa se vende en tres tamaños: cada uno es un plato con su propio precio y receta.
  { categoria: 'Fondos', nombre: 'Pollo a la brasa (1/2)', precio: 44, descripcion: 'Medio pollo con papas fritas y ensalada', imagen: foto('pollo-a-la-brasa-medio') },
  { categoria: 'Fondos', nombre: 'Pollo a la brasa (entero)', precio: 84, descripcion: 'Pollo entero con papas fritas y ensalada. Para compartir', imagen: foto('pollo-a-la-brasa-entero') },
  { categoria: 'Fondos', nombre: 'Arroz con pollo', precio: 26, descripcion: 'Arroz verde con culantro y presa de pollo', imagen: foto('arroz-con-pollo') },
  { categoria: 'Fondos', nombre: 'Arroz chaufa', precio: 22, descripcion: 'Arroz frito con huevo y cebolla china', imagen: foto('arroz-chaufa') },
  { categoria: 'Fondos', nombre: 'Pollo broaster', precio: 23, descripcion: 'Pollo frito crocante con papas fritas y ensalada', imagen: foto('pollo-broaster') },
  { categoria: 'Fondos', nombre: 'Salchipapa', precio: 18, descripcion: 'Papas fritas con salchicha', imagen: foto('salchipapa') },
  { categoria: 'Fondos', nombre: 'Seco de res con frejoles', precio: 32, descripcion: 'Con arroz y frejoles canarios', imagen: foto('seco-de-res-con-frejoles') },
  { categoria: 'Bebidas', nombre: 'Maracuyá (jarra)', precio: 14, descripcion: 'Jugo natural de maracuyá', imagen: foto('maracuya') },
  { categoria: 'Bebidas', nombre: 'Pisco sour', precio: 22, descripcion: 'Pisco, limón y jarabe. Contiene alcohol', imagen: foto('pisco-sour') },
  { categoria: 'Bebidas', nombre: 'Agua mineral 625 ml', precio: 5, imagen: foto('agua-mineral') },
  { categoria: 'Postres', nombre: 'Picarones', precio: 14, descripcion: 'Con miel de chancaca', imagen: foto('picarones') },
  { categoria: 'Postres', nombre: 'Arroz con leche', precio: 10, descripcion: 'Con canela', imagen: foto('arroz-con-leche') },
  { categoria: 'Postres', nombre: 'Helado de lúcuma', precio: 12, descripcion: 'Dos bolas', imagen: foto('helado-de-lucuma') },
]
