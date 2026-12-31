// Plantilla que se ofrece para descargar: las columnas que se reconocen solas.

// ---------- Constantes ----------
export const GENERIC_TEMPLATE_CSV = [
  'Fecha;Hora;Tipo;Monto;Moneda;Billetera;Categoría;Descripción;Referencia',
  '2026-12-01;09:30;Gasto;25,50;USD;;Comida;Almuerzo;',
  '2026-12-01;18:00;Ingreso;300;USD;;Sueldo;Pago quincena;A-102',
].join('\r\n')
