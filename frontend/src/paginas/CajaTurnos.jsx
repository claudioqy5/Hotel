import React, { useEffect, useState } from 'react';
import { Wallet, PlusCircle, Lock, FileText } from 'lucide-react';
import { api } from '../servicios/clienteApi';
import { usarAutenticacion } from '../contextos/ContextoAutenticacion';
import { usarNotificaciones } from '../contextos/ContextoNotificaciones';
import InsigniaEstado from '../componentes/InsigniaEstado';
import ModalBase from '../componentes/ModalBase';
import { formatearFechaHora, formatearMoneda } from '../utilidades/formato';
import './CajaTurnos.css';

export default function CajaTurnos() {
  const { usuario } = usarAutenticacion();
  const { exito, error } = usarNotificaciones();
  const esAdmin = usuario?.rol === 'ADMINISTRADOR';
  const [turnoActivo, setTurnoActivo] = useState(null);
  const [turnos, setTurnos] = useState([]);

  const [montoInicial, setMontoInicial] = useState('200');
  const [obsApertura, setObsApertura] = useState('');

  const [movCaja, setMovCaja] = useState({ tipo: 'EGRESO', concepto: '', monto: '', numeroComprobante: '' });
  const [modalCierre, setModalCierre] = useState(null);
  const [modalResumen, setModalResumen] = useState(null);

  const cargar = async () => {
    try {
      const [activo, historial] = await Promise.all([
        api.obtener('/caja/turno-activo'),
        api.obtener('/caja/turnos')
      ]);
      setTurnoActivo(activo?.hayTurnoActivo ? activo.detalle : null);
      setTurnos(historial);
    } catch (err) {
      error(err.message);
    }
  };

  useEffect(() => {
    cargar();
  }, []);

  const abrirCaja = async (e) => {
    e.preventDefault();
    try {
      await api.enviar('/caja/abrir', {
        montoInicial: Number(montoInicial),
        observaciones: obsApertura
      });
      exito('Turno de caja abierto correctamente.');
      setObsApertura('');
      cargar();
    } catch (err) {
      error(err.message);
    }
  };

  const registrarCajaChica = async (e) => {
    e.preventDefault();
    try {
      await api.enviar(`/caja/${turnoActivo.turno.turnoCajaId}/caja-chica`, {
        ...movCaja,
        monto: Number(movCaja.monto)
      });
      exito('Movimiento de caja chica registrado.');
      setMovCaja({ tipo: 'EGRESO', concepto: '', monto: '', numeroComprobante: '' });
      cargar();
    } catch (err) {
      error(err.message);
    }
  };

  const cerrarTurno = async (e) => {
    e.preventDefault();
    try {
      await api.enviar(`/caja/${modalCierre.turnoCajaId}/cerrar`, {
        montoFinalReal: Number(modalCierre.montoFinalReal),
        observaciones: modalCierre.observaciones
      });
      exito('Turno de caja cerrado y cuadrado.');
      setModalCierre(null);
      cargar();
    } catch (err) {
      error(err.message);
    }
  };

  const abrirModalCierre = async (turnoId) => {
    try {
      const det = await api.obtener(`/caja/turnos/${turnoId}`);
      setModalCierre({
        turnoCajaId: det.turno.turnoCajaId,
        esperado: det.turno.montoFinalEsperado,
        montoFinalReal: det.turno.montoFinalEsperado,
        observaciones: '',
        detalle: det
      });
    } catch (err) {
      error(err.message);
    }
  };

  const verCuadre = async (turnoId) => {
    try {
      const det = await api.obtener(`/caja/turnos/${turnoId}`);
      setModalResumen(det);
    } catch (err) {
      error(err.message);
    }
  };

  return (
    <div>
      {!turnoActivo ? (
        <div className="tarjeta" style={{ maxWidth: 520, marginBottom: 20 }}>
          <div className="tarjeta-encabezado">
            <h3 className="tarjeta-titulo" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Wallet size={18} /> Apertura de Turno de Caja
            </h3>
          </div>
          <p style={{ color: 'var(--texto-secundario)', marginTop: 0 }}>
            No tiene un turno de caja abierto. Debe abrir su turno para poder registrar pagos en efectivo, tarjeta, Yape o movimientos de caja chica.
          </p>
          <form onSubmit={abrirCaja}>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Dinero inicial en caja</label>
              <input type="number" step="0.01" min="0" className="campo-entrada" value={montoInicial} onChange={(e) => setMontoInicial(e.target.value)} required />
            </div>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Observaciones</label>
              <input className="campo-entrada" value={obsApertura} onChange={(e) => setObsApertura(e.target.value)} />
            </div>
            <button type="submit" className="boton boton-primario">Abrir Turno de Caja</button>
          </form>
        </div>
      ) : (
        <div className="grilla-2" style={{ marginBottom: 20, alignItems: 'start' }}>
          <div className="tarjeta">
            <div className="tarjeta-encabezado">
              <div>
                <h3 className="tarjeta-titulo">Turno Activo #{turnoActivo.turno.turnoCajaId}</h3>
                <div style={{ fontSize: 12, color: 'var(--texto-tenue)' }}>
                  Apertura: {formatearFechaHora(turnoActivo.turno.fechaApertura)} · {turnoActivo.turno.usuario}
                </div>
              </div>
              <button
                type="button"
                className="boton boton-peligro boton-pequeno"
                onClick={() => abrirModalCierre(turnoActivo.turno.turnoCajaId)}
              >
                <Lock size={14} /> Cerrar Turno
              </button>
            </div>

            <div className="grilla-2" style={{ gap: 10, marginBottom: 14 }}>
              <div style={{ padding: 10, background: 'var(--fondo-sutil)', borderRadius: 8 }}>
                <div style={{ fontSize: 11, color: 'var(--texto-tenue)' }}>Monto Inicial</div>
                <strong className="numeros-tabulares">{formatearMoneda(turnoActivo.turno.montoInicial)}</strong>
              </div>
              <div style={{ padding: 10, background: 'var(--exito-fondo)', borderRadius: 8 }}>
                <div style={{ fontSize: 11, color: 'var(--exito)' }}>Ingresos Efectivo</div>
                <strong className="numeros-tabulares" style={{ color: 'var(--exito)' }}>{formatearMoneda(turnoActivo.turno.totalIngresosEfectivo)}</strong>
              </div>
              <div style={{ padding: 10, background: 'var(--peligro-fondo)', borderRadius: 8 }}>
                <div style={{ fontSize: 11, color: 'var(--peligro)' }}>Egresos Efectivo</div>
                <strong className="numeros-tabulares" style={{ color: 'var(--peligro)' }}>{formatearMoneda(turnoActivo.turno.totalEgresosEfectivo)}</strong>
              </div>
              <div style={{ padding: 10, background: 'var(--fondo-sutil)', borderRadius: 8 }}>
                <div style={{ fontSize: 11, color: 'var(--texto-secundario)' }}>Efectivo Esperado</div>
                <strong className="numeros-tabulares" style={{ color: 'var(--texto-principal)', fontSize: 16 }}>
                  {formatearMoneda(turnoActivo.turno.montoFinalEsperado)}
                </strong>
              </div>
            </div>

            <h4 style={{ margin: '10px 0 6px', fontSize: 13.5 }}>Dinero recibido según forma de pago</h4>
            {turnoActivo.desgloseMetodos.length === 0 ? (
              <p style={{ fontSize: 12.5, color: 'var(--texto-tenue)', margin: 0 }}>Sin pagos registrados en este turno.</p>
            ) : (
              <div className="contenedor-tabla">
                <table className="tabla-datos">
                  <thead>
                    <tr>
                      <th>Forma de pago</th>
                      <th>Cant. cobros</th>
                      <th>Total en Soles</th>
                    </tr>
                  </thead>
                  <tbody>
                    {turnoActivo.desgloseMetodos.map((m) => (
                      <tr key={m.metodoPago}>
                        <td><strong>{m.metodoPago}</strong></td>
                        <td>{m.cantidad}</td>
                        <td className="numeros-tabulares"><strong>{formatearMoneda(m.total)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="tarjeta">
            <div className="tarjeta-encabezado">
              <h3 className="tarjeta-titulo" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <PlusCircle size={17} /> Gastos e Ingresos de Caja
              </h3>
            </div>
            <form onSubmit={registrarCajaChica} style={{ marginBottom: 16 }}>
              <div className="fila-formulario">
                <div className="campo-grupo">
                  <label className="campo-etiqueta">Tipo</label>
                  <select className="campo-seleccion" value={movCaja.tipo} onChange={(e) => setMovCaja({ ...movCaja, tipo: e.target.value })}>
                    <option value="EGRESO">EGRESO (Salida)</option>
                    <option value="INGRESO">INGRESO (Entrada)</option>
                  </select>
                </div>
                <div className="campo-grupo">
                  <label className="campo-etiqueta">Monto (S/)</label>
                  <input type="number" step="0.01" min="0.01" className="campo-entrada" value={movCaja.monto} onChange={(e) => setMovCaja({ ...movCaja, monto: e.target.value })} required />
                </div>
              </div>
              <div className="fila-formulario">
                <div className="campo-grupo">
                  <label className="campo-etiqueta">Concepto</label>
                  <input className="campo-entrada" placeholder="Ej. Compra agua / Retiro admin" value={movCaja.concepto} onChange={(e) => setMovCaja({ ...movCaja, concepto: e.target.value })} required />
                </div>
                <div className="campo-grupo">
                  <label className="campo-etiqueta">N° Comprobante</label>
                  <input className="campo-entrada" value={movCaja.numeroComprobante} onChange={(e) => setMovCaja({ ...movCaja, numeroComprobante: e.target.value })} />
                </div>
              </div>
              <button type="submit" className="boton boton-primario boton-pequeno">Registrar Movimiento</button>
            </form>

            <div className="contenedor-tabla">
              <table className="tabla-datos">
                <thead>
                  <tr>
                    <th>Tipo</th>
                    <th>Concepto</th>
                    <th>Monto</th>
                    <th>Hora</th>
                  </tr>
                </thead>
                <tbody>
                  {turnoActivo.movimientosCajaChica.map((m) => (
                    <tr key={m.movimientoCajaId}>
                      <td>
                        <span className={`insignia ${m.tipo === 'INGRESO' ? 'insignia-exito' : 'insignia-peligro'}`}>{m.tipo}</span>
                      </td>
                      <td>
                        {m.concepto}
                        {m.numeroComprobante && <div style={{ fontSize: 11, color: 'var(--texto-tenue)' }}>Doc: {m.numeroComprobante}</div>}
                      </td>
                      <td className="numeros-tabulares"><strong>{formatearMoneda(m.monto)}</strong></td>
                      <td>{formatearFechaHora(m.fechaHora)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <div className="tarjeta">
        <div className="tarjeta-encabezado">
          <h3 className="tarjeta-titulo">Historial de Cierres de Caja</h3>
        </div>
        <div className="contenedor-tabla">
          <table className="tabla-datos">
            <thead>
              <tr>
                <th>Turno</th>
                <th>Recepcionista</th>
                <th>Apertura</th>
                <th>Cierre</th>
                <th>Inicial</th>
                <th>Esperado</th>
                <th>Real</th>
                <th>Diferencia</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {turnos.map((t) => {
                const estadoT = t.Estado || t.estado;
                const puedeCerrar = estadoT === 'ABIERTO' && (esAdmin || Number(t.usuarioId) === Number(usuario?.usuarioId));
                return (
                <tr key={t.turnoCajaId}>
                  <td><strong>#{t.turnoCajaId}</strong></td>
                  <td>{t.usuario}</td>
                  <td>{formatearFechaHora(t.fechaApertura)}</td>
                  <td>{formatearFechaHora(t.fechaCierre)}</td>
                  <td className="numeros-tabulares">{formatearMoneda(t.montoInicial)}</td>
                  <td className="numeros-tabulares">{formatearMoneda(t.montoFinalEsperado)}</td>
                  <td className="numeros-tabulares">{t.montoFinalReal !== null ? formatearMoneda(t.montoFinalReal) : '-'}</td>
                  <td className="numeros-tabulares" style={{ fontWeight: 700, color: (t.diferencia || 0) < 0 ? 'var(--peligro)' : 'var(--exito)' }}>
                    {t.diferencia !== null ? formatearMoneda(t.diferencia) : '-'}
                  </td>
                  <td><InsigniaEstado valor={estadoT} /></td>
                  <td>
                    <div style={{ display: 'flex', gap: 5 }}>
                      <button
                        type="button"
                        className="boton boton-secundario boton-pequeno"
                        title="Ver cuadre de caja"
                        onClick={() => verCuadre(t.turnoCajaId)}
                      >
                        <FileText size={13} />
                      </button>
                      {puedeCerrar && (
                        <button
                          type="button"
                          className="boton boton-secundario boton-pequeno"
                          title="Cerrar turno y cuadrar"
                          onClick={() => abrirModalCierre(t.turnoCajaId)}
                        >
                          <Lock size={13} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <ModalBase abierto={!!modalCierre} titulo={`Cerrar Turno #${modalCierre?.turnoCajaId || ''} y Cuadrar Caja`} alCerrar={() => setModalCierre(null)}>
        {modalCierre && (
          <form onSubmit={cerrarTurno}>
            {modalCierre.detalle?.turno && (
              <div className="grilla-2" style={{ gap: 8, marginBottom: 12 }}>
                <div style={{ padding: 8, background: 'var(--fondo-sutil)', borderRadius: 6 }}>
                  <div style={{ fontSize: 11, color: 'var(--texto-tenue)' }}>Inicial</div>
                  <strong className="numeros-tabulares">{formatearMoneda(modalCierre.detalle.turno.montoInicial)}</strong>
                </div>
                <div style={{ padding: 8, background: 'var(--exito-fondo)', borderRadius: 6 }}>
                  <div style={{ fontSize: 11, color: 'var(--exito)' }}>Ingresos efectivo</div>
                  <strong className="numeros-tabulares" style={{ color: 'var(--exito)' }}>{formatearMoneda(modalCierre.detalle.turno.totalIngresosEfectivo)}</strong>
                </div>
                <div style={{ padding: 8, background: 'var(--peligro-fondo)', borderRadius: 6 }}>
                  <div style={{ fontSize: 11, color: 'var(--peligro)' }}>Egresos caja chica</div>
                  <strong className="numeros-tabulares" style={{ color: 'var(--peligro)' }}>{formatearMoneda(modalCierre.detalle.turno.totalEgresosEfectivo)}</strong>
                </div>
                <div style={{ padding: 8, background: 'var(--fondo-sutil)', borderRadius: 6 }}>
                  <div style={{ fontSize: 11, color: 'var(--texto-secundario)' }}>Efectivo a entregar</div>
                  <strong className="numeros-tabulares" style={{ fontSize: 15 }}>{formatearMoneda(modalCierre.esperado)}</strong>
                </div>
              </div>
            )}

            {modalCierre.detalle?.desgloseMetodos?.length > 0 && (
              <div style={{ marginBottom: 12, fontSize: 12.5 }}>
                <div style={{ fontWeight: 700, marginBottom: 4 }}>Resumen por forma de pago:</div>
                {modalCierre.detalle.desgloseMetodos.map((m) => (
                  <div key={m.metodoPago} style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}>
                    <span>{m.metodoPago} ({m.cantidad})</span>
                    <strong className="numeros-tabulares">{formatearMoneda(m.total)}</strong>
                  </div>
                ))}
              </div>
            )}

            <div className="alerta-caja info">
              Efectivo que debe entregar al administrador: <strong>{formatearMoneda(modalCierre.esperado)}</strong>
            </div>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Dinero contado en caja (S/)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="campo-entrada"
                value={modalCierre.montoFinalReal}
                onChange={(e) => setModalCierre({ ...modalCierre, montoFinalReal: e.target.value })}
                required
              />
            </div>
            <div style={{ marginBottom: 12, fontSize: 13 }}>
              Diferencia:{' '}
              <strong style={{ color: Number(modalCierre.montoFinalReal) - modalCierre.esperado < 0 ? 'var(--peligro)' : 'var(--exito)' }}>
                {formatearMoneda(Number(modalCierre.montoFinalReal || 0) - modalCierre.esperado)}
              </strong>
            </div>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Observaciones de Cierre</label>
              <textarea className="campo-area" rows={2} value={modalCierre.observaciones} onChange={(e) => setModalCierre({ ...modalCierre, observaciones: e.target.value })} />
            </div>
            <button type="submit" className="boton boton-peligro">Confirmar Cierre de Turno</button>
          </form>
        )}
      </ModalBase>

      <ModalBase abierto={!!modalResumen} titulo={`Cuadre de Caja - Turno #${modalResumen?.turno?.turnoCajaId || ''}`} alCerrar={() => setModalResumen(null)}>
        {modalResumen?.turno && (
          <div>
            <div style={{ fontSize: 12.5, color: 'var(--texto-tenue)', marginBottom: 12 }}>
              <strong>{modalResumen.turno.usuario}</strong> · Apertura: {formatearFechaHora(modalResumen.turno.fechaApertura)}
              {modalResumen.turno.fechaCierre ? ` · Cierre: ${formatearFechaHora(modalResumen.turno.fechaCierre)}` : ' · En curso'}
            </div>

            <div className="grilla-2" style={{ gap: 8, marginBottom: 14 }}>
              <div style={{ padding: 10, background: 'var(--fondo-sutil)', borderRadius: 8 }}>
                <div style={{ fontSize: 11, color: 'var(--texto-tenue)' }}>Inicial</div>
                <strong className="numeros-tabulares">{formatearMoneda(modalResumen.turno.montoInicial)}</strong>
              </div>
              <div style={{ padding: 10, background: 'var(--exito-fondo)', borderRadius: 8 }}>
                <div style={{ fontSize: 11, color: 'var(--exito)' }}>Ingresos efectivo</div>
                <strong className="numeros-tabulares" style={{ color: 'var(--exito)' }}>{formatearMoneda(modalResumen.turno.totalIngresosEfectivo)}</strong>
              </div>
              <div style={{ padding: 10, background: 'var(--peligro-fondo)', borderRadius: 8 }}>
                <div style={{ fontSize: 11, color: 'var(--peligro)' }}>Egresos caja chica</div>
                <strong className="numeros-tabulares" style={{ color: 'var(--peligro)' }}>{formatearMoneda(modalResumen.turno.totalEgresosEfectivo)}</strong>
              </div>
              <div style={{ padding: 10, background: 'var(--fondo-sutil)', borderRadius: 8 }}>
                <div style={{ fontSize: 11, color: 'var(--texto-secundario)' }}>Efectivo esperado (a entregar)</div>
                <strong className="numeros-tabulares" style={{ fontSize: 15 }}>{formatearMoneda(modalResumen.turno.montoFinalEsperado)}</strong>
              </div>
            </div>

            {modalResumen.turno.montoFinalReal !== null && (
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', background: 'var(--fondo-sutil)', borderRadius: 8, marginBottom: 14, fontSize: 13 }}>
                <span>Contado real: <strong className="numeros-tabulares">{formatearMoneda(modalResumen.turno.montoFinalReal)}</strong></span>
                <span>
                  Diferencia:{' '}
                  <strong className="numeros-tabulares" style={{ color: (modalResumen.turno.diferencia || 0) < 0 ? 'var(--peligro)' : 'var(--exito)' }}>
                    {formatearMoneda(modalResumen.turno.diferencia)}
                  </strong>
                </span>
              </div>
            )}

            <h4 style={{ margin: '0 0 6px', fontSize: 13 }}>Desglose por forma de pago</h4>
            {modalResumen.desgloseMetodos.length === 0 ? (
              <p style={{ fontSize: 12.5, color: 'var(--texto-tenue)', margin: '0 0 12px' }}>Sin cobros registrados.</p>
            ) : (
              <div className="contenedor-tabla" style={{ marginBottom: 14 }}>
                <table className="tabla-datos">
                  <thead>
                    <tr>
                      <th>Forma de pago</th>
                      <th>Cant.</th>
                      <th>Total (S/)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {modalResumen.desgloseMetodos.map((m) => (
                      <tr key={m.metodoPago}>
                        <td><strong>{m.metodoPago}</strong></td>
                        <td>{m.cantidad}</td>
                        <td className="numeros-tabulares"><strong>{formatearMoneda(m.total)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {modalResumen.turno.observaciones && (
              <div style={{ fontSize: 12.5, color: 'var(--texto-secundario)', padding: '8px 10px', background: 'var(--fondo-sutil)', borderRadius: 6 }}>
                <strong>Observaciones:</strong> {modalResumen.turno.observaciones}
              </div>
            )}
          </div>
        )}
      </ModalBase>
    </div>
  );
}
