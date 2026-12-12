import React from 'react';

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
  // Folios / Caja / Comprobantes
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

export default function InsigniaEstado({ valor }) {
  if (!valor) return null;
  const clase = MAPA_CLASES[valor] || 'insignia-neutro';
  return <span className={`insignia ${clase}`}>{valor.replace(/_/g, ' ')}</span>;
}
