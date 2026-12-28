import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, RefreshCw, Eye } from 'lucide-react';
import { api } from '../servicios/clienteApi';
import { usarNotificaciones } from '../contextos/ContextoNotificaciones';
import InsigniaEstado from './InsigniaEstado';
import ModalBase from './ModalBase';
import {
  etiquetaTipoCuenta,
  exportarCsv,
  fechaInputHoy,
  formatearFechaHora,
  formatearMoneda
} from '../utilidades/formato';

export default function HistorialHabitacionesPanel({ habitaciones = [] }) {
  const { error } = usarNotificaciones();
  const [inicio, setInicio] = useState(fechaInputHoy(-30));
  const [fin, setFin] = useState(fechaInputHoy(0));
  const [habitacionFiltroId, setHabitacionFiltroId] = useState('');
  const [buscarHistorial, setBuscarHistorial] = useState('');
  const [historialHabitaciones, setHistorialHabitaciones] = useState([]);
  const [detalleEstadia, setDetalleEstadia] = useState(null);

  const cargar = async () => {
    try {
      const rutaHist = `/reportes/historial-habitaciones?inicio=${inicio}&fin=${fin}${habitacionFiltroId ? `&habitacionId=${habitacionFiltroId}` : ''}`;
      const datos = await api.obtener(rutaHist);
      setHistorialHabitaciones(datos);
    } catch (err) {
      error(err.message);
    }
  };

  useEffect(() => {
    cargar();
  }, [inicio, fin, habitacionFiltroId]);

  const historialFiltrado = historialHabitaciones.filter((item) => {
    if (!buscarHistorial.trim()) return true;
    const t = buscarHistorial.toLowerCase();
    return (
      item.codigoReserva.toLowerCase().includes(t) ||
      item.titularNombre.toLowerCase().includes(t) ||
      item.titularDocumento.toLowerCase().includes(t) ||
      item.habitacionNumero.toLowerCase().includes(t)
    );
  });

  const descargarHistorialCsv = () => {
    exportarCsv(
      `historial-habitaciones-usadas-${inicio}-a-${fin}.csv`,
      [
        { clave: 'habitacionNumero', etiqueta: 'Habitación' },
        { clave: 'tipoHabitacion', etiqueta: 'Tipo' },
        { clave: 'codigoReserva', etiqueta: 'Código Reserva' },
        { clave: 'estadoReserva', etiqueta: 'Estado Estadía' },
        { clave: 'estadoAsignacion', etiqueta: 'Estado Habitación' },
        { clave: 'canal', etiqueta: 'Canal' },
        { clave: 'titularNombre', etiqueta: 'Huésped Titular' },
        { clave: 'titularDocumento', etiqueta: 'Documento' },
        { clave: 'tarifaDescripcion', etiqueta: 'Tarifa' },
        { clave: 'fechaEntradaReal', etiqueta: 'Ingreso Real' },
        { clave: 'fechaSalidaReal', etiqueta: 'Salida Real' },
        { clave: 'cantidadLlavesEntregadas', etiqueta: 'Llaves' },
        { clave: 'placaVehiculo', etiqueta: 'Placa' },
        { clave: 'espacioCochera', etiqueta: 'Cochera' },
        { clave: 'totalHospedaje', etiqueta: 'Hospedaje' },
        { clave: 'totalConsumos', etiqueta: 'Consumos' },
        { clave: 'totalCargos', etiqueta: 'Total Cargos' },
        { clave: 'totalPagado', etiqueta: 'Total Pagado' },
        { clave: 'saldoPendiente', etiqueta: 'Saldo Pendiente' },
        { clave: 'metodosPago', etiqueta: 'Métodos de Pago' },
        { clave: 'comprobantes', etiqueta: 'Comprobantes' }
      ],
      historialFiltrado
    );
  };

  return (
    <div className="tarjeta">
      <div className="tarjeta-encabezado">
        <div>
          <h3 className="tarjeta-titulo">Historial de Habitaciones Usadas</h3>
          <div style={{ fontSize: 12, color: 'var(--texto-tenue)' }}>
            Solo estadías con ingreso efectivo (en casa, salidas registradas y cambios de habitación)
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 600, color: 'var(--texto-secundario)' }}>
            Desde
            <input type="date" className="campo-entrada" style={{ width: 140 }} value={inicio} onChange={(e) => setInicio(e.target.value)} />
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 600, color: 'var(--texto-secundario)' }}>
            Hasta
            <input type="date" className="campo-entrada" style={{ width: 140 }} value={fin} onChange={(e) => setFin(e.target.value)} />
          </label>
          <input
            className="campo-entrada"
            style={{ width: 200 }}
            placeholder="Buscar huésped, DNI o código..."
            value={buscarHistorial}
            onChange={(e) => setBuscarHistorial(e.target.value)}
          />
          <select className="campo-seleccion" style={{ width: 175 }} value={habitacionFiltroId} onChange={(e) => setHabitacionFiltroId(e.target.value)}>
            <option value="">Todas las habitaciones</option>
            {habitaciones.map((h) => (
              <option key={h.habitacionId} value={h.habitacionId}>
                Hab. {h.numero} ({h.tipoNombre})
              </option>
            ))}
          </select>
          <button type="button" className="boton boton-secundario boton-pequeno" title="Actualizar" onClick={cargar}>
            <RefreshCw size={14} />
          </button>
          <button type="button" className="boton boton-acento" onClick={descargarHistorialCsv}>
            <Download size={15} /> Exportar CSV
          </button>
        </div>
      </div>

      <div className="contenedor-tabla">
        <table className="tabla-datos">
          <thead>
            <tr>
              <th>Habitación</th>
              <th>Reserva</th>
              <th>Huésped Titular</th>
              <th>Ingreso / Salida Real</th>
              <th>Tarifa</th>
              <th>Hospedaje</th>
              <th>Consumos</th>
              <th>Pagado</th>
              <th>Estado</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {historialFiltrado.length === 0 ? (
              <tr><td colSpan={10} style={{ color: 'var(--texto-tenue)', textAlign: 'center' }}>No hay habitaciones usadas en el rango seleccionado</td></tr>
            ) : historialFiltrado.map((item) => (
              <tr key={item.reservaHabitacionId}>
                <td>
                  <strong>Hab. {item.habitacionNumero}</strong>
                  <div style={{ fontSize: 11.5, color: 'var(--texto-tenue)' }}>{item.tipoHabitacion} · Piso {item.piso}</div>
                </td>
                <td>
                  <strong>{item.codigoReserva}</strong>
                  <div style={{ fontSize: 11.5, color: 'var(--texto-tenue)' }}>{item.canal}</div>
                </td>
                <td>
                  <strong>{item.titularNombre}</strong>
                  <div style={{ fontSize: 11.5, color: 'var(--texto-tenue)' }}>
                    {item.titularDocumento}
                    {item.acompanantes.length > 0 ? ` · +${item.acompanantes.length} acomp.` : ''}
                  </div>
                </td>
                <td style={{ fontSize: 12 }}>
                  <div><strong>Ent:</strong> {formatearFechaHora(item.fechaEntradaReal)}</div>
                  <div><strong>Sal:</strong> {formatearFechaHora(item.fechaSalidaReal)}</div>
                </td>
                <td>{item.tarifaDescripcion}</td>
                <td className="numeros-tabulares">{formatearMoneda(item.totalHospedaje)}</td>
                <td className="numeros-tabulares">{formatearMoneda(item.totalConsumos)}</td>
                <td className="numeros-tabulares">
                  <strong style={{ color: item.saldoPendiente > 0 ? 'var(--advertencia)' : 'var(--exito)' }}>
                    {formatearMoneda(item.totalPagado)}
                  </strong>
                  {item.saldoPendiente > 0 && (
                    <div style={{ fontSize: 11, color: 'var(--peligro)' }}>Debe {formatearMoneda(item.saldoPendiente)}</div>
                  )}
                </td>
                <td>
                  <InsigniaEstado valor={item.estadoReserva} />
                  {item.estadoAsignacion === 'CAMBIADA' && (
                    <div style={{ marginTop: 3 }}><span className="insignia insignia-advertencia">CAMBIADA</span></div>
                  )}
                </td>
                <td>
                  <button type="button" className="boton boton-secundario boton-pequeno" title="Ver todos los detalles" onClick={() => setDetalleEstadia(item)}>
                    <Eye size={13} /> Detalle
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ModalBase
        abierto={!!detalleEstadia}
        titulo={detalleEstadia ? `Hab. ${detalleEstadia.habitacionNumero} — ${detalleEstadia.codigoReserva}` : ''}
        alCerrar={() => setDetalleEstadia(null)}
        grande
      >
        {detalleEstadia && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
              <div>
                <div style={{ fontSize: 15.5, fontWeight: 700 }}>{detalleEstadia.titularNombre}</div>
                <div style={{ fontSize: 12.5, color: 'var(--texto-tenue)' }}>
                  {detalleEstadia.titularDocumento} · {detalleEstadia.titularNacionalidad || 'Sin nacionalidad'} · Tel: {detalleEstadia.titularTelefono || '-'}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <InsigniaEstado valor={detalleEstadia.estadoReserva} />
                {detalleEstadia.folioId && (
                  <Link to={`/folios?id=${detalleEstadia.folioId}`} className="boton boton-suave boton-pequeno">
                    Ver Cuenta #{detalleEstadia.folioId} ({etiquetaTipoCuenta(detalleEstadia.tipoFolio)})
                  </Link>
                )}
              </div>
            </div>

            <div className="fila-formulario" style={{ background: 'var(--fondo-sutil)', padding: 12, borderRadius: 8, marginBottom: 14, fontSize: 12.5 }}>
              <div><strong>Habitación:</strong> Hab. {detalleEstadia.habitacionNumero} ({detalleEstadia.tipoHabitacion} · Piso {detalleEstadia.piso})</div>
              <div><strong>Tarifa / Pactado:</strong> {detalleEstadia.tarifaDescripcion} ({formatearMoneda(detalleEstadia.precioPactado)})</div>
              <div><strong>Ingreso Real:</strong> {formatearFechaHora(detalleEstadia.fechaEntradaReal)}</div>
              <div><strong>Salida Real:</strong> {formatearFechaHora(detalleEstadia.fechaSalidaReal)}</div>
              <div><strong>Canal:</strong> {detalleEstadia.canal}</div>
              <div><strong>Llaves entregadas:</strong> {detalleEstadia.cantidadLlavesEntregadas}</div>
              <div><strong>Vehículo / Placa:</strong> {detalleEstadia.placaVehiculo || 'Sin vehículo'} {detalleEstadia.vehiculoDetalle ? `(${detalleEstadia.vehiculoDetalle})` : ''}</div>
              <div><strong>Cochera:</strong> {detalleEstadia.espacioCochera || '-'}</div>
            </div>

            {detalleEstadia.estadoAsignacion === 'CAMBIADA' && (
              <div className="alerta-caja advertencia">
                Esta habitación fue trasladada durante la estadía. Motivo: <strong>{detalleEstadia.motivoCambio || 'No especificado'}</strong>
              </div>
            )}

            {detalleEstadia.observaciones && (
              <div style={{ fontSize: 12.5, marginBottom: 12 }}>
                <strong>Observaciones:</strong> {detalleEstadia.observaciones}
              </div>
            )}

            {detalleEstadia.acompanantes.length > 0 && (
              <div style={{ marginBottom: 14 }}>
                <h4 style={{ margin: '0 0 6px', fontSize: 13.5 }}>Acompañantes ({detalleEstadia.acompanantes.length})</h4>
                <div className="contenedor-tabla">
                  <table className="tabla-datos">
                    <thead>
                      <tr>
                        <th>Nombre</th>
                        <th>Documento</th>
                        <th>Ingreso</th>
                        <th>Salida</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detalleEstadia.acompanantes.map((ac, idx) => (
                        <tr key={idx}>
                          <td>{ac.nombreCompleto}</td>
                          <td>{ac.documento}</td>
                          <td>{formatearFechaHora(ac.fechaIngreso)}</td>
                          <td>{ac.fechaSalida ? formatearFechaHora(ac.fechaSalida) : 'En estadía'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <h4 style={{ margin: '0 0 6px', fontSize: 13.5 }}>Cargos y Consumos</h4>
            <div className="contenedor-tabla" style={{ marginBottom: 14 }}>
              <table className="tabla-datos">
                <thead>
                  <tr>
                    <th>Tipo</th>
                    <th>Descripción</th>
                    <th>Cant.</th>
                    <th>P. Unit</th>
                    <th>Desc.</th>
                    <th>Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {detalleEstadia.cargosDetalle.length === 0 ? (
                    <tr><td colSpan={6} style={{ color: 'var(--texto-tenue)', textAlign: 'center' }}>Sin cargos registrados</td></tr>
                  ) : detalleEstadia.cargosDetalle.map((c) => (
                    <tr key={c.folioCargoId}>
                      <td><span className="insignia insignia-neutro">{c.tipoCargo}</span></td>
                      <td>{c.descripcion}</td>
                      <td>{c.cantidad}</td>
                      <td className="numeros-tabulares">{formatearMoneda(c.precioUnitario)}</td>
                      <td className="numeros-tabulares">{formatearMoneda(c.descuento)}</td>
                      <td className="numeros-tabulares"><strong>{formatearMoneda(c.subtotal)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grilla-2" style={{ gap: 14 }}>
              <div>
                <h4 style={{ margin: '0 0 6px', fontSize: 13.5 }}>Pagos Realizados</h4>
                {detalleEstadia.pagosDetalle.length === 0 ? (
                  <p style={{ fontSize: 12.5, color: 'var(--texto-tenue)', margin: 0 }}>Sin pagos registrados.</p>
                ) : (
                  <div className="contenedor-tabla">
                    <table className="tabla-datos">
                      <thead>
                        <tr>
                          <th>Método</th>
                          <th>Monto</th>
                          <th>Ref.</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detalleEstadia.pagosDetalle.map((p) => (
                          <tr key={p.pagoId}>
                            <td>{p.metodoPago}</td>
                            <td className="numeros-tabulares"><strong>{formatearMoneda(p.montoMonedaBase)}</strong> ({p.moneda} {p.montoOriginal})</td>
                            <td>{p.numeroReferencia || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div>
                <h4 style={{ margin: '0 0 6px', fontSize: 13.5 }}>Resumen y Comprobantes</h4>
                <div style={{ background: 'var(--fondo-sutil)', padding: 10, borderRadius: 8, fontSize: 12.5, display: 'grid', gap: 4 }} className="numeros-tabulares">
                  <div>Total Cargos: <strong>{formatearMoneda(detalleEstadia.totalCargos)}</strong></div>
                  <div>Total Pagado: <strong style={{ color: 'var(--exito)' }}>{formatearMoneda(detalleEstadia.totalPagado)}</strong></div>
                  <div>Saldo Pendiente: <strong style={{ color: detalleEstadia.saldoPendiente > 0 ? 'var(--peligro)' : 'var(--exito)' }}>{formatearMoneda(detalleEstadia.saldoPendiente)}</strong></div>
                  <div>Comprobantes: <strong>{detalleEstadia.comprobantes || 'Sin comprobante emitido'}</strong></div>
                </div>
              </div>
            </div>
          </div>
        )}
      </ModalBase>
    </div>
  );
}
