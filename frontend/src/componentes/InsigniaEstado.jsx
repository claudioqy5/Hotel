import React from 'react';
import './InsigniaEstado.css';

const MAPA_CLASES = {
  // Operativos
  DISPONIBLE: 'insignia-exito',
  OCUPADA: 'insignia-info',
  RESERVADA: 'insignia-advertencia',
  BLOQUEADA: 'insignia-peligro',
  // Limpieza
  LIMPIA: 'insignia-exito',
  SUCIA: 'insignia-naranja',
  EN_LIMPIEZA: 'insignia-info',
  MANTENIMIENTO: 'insignia-morado',
  // Reservas
  PENDIENTE: 'insignia-neutro',
  CONFIRMADA: 'insignia-advertencia',
  EN_CASA: 'insignia-info',
  CHECK_OUT: 'insignia-exito',
  CANCELADA: 'insignia-peligro',
  NO_SHOW: 'insignia-peligro',
  // Cuentas / Caja / Comprobantes
  ABIERTO: 'insignia-exito',
  ABIERTA: 'insignia-peligro',
  CERRADO: 'insignia-neutro',
  EMITIDO: 'insignia-exito',
  ANULADO: 'insignia-peligro',
  // Mantenimiento / Objetos
  BAJA: 'insignia-neutro',
  MEDIA: 'insignia-advertencia',
  ALTA: 'insignia-naranja',
  URGENTE: 'insignia-peligro',
  EN_PROCESO: 'insignia-info',
  RESUELTA: 'insignia-exito',
  EN_CUSTODIA: 'insignia-advertencia',
  DEVUELTO: 'insignia-exito',
  DESCARTADO: 'insignia-neutro',
  // Roles
  ADMINISTRADOR: 'insignia-morado',
  RECEPCIONISTA: 'insignia-info',
  HOUSEKEEPING: 'insignia-exito',
  MANTENIMIENTO_ROL: 'insignia-naranja'
};

const ETIQUETAS_LEGIBLES = {
  EN_CASA: 'HOSPEDADO',
  CHECK_OUT: 'SALIDA REGISTRADA',
  NO_SHOW: 'NO SE PRESENTÓ',
  HOUSEKEEPING: 'LIMPIEZA',
  MANTENIMIENTO_ROL: 'MANTENIMIENTO',
  CARGO_HABITACION: 'A LA HABITACIÓN',
  VENTA_DIRECTA: 'VENTA DIRECTA',
  EN_CUSTODIA: 'GUARDADO',
  MERMA: 'PÉRDIDA / DAÑADO',
  CORTESIA: 'REGALO',
  USO_INTERNO: 'USO DEL HOTEL',
  TICKET: 'NOTA DE VENTA',
  EARLY_LATE: 'HORA EXTRA',
  PRODUCTO_POS: 'TIENDA'
};

export default function InsigniaEstado({ valor }) {
  if (!valor) return null;
  const clase = MAPA_CLASES[valor] || 'insignia-neutro';
  const texto = ETIQUETAS_LEGIBLES[valor] || valor.replace(/_/g, ' ');
  return <span className={`insignia ${clase}`}>{texto}</span>;
}
