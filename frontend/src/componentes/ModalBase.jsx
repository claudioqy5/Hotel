import React from 'react';
import { X } from 'lucide-react';
import './ModalBase.css';

export default function ModalBase({ abierto, titulo, alCerrar, children, pie, grande = false, claseVentana = '' }) {
  if (!abierto) return null;

  return (
    <div className="fondo-modal" onClick={alCerrar}>
      <div
        className={`ventana-modal ${grande ? 'grande' : ''} ${claseVentana}`.trim()}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-encabezado">
          <h3 className="modal-titulo">{titulo}</h3>
          <button
            type="button"
            className="boton boton-secundario boton-pequeno"
            onClick={alCerrar}
            aria-label="Cerrar"
          >
            <X size={16} />
          </button>
        </div>
        <div className="modal-cuerpo">{children}</div>
        {pie && <div className="modal-pie">{pie}</div>}
      </div>
    </div>
  );
}
