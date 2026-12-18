import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../servicios/clienteApi';
import { usarNotificaciones } from '../contextos/ContextoNotificaciones';
import InsigniaEstado from '../componentes/InsigniaEstado';
import DetalleCuentaPanel from '../componentes/DetalleCuentaPanel';
import { etiquetaTipoCuenta, formatearMoneda } from '../utilidades/formato';
import './FoliosFacturacion.css';

export default function FoliosFacturacion() {
  const [parametros] = useSearchParams();
  const { error } = usarNotificaciones();

  const [folios, setFolios] = useState([]);
  const [filtroEstado, setFiltroEstado] = useState('ABIERTO');
  const [folioSeleccionadoId, setFolioSeleccionadoId] = useState(null);

  const cargarFolios = async () => {
    try {
      const lista = await api.obtener(`/folios?estado=${encodeURIComponent(filtroEstado)}`);
      setFolios(lista);
    } catch (err) {
      error(err.message);
    }
  };

  useEffect(() => {
    cargarFolios();
  }, [filtroEstado]);

  useEffect(() => {
    const idUrl = parametros.get('id');
    if (idUrl) {
      setFolioSeleccionadoId(Number(idUrl));
    }
  }, [parametros]);

  return (
    <div className="folios-disposicion">
      <div className="tarjeta">
        <div className="tarjeta-encabezado">
          <h3 className="tarjeta-titulo">Cuentas de Clientes y Ventas</h3>
          <select className="campo-seleccion" style={{ width: 150 }} value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}>
            <option value="">Todos</option>
            <option value="ABIERTO">ABIERTOS</option>
            <option value="CERRADO">CERRADOS</option>
            <option value="ANULADO">ANULADOS</option>
          </select>
        </div>

        <div className="contenedor-tabla">
          <table className="tabla-datos">
            <thead>
              <tr>
                <th>Cuenta</th>
                <th>Tipo / Ref.</th>
                <th>Huésped</th>
                <th>Total</th>
                <th>Saldo</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {folios.map((f) => (
                <tr
                  key={f.folioId}
                  onClick={() => setFolioSeleccionadoId(f.folioId)}
                  style={{
                    cursor: 'pointer',
                    background: folioSeleccionadoId === f.folioId ? 'var(--fondo-sutil)' : undefined
                  }}
                >
                  <td><strong>#{f.folioId}</strong></td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{etiquetaTipoCuenta(f.tipoFolio)}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--texto-tenue)' }}>
                      {f.habitacionNumero ? `Hab. ${f.habitacionNumero}` : (f.codigoReserva || 'POS')}
                    </div>
                  </td>
                  <td>{f.huesped}</td>
                  <td className="numeros-tabulares">{formatearMoneda(f.totalCargos)}</td>
                  <td className="numeros-tabulares" style={{ fontWeight: 700, color: f.saldoPendiente > 0 ? 'var(--peligro)' : 'var(--exito)' }}>
                    {formatearMoneda(f.saldoPendiente)}
                  </td>
                  <td><InsigniaEstado valor={f.estado} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <DetalleCuentaPanel folioId={folioSeleccionadoId} alActualizar={cargarFolios} />
    </div>
  );
}
