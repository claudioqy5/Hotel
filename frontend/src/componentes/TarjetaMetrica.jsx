import React from 'react';

export default function TarjetaMetrica({ etiqueta, valor, detalle, icono: Icono, colorFondo = '#eef2f8', colorIcono = '#1b2a4a' }) {
  return (
    <div className="tarjeta-metrica">
      <div>
        <div className="metrica-etiqueta">{etiqueta}</div>
        <div className="metrica-valor">{valor}</div>
        {detalle && <div className="metrica-detalle">{detalle}</div>}
      </div>
      {Icono && (
        <div className="metrica-icono" style={{ background: colorFondo, color: colorIcono }}>
          <Icono size={20} />
        </div>
      )}
    </div>
  );
}
