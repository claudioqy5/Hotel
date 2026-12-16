import React from 'react';
import { Printer } from 'lucide-react';
import ModalBase from './ModalBase';
import { formatearFechaHora, formatearMoneda } from '../utilidades/formato';
import './ComprobanteImprimible.css';

export default function ComprobanteImprimible({ comprobante, alCerrar }) {
  if (!comprobante) return null;

  return (
    <ModalBase
      abierto={!!comprobante}
      titulo={`Comprobante ${comprobante.serie}-${String(comprobante.numero).padStart(6, '0')}`}
      alCerrar={alCerrar}
      pie={(
        <>
          <button type="button" className="boton boton-secundario" onClick={alCerrar}>
            Cerrar
          </button>
          <button type="button" className="boton boton-primario" onClick={() => window.print()}>
            <Printer size={15} /> Imprimir
          </button>
        </>
      )}
    >
      <div className="boleta-imprimible">
        <div style={{ textAlign: 'center', marginBottom: 14 }}>
          <div style={{ fontSize: 16, fontWeight: 800 }}>GRAN HOTEL IMPERIAL</div>
          <div style={{ color: '#475569' }}>Sistema de Gestión Hotelera PMS</div>
          <div style={{ marginTop: 8, fontWeight: 700, fontSize: 14 }}>
            {comprobante.tipoComprobante === 'TICKET'
              ? 'NOTA DE VENTA'
              : `${comprobante.tipoComprobante} ELECTRÓNICA`}
          </div>
          <div style={{ fontWeight: 700 }}>
            {comprobante.serie}-{String(comprobante.numero).padStart(6, '0')}
          </div>
        </div>

        <hr style={{ border: 'none', borderTop: '1px dashed #cbd5e1', margin: '10px 0' }} />

        <div style={{ display: 'grid', gap: 4 }}>
          <div><strong>Fecha Emisión:</strong> {formatearFechaHora(comprobante.fechaEmision)}</div>
          <div><strong>Cliente:</strong> {comprobante.nombreCliente}</div>
          <div><strong>Documento / RUC:</strong> {comprobante.documentoCliente}</div>
          <div><strong>Cuenta Ref.:</strong> #{comprobante.folioId}</div>
          <div><strong>Estado:</strong> {comprobante.estado}</div>
        </div>

        <hr style={{ border: 'none', borderTop: '1px dashed #cbd5e1', margin: '10px 0' }} />

        <div style={{ display: 'grid', gap: 5, textAlign: 'right' }} className="numeros-tabulares">
          <div>Subtotal: <strong>{formatearMoneda(comprobante.subtotal)}</strong></div>
          <div>Impuesto (IGV): <strong>{formatearMoneda(comprobante.impuesto)}</strong></div>
          <div style={{ fontSize: 15 }}>Total: <strong>{formatearMoneda(comprobante.total)}</strong></div>
        </div>
      </div>
    </ModalBase>
  );
}
