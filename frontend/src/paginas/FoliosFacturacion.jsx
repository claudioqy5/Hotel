import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, CreditCard, FileText, Ban, Percent, Lock, Printer } from 'lucide-react';
import { api } from '../servicios/clienteApi';
import { usarNotificaciones } from '../contextos/ContextoNotificaciones';
import InsigniaEstado from '../componentes/InsigniaEstado';
import ModalBase from '../componentes/ModalBase';
import ComprobanteImprimible from '../componentes/ComprobanteImprimible';
import { etiquetaTipoCuenta, formatearFechaHora, formatearMoneda } from '../utilidades/formato';
import './FoliosFacturacion.css';

export default function FoliosFacturacion() {
  const [parametros] = useSearchParams();
  const { exito, error } = usarNotificaciones();

  const [folios, setFolios] = useState([]);
  const [filtroEstado, setFiltroEstado] = useState('ABIERTO');
  const [detalle, setDetalle] = useState(null);

  const [modalCargo, setModalCargo] = useState(null);
  const [modalDescuento, setModalDescuento] = useState(null);
  const [modalPago, setModalPago] = useState(null);
  const [modalComprobante, setModalComprobante] = useState(null);
  const [modalAnulacion, setModalAnulacion] = useState(null);
  const [comprobanteVer, setComprobanteVer] = useState(null);

  const cargarFolios = async () => {
    try {
      const lista = await api.obtener(`/folios?estado=${encodeURIComponent(filtroEstado)}`);
      setFolios(lista);
    } catch (err) {
      error(err.message);
    }
  };

  const cargarDetalle = async (folioId) => {
    try {
      const det = await api.obtener(`/folios/${folioId}`);
      setDetalle(det);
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
      cargarDetalle(Number(idUrl));
    }
  }, [parametros]);

  const agregarCargo = async (e) => {
    e.preventDefault();
    try {
      await api.enviar(`/folios/${detalle.folioId}/cargos`, {
        ...modalCargo,
        cantidad: Number(modalCargo.cantidad),
        precioUnitario: Number(modalCargo.precioUnitario),
        descuento: Number(modalCargo.descuento || 0)
      });
      exito('Cargo agregado a la cuenta.');
      setModalCargo(null);
      await cargarDetalle(detalle.folioId);
      cargarFolios();
    } catch (err) {
      error(err.message);
    }
  };

  const aplicarDescuento = async (e) => {
    e.preventDefault();
    try {
      await api.parcial(`/folios/cargos/${modalDescuento.folioCargoId}/descuento`, {
        descuento: Number(modalDescuento.descuento),
        motivo: modalDescuento.motivo
      });
      exito('Descuento aplicado y auditado.');
      setModalDescuento(null);
      await cargarDetalle(detalle.folioId);
      cargarFolios();
    } catch (err) {
      error(err.message);
    }
  };

  const registrarPago = async (e) => {
    e.preventDefault();
    try {
      await api.enviar(`/folios/${detalle.folioId}/pagos`, {
        ...modalPago,
        tipoCambio: Number(modalPago.tipoCambio),
        montoOriginal: Number(modalPago.montoOriginal)
      });
      exito('Pago registrado correctamente.');
      setModalPago(null);
      await cargarDetalle(detalle.folioId);
      cargarFolios();
    } catch (err) {
      error(err.message);
    }
  };

  const emitirComprobante = async (e) => {
    e.preventDefault();
    try {
      const comp = await api.enviar(`/folios/${detalle.folioId}/comprobantes`, {
        ...modalComprobante,
        montoTotal: modalComprobante.montoTotal ? Number(modalComprobante.montoTotal) : null
      });
      exito(`Comprobante ${comp.serie}-${comp.numero} emitido.`);
      setModalComprobante(null);
      setComprobanteVer(comp);
      await cargarDetalle(detalle.folioId);
    } catch (err) {
      error(err.message);
    }
  };

  const confirmarAnulacion = async (e) => {
    e.preventDefault();
    try {
      const { tipo, id, motivo } = modalAnulacion;
      const ruta = tipo === 'cargo'
        ? `/folios/cargos/${id}/anular`
        : tipo === 'pago'
          ? `/pagos/${id}/anular`
          : `/comprobantes/${id}/anular`;

      await api.enviar(ruta, { motivo });
      exito('Anulación registrada y auditada.');
      setModalAnulacion(null);
      await cargarDetalle(detalle.folioId);
      cargarFolios();
    } catch (err) {
      error(err.message);
    }
  };

  const cerrarFolio = async () => {
    try {
      await api.enviar(`/folios/${detalle.folioId}/cerrar`, {});
      exito('Cuenta cerrada.');
      await cargarDetalle(detalle.folioId);
      cargarFolios();
    } catch (err) {
      error(err.message);
    }
  };

  return (
    <div className="grilla-2" style={{ alignItems: 'start' }}>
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
                  onClick={() => cargarDetalle(f.folioId)}
                  style={{
                    cursor: 'pointer',
                    background: detalle?.folioId === f.folioId ? 'var(--fondo-sutil)' : undefined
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

      <div className="tarjeta">
        {!detalle ? (
          <p style={{ color: 'var(--texto-tenue)', margin: 0 }}>Seleccione una cuenta de la lista para gestionar consumos, pagos y comprobantes.</p>
        ) : (
          <div>
            <div className="tarjeta-encabezado">
              <div>
                <h3 className="tarjeta-titulo">
                  Cuenta #{detalle.folioId} · {etiquetaTipoCuenta(detalle.tipoFolio)}
                </h3>
                <div style={{ fontSize: 12.5, color: 'var(--texto-tenue)' }}>
                  {detalle.huesped?.nombreCompleto || 'Cliente Varios'}
                  {detalle.habitacionNumero ? ` · Hab. ${detalle.habitacionNumero}` : ''}
                  {detalle.codigoReserva ? ` · ${detalle.codigoReserva}` : ''}
                </div>
              </div>
              <InsigniaEstado valor={detalle.estado} />
            </div>

            <div className="grilla-3" style={{ marginBottom: 14, background: 'var(--fondo-sutil)', padding: 12, borderRadius: 8 }}>
              <div>
                <div style={{ fontSize: 11, color: 'var(--texto-tenue)' }}>Total Cargos</div>
                <strong style={{ fontSize: 16 }} className="numeros-tabulares">{formatearMoneda(detalle.totalCargos)}</strong>
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--texto-tenue)' }}>Total Pagado</div>
                <strong style={{ fontSize: 16, color: 'var(--exito)' }} className="numeros-tabulares">{formatearMoneda(detalle.totalPagos)}</strong>
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--texto-tenue)' }}>Saldo Pendiente</div>
                <strong style={{ fontSize: 16, color: detalle.saldoPendiente > 0 ? 'var(--peligro)' : 'var(--exito)' }} className="numeros-tabulares">
                  {formatearMoneda(detalle.saldoPendiente)}
                </strong>
              </div>
            </div>

            {detalle.estado === 'ABIERTO' && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
                <button
                  type="button"
                  className="boton boton-secundario boton-pequeno"
                  onClick={() => setModalCargo({ tipoCargo: 'EARLY_LATE', descripcion: '', cantidad: 1, precioUnitario: 0, descuento: 0 })}
                >
                  <Plus size={14} /> Agregar Cargo
                </button>
                <button
                  type="button"
                  className="boton boton-primario boton-pequeno"
                  onClick={() => setModalPago({
                    metodoPago: 'EFECTIVO',
                    moneda: 'PEN',
                    tipoCambio: 1,
                    montoOriginal: Math.max(0, detalle.saldoPendiente),
                    numeroReferencia: ''
                  })}
                >
                  <CreditCard size={14} /> Registrar Pago
                </button>
                <button
                  type="button"
                  className="boton boton-acento boton-pequeno"
                  onClick={() => setModalComprobante({
                    tipoComprobante: 'BOLETA',
                    serie: '',
                    documentoCliente: detalle.huesped?.numeroDocumento || '00000000',
                    nombreCliente: detalle.huesped?.nombreCompleto || 'CLIENTE VARIOS',
                    montoTotal: detalle.totalCargos
                  })}
                >
                  <FileText size={14} /> Emitir Comprobante
                </button>
                {detalle.saldoPendiente <= 0.01 && (
                  <button type="button" className="boton boton-exito boton-pequeno" onClick={cerrarFolio}>
                    <Lock size={14} /> Cerrar Cuenta
                  </button>
                )}
              </div>
            )}

            <h4 style={{ margin: '10px 0 6px', fontSize: 13.5 }}>Cargos Registrados</h4>
            <div className="contenedor-tabla" style={{ marginBottom: 14 }}>
              <table className="tabla-datos">
                <thead>
                  <tr>
                    <th>Tipo</th>
                    <th>Descripción</th>
                    <th>Cant.</th>
                    <th>Desc.</th>
                    <th>Subtotal</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {detalle.cargos.map((c) => (
                    <tr key={c.folioCargoId} className={c.anulado ? 'fila-anulada' : ''}>
                      <td><span className="insignia insignia-neutro">{c.tipoCargo}</span></td>
                      <td>{c.descripcion}</td>
                      <td>{c.cantidad}</td>
                      <td className="numeros-tabulares">{formatearMoneda(c.descuento)}</td>
                      <td className="numeros-tabulares"><strong>{formatearMoneda(c.subtotal)}</strong></td>
                      <td>
                        {!c.anulado && detalle.estado === 'ABIERTO' && (
                          <div style={{ display: 'flex', gap: 4 }}>
                            <button
                              type="button"
                              className="boton boton-secundario boton-pequeno"
                              title="Aplicar descuento"
                              onClick={() => setModalDescuento({ folioCargoId: c.folioCargoId, descuento: c.descuento, motivo: '' })}
                            >
                              <Percent size={12} />
                            </button>
                            <button
                              type="button"
                              className="boton boton-peligro boton-pequeno"
                              title="Anular cargo"
                              onClick={() => setModalAnulacion({ tipo: 'cargo', id: c.folioCargoId, motivo: '' })}
                            >
                              <Ban size={12} />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h4 style={{ margin: '10px 0 6px', fontSize: 13.5 }}>Pagos y Adelantos</h4>
            <div className="contenedor-tabla" style={{ marginBottom: 14 }}>
              <table className="tabla-datos">
                <thead>
                  <tr>
                    <th>Forma de pago</th>
                    <th>Moneda</th>
                    <th>Total en Soles</th>
                    <th>Referencia</th>
                    <th>Fecha</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {detalle.pagos.map((p) => (
                    <tr key={p.pagoId} className={p.anulado ? 'fila-anulada' : ''}>
                      <td><strong>{p.metodoPago}</strong></td>
                      <td className="numeros-tabulares">{p.moneda} {p.montoOriginal} (TC: {p.tipoCambio})</td>
                      <td className="numeros-tabulares"><strong>{formatearMoneda(p.montoMonedaBase)}</strong></td>
                      <td>{p.numeroReferencia || '-'}</td>
                      <td>{formatearFechaHora(p.fechaPago)}</td>
                      <td>
                        {!p.anulado && (
                          <button
                            type="button"
                            className="boton boton-peligro boton-pequeno"
                            title="Anular pago"
                            onClick={() => setModalAnulacion({ tipo: 'pago', id: p.pagoId, motivo: '' })}
                          >
                            <Ban size={12} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h4 style={{ margin: '10px 0 6px', fontSize: 13.5 }}>Comprobantes Emitidos</h4>
            {detalle.comprobantes.length === 0 ? (
              <p style={{ fontSize: 12.5, color: 'var(--texto-tenue)', margin: 0 }}>Sin comprobantes emitidos.</p>
            ) : (
              <div className="contenedor-tabla">
                <table className="tabla-datos">
                  <thead>
                    <tr>
                      <th>Tipo</th>
                      <th>Serie-Número</th>
                      <th>Cliente</th>
                      <th>Total</th>
                      <th>Estado</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {detalle.comprobantes.map((comp) => (
                      <tr key={comp.comprobanteId}>
                        <td>{comp.tipoComprobante}</td>
                        <td><strong>{comp.serie}-{String(comp.numero).padStart(6, '0')}</strong></td>
                        <td>{comp.nombreCliente} ({comp.documentoCliente})</td>
                        <td className="numeros-tabulares"><strong>{formatearMoneda(comp.total)}</strong></td>
                        <td><InsigniaEstado valor={comp.estado} /></td>
                        <td>
                          <div style={{ display: 'flex', gap: 4 }}>
                            <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => setComprobanteVer(comp)}>
                              <Printer size={12} />
                            </button>
                            {comp.estado === 'EMITIDO' && (
                              <button
                                type="button"
                                className="boton boton-peligro boton-pequeno"
                                onClick={() => setModalAnulacion({ tipo: 'comprobante', id: comp.comprobanteId, motivo: '' })}
                              >
                                <Ban size={12} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modales */}
      <ModalBase abierto={!!modalCargo} titulo="Agregar Consumo o Cargo" alCerrar={() => setModalCargo(null)}>
        {modalCargo && (
          <form onSubmit={agregarCargo}>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Tipo de Cargo</label>
              <select className="campo-seleccion" value={modalCargo.tipoCargo} onChange={(e) => setModalCargo({ ...modalCargo, tipoCargo: e.target.value })}>
                <option value="EARLY_LATE">HORA EXTRA (ENTRADA TEMPRANO / SALIDA TARDE)</option>
                <option value="LAVANDERIA">LAVANDERÍA</option>
                <option value="PENALIDAD">PENALIDAD</option>
                <option value="MINIBAR">MINIBAR</option>
                <option value="OTRO">OTRO SERVICIO</option>
              </select>
            </div>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Descripción</label>
              <input className="campo-entrada" value={modalCargo.descripcion} onChange={(e) => setModalCargo({ ...modalCargo, descripcion: e.target.value })} required />
            </div>
            <div className="fila-formulario">
              <div className="campo-grupo">
                <label className="campo-etiqueta">Cantidad</label>
                <input type="number" step="0.01" min="0.01" className="campo-entrada" value={modalCargo.cantidad} onChange={(e) => setModalCargo({ ...modalCargo, cantidad: e.target.value })} required />
              </div>
              <div className="campo-grupo">
                <label className="campo-etiqueta">Precio Unitario</label>
                <input type="number" step="0.01" min="0" className="campo-entrada" value={modalCargo.precioUnitario} onChange={(e) => setModalCargo({ ...modalCargo, precioUnitario: e.target.value })} required />
              </div>
              <div className="campo-grupo">
                <label className="campo-etiqueta">Descuento</label>
                <input type="number" step="0.01" min="0" className="campo-entrada" value={modalCargo.descuento} onChange={(e) => setModalCargo({ ...modalCargo, descuento: e.target.value })} />
              </div>
            </div>
            <button type="submit" className="boton boton-primario">Registrar Cargo</button>
          </form>
        )}
      </ModalBase>

      <ModalBase abierto={!!modalDescuento} titulo="Aplicar Descuento al Cargo" alCerrar={() => setModalDescuento(null)}>
        {modalDescuento && (
          <form onSubmit={aplicarDescuento}>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Monto de Descuento (S/)</label>
              <input type="number" step="0.01" min="0" className="campo-entrada" value={modalDescuento.descuento} onChange={(e) => setModalDescuento({ ...modalDescuento, descuento: e.target.value })} required />
            </div>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Motivo del descuento</label>
              <input className="campo-entrada" value={modalDescuento.motivo} onChange={(e) => setModalDescuento({ ...modalDescuento, motivo: e.target.value })} required />
            </div>
            <button type="submit" className="boton boton-primario">Aplicar Descuento</button>
          </form>
        )}
      </ModalBase>

      <ModalBase abierto={!!modalPago} titulo="Registrar Pago" alCerrar={() => setModalPago(null)}>
        {modalPago && (
          <form onSubmit={registrarPago}>
            <div className="fila-formulario">
              <div className="campo-grupo">
                <label className="campo-etiqueta">Método de Pago</label>
                <select className="campo-seleccion" value={modalPago.metodoPago} onChange={(e) => setModalPago({ ...modalPago, metodoPago: e.target.value })}>
                  <option value="EFECTIVO">EFECTIVO</option>
                  <option value="TARJETA_POS">TARJETA POS</option>
                  <option value="YAPE_PLIN">YAPE / PLIN</option>
                  <option value="TRANSFERENCIA">TRANSFERENCIA</option>
                </select>
              </div>
              <div className="campo-grupo">
                <label className="campo-etiqueta">Moneda</label>
                <select
                  className="campo-seleccion"
                  value={modalPago.moneda}
                  onChange={(e) => {
                    const m = e.target.value;
                    const tc = m === 'PEN' ? 1 : m === 'USD' ? 3.75 : 4.05;
                    setModalPago({
                      ...modalPago,
                      moneda: m,
                      tipoCambio: tc,
                      montoOriginal: Number((detalle.saldoPendiente / tc).toFixed(2))
                    });
                  }}
                >
                  <option value="PEN">PEN (S/)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                </select>
              </div>
            </div>
            <div className="fila-formulario">
              <div className="campo-grupo">
                <label className="campo-etiqueta">Tipo de Cambio</label>
                <input type="number" step="0.0001" min="0.01" className="campo-entrada" value={modalPago.tipoCambio} onChange={(e) => setModalPago({ ...modalPago, tipoCambio: e.target.value })} required />
              </div>
              <div className="campo-grupo">
                <label className="campo-etiqueta">Monto en {modalPago.moneda}</label>
                <input type="number" step="0.01" min="0.01" className="campo-entrada" value={modalPago.montoOriginal} onChange={(e) => setModalPago({ ...modalPago, montoOriginal: e.target.value })} required />
              </div>
            </div>
            <div className="campo-grupo">
              <label className="campo-etiqueta">N° Operación / Referencia (POS / Yape / Transferencia)</label>
              <input className="campo-entrada" value={modalPago.numeroReferencia} onChange={(e) => setModalPago({ ...modalPago, numeroReferencia: e.target.value })} />
            </div>
            <button type="submit" className="boton boton-primario">Registrar Pago</button>
          </form>
        )}
      </ModalBase>

      <ModalBase abierto={!!modalComprobante} titulo="Entregar Boleta o Factura" alCerrar={() => setModalComprobante(null)}>
        {modalComprobante && (
          <form onSubmit={emitirComprobante}>
            <div className="fila-formulario">
              <div className="campo-grupo">
                <label className="campo-etiqueta">Tipo de Comprobante</label>
                <select className="campo-seleccion" value={modalComprobante.tipoComprobante} onChange={(e) => setModalComprobante({ ...modalComprobante, tipoComprobante: e.target.value })}>
                  <option value="BOLETA">BOLETA</option>
                  <option value="FACTURA">FACTURA</option>
                  <option value="TICKET">NOTA DE VENTA</option>
                  <option value="NOTA_CREDITO">NOTA DE CRÉDITO</option>
                </select>
              </div>
              <div className="campo-grupo">
                <label className="campo-etiqueta">Serie (Opcional)</label>
                <input className="campo-entrada" placeholder="Auto (B001/F001)" value={modalComprobante.serie} onChange={(e) => setModalComprobante({ ...modalComprobante, serie: e.target.value })} />
              </div>
            </div>
            <div className="fila-formulario">
              <div className="campo-grupo">
                <label className="campo-etiqueta">DNI / RUC Cliente</label>
                <input className="campo-entrada" value={modalComprobante.documentoCliente} onChange={(e) => setModalComprobante({ ...modalComprobante, documentoCliente: e.target.value })} required />
              </div>
              <div className="campo-grupo">
                <label className="campo-etiqueta">Monto Total</label>
                <input type="number" step="0.01" min="0.01" className="campo-entrada" value={modalComprobante.montoTotal} onChange={(e) => setModalComprobante({ ...modalComprobante, montoTotal: e.target.value })} required />
              </div>
            </div>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Nombre / Razón Social</label>
              <input className="campo-entrada" value={modalComprobante.nombreCliente} onChange={(e) => setModalComprobante({ ...modalComprobante, nombreCliente: e.target.value })} required />
            </div>
            <button type="submit" className="boton boton-primario">Emitir Comprobante</button>
          </form>
        )}
      </ModalBase>

      <ModalBase abierto={!!modalAnulacion} titulo="Confirmar Anulación" alCerrar={() => setModalAnulacion(null)}>
        {modalAnulacion && (
          <form onSubmit={confirmarAnulacion}>
            <div className="alerta-caja advertencia">
              Esta anulación quedará guardada con tu usuario, fecha y motivo.
            </div>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Motivo de Anulación</label>
              <input className="campo-entrada" value={modalAnulacion.motivo} onChange={(e) => setModalAnulacion({ ...modalAnulacion, motivo: e.target.value })} required />
            </div>
            <button type="submit" className="boton boton-peligro">Confirmar Anulación</button>
          </form>
        )}
      </ModalBase>

      <ComprobanteImprimible comprobante={comprobanteVer} alCerrar={() => setComprobanteVer(null)} />
    </div>
  );
}
