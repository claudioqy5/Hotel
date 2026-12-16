import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Download, RefreshCw, Eye } from 'lucide-react';
import { api } from '../servicios/clienteApi';
import { usarNotificaciones } from '../contextos/ContextoNotificaciones';
import TarjetaMetrica from '../componentes/TarjetaMetrica';
import InsigniaEstado from '../componentes/InsigniaEstado';
import ModalBase from '../componentes/ModalBase';
import {
  etiquetaTipoCuenta,
  exportarCsv,
  fechaInputHoy,
  formatearFechaHora,
  formatearMoneda
} from '../utilidades/formato';
import './Reportes.css';

export default function Reportes() {
  const { error } = usarNotificaciones();

  const [pestana, setPestana] = useState('financiero');
  const [inicio, setInicio] = useState(fechaInputHoy(-30));
  const [fin, setFin] = useState(fechaInputHoy(0));
  const [origenHuesped, setOrigenHuesped] = useState('TODOS');
  const [habitacionFiltroId, setHabitacionFiltroId] = useState('');
  const [buscarHistorial, setBuscarHistorial] = useState('');
  const [contenedorEncabezado, setContenedorEncabezado] = useState(null);

  useEffect(() => {
    setContenedorEncabezado(document.getElementById('encabezado-acciones'));
  }, []);

  const [financiero, setFinanciero] = useState(null);
  const [metricas, setMetricas] = useState(null);
  const [inventario, setInventario] = useState(null);
  const [libro, setLibro] = useState([]);
  const [habitaciones, setHabitaciones] = useState([]);
  const [historialHabitaciones, setHistorialHabitaciones] = useState([]);
  const [detalleEstadia, setDetalleEstadia] = useState(null);

  const cargar = async () => {
    try {
      const rutaHist = `/reportes/historial-habitaciones?inicio=${inicio}&fin=${fin}${habitacionFiltroId ? `&habitacionId=${habitacionFiltroId}` : ''}`;
      const resultados = await Promise.allSettled([
        api.obtener(`/reportes/financiero?inicio=${inicio}&fin=${fin}`),
        api.obtener(`/reportes/metricas-hoteleras?inicio=${inicio}&fin=${fin}`),
        api.obtener(`/reportes/inventario?inicio=${inicio}&fin=${fin}`),
        api.obtener(`/reportes/libro-huespedes?inicio=${inicio}&fin=${fin}&origen=${origenHuesped}`),
        api.obtener('/habitaciones'),
        api.obtener(rutaHist)
      ]);

      const [finRes, metRes, invRes, libRes, habsRes, histRes] = resultados;
      if (finRes.status === 'fulfilled') setFinanciero(finRes.value);
      if (metRes.status === 'fulfilled') setMetricas(metRes.value);
      if (invRes.status === 'fulfilled') setInventario(invRes.value);
      if (libRes.status === 'fulfilled') setLibro(libRes.value);
      if (habsRes.status === 'fulfilled') setHabitaciones(habsRes.value);
      if (histRes.status === 'fulfilled') setHistorialHabitaciones(histRes.value);

      const fallido = resultados.find((r) => r.status === 'rejected');
      if (fallido) {
        error(fallido.reason?.message || 'No se pudo cargar parte de los reportes.');
      }
    } catch (err) {
      error(err.message);
    }
  };

  useEffect(() => {
    cargar();
  }, [inicio, fin, origenHuesped, habitacionFiltroId]);

  const descargarLibroCsv = () => {
    exportarCsv(
      `libro-huespedes-${inicio}-a-${fin}.csv`,
      [
        { clave: 'reservaCodigo', etiqueta: 'Código Reserva' },
        { clave: 'rolEstadia', etiqueta: 'Rol' },
        { clave: 'habitaciones', etiqueta: 'Habitaciones' },
        { clave: 'tipoDocumento', etiqueta: 'Tipo Doc.' },
        { clave: 'numeroDocumento', etiqueta: 'Nro. Documento' },
        { clave: 'nombreCompleto', etiqueta: 'Huésped' },
        { clave: 'nacionalidad', etiqueta: 'Nacionalidad' },
        { clave: 'fechaEntrada', etiqueta: 'Entrada' },
        { clave: 'fechaSalida', etiqueta: 'Salida' },
        { clave: 'estado', etiqueta: 'Estado' }
      ],
      libro
    );
  };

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

  const filtroFechasEncabezado = (
    <div className="filtro-fechas-encabezado">
      <label className="filtro-fechas-campo">
        <span className="filtro-fechas-etiqueta">Desde</span>
        <input
          type="date"
          className="filtro-fechas-entrada"
          value={inicio}
          onChange={(e) => setInicio(e.target.value)}
        />
      </label>
      <label className="filtro-fechas-campo">
        <span className="filtro-fechas-etiqueta">Hasta</span>
        <input
          type="date"
          className="filtro-fechas-entrada"
          value={fin}
          onChange={(e) => setFin(e.target.value)}
        />
      </label>
      <button
        type="button"
        className="boton boton-primario filtro-fechas-boton"
        onClick={cargar}
      >
        <RefreshCw size={14} /> Actualizar
      </button>
    </div>
  );

  return (
    <div>
      {contenedorEncabezado ? createPortal(filtroFechasEncabezado, contenedorEncabezado) : null}

      <div className="barra-pestanas">
        <button type="button" className={`pestana ${pestana === 'financiero' ? 'activa' : ''}`} onClick={() => setPestana('financiero')}>
          Dinero y Cierres de Caja
        </button>
        <button type="button" className={`pestana ${pestana === 'metricas' ? 'activa' : ''}`} onClick={() => setPestana('metricas')}>
          Ocupación y Reservas
        </button>
        <button type="button" className={`pestana ${pestana === 'inventario' ? 'activa' : ''}`} onClick={() => setPestana('inventario')}>
          Productos y Ganancias
        </button>
        <button type="button" className={`pestana ${pestana === 'huespedes' ? 'activa' : ''}`} onClick={() => setPestana('huespedes')}>
          Clientes Alojados
        </button>
        <button type="button" className={`pestana ${pestana === 'historialHabitaciones' ? 'activa' : ''}`} onClick={() => setPestana('historialHabitaciones')}>
          Historial de Habitaciones ({historialHabitaciones.length})
        </button>
      </div>

      {pestana === 'financiero' && financiero && (
        <div>
          <div className="grilla-metricas">
            <TarjetaMetrica etiqueta="Hospedaje" valor={formatearMoneda(financiero.ingresosPorRubro.hospedaje)} />
            <TarjetaMetrica etiqueta="Ventas Tienda / Minibar" valor={formatearMoneda(financiero.ingresosPorRubro.tiendaPos)} />
            <TarjetaMetrica etiqueta="Otros Cargos" valor={formatearMoneda(financiero.ingresosPorRubro.otros)} />
            <TarjetaMetrica etiqueta="Total Cobrado" valor={formatearMoneda(financiero.totalRecaudadoPagos)} colorFondo="#dcfce7" />
          </div>

          <div className="grilla-2">
            <div className="tarjeta">
              <h3 className="tarjeta-titulo" style={{ marginBottom: 12 }}>Resumen según Forma de Pago</h3>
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
                    {financiero.desgloseMetodoPago.map((m) => (
                      <tr key={m.metodoPago}>
                        <td><strong>{m.metodoPago}</strong></td>
                        <td>{m.cantidad}</td>
                        <td className="numeros-tabulares"><strong>{formatearMoneda(m.totalMonedaBase)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="tarjeta">
              <h3 className="tarjeta-titulo" style={{ marginBottom: 12 }}>Cierres de Caja por Turno</h3>
              <div className="contenedor-tabla">
                <table className="tabla-datos">
                  <thead>
                    <tr>
                      <th>Turno</th>
                      <th>Usuario</th>
                      <th>Esperado</th>
                      <th>Real</th>
                      <th>Diferencia</th>
                    </tr>
                  </thead>
                  <tbody>
                    {financiero.cierresCaja.map((c) => (
                      <tr key={c.turnoCajaId}>
                        <td>#{c.turnoCajaId}</td>
                        <td>{c.usuario}</td>
                        <td className="numeros-tabulares">{formatearMoneda(c.montoFinalEsperado)}</td>
                        <td className="numeros-tabulares">{c.montoFinalReal !== null ? formatearMoneda(c.montoFinalReal) : '-'}</td>
                        <td className="numeros-tabulares" style={{ fontWeight: 700, color: (c.diferencia || 0) < 0 ? 'var(--peligro)' : 'var(--exito)' }}>
                          {c.diferencia !== null ? formatearMoneda(c.diferencia) : c.estado}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {pestana === 'metricas' && metricas && (
        <div>
          <div className="grilla-metricas">
            <TarjetaMetrica etiqueta="% Ocupación" valor={`${metricas.porcentajeOcupacion}%`} detalle={`${metricas.nochesVendidas} de ${metricas.nochesDisponibles} noches disp.`} />
            <TarjetaMetrica etiqueta="Tarifa Promedio por Noche" valor={formatearMoneda(metricas.adr)} />
            <TarjetaMetrica etiqueta="Ingreso Promedio por Habitación" valor={formatearMoneda(metricas.revPar)} detalle={`${metricas.habitacionesActivas} habitaciones activas`} />
            <TarjetaMetrica etiqueta="Ingresos Hospedaje" valor={formatearMoneda(metricas.ingresosHospedaje)} />
          </div>

          <div className="tarjeta">
            <h3 className="tarjeta-titulo" style={{ marginBottom: 12 }}>Por dónde llegaron las reservas</h3>
            <div className="contenedor-tabla">
              <table className="tabla-datos">
                <thead>
                  <tr>
                    <th>Medio</th>
                    <th>Cantidad de Reservas</th>
                  </tr>
                </thead>
                <tbody>
                  {metricas.reservasPorCanal.map((c) => (
                    <tr key={c.canal}>
                      <td><strong>{c.canal}</strong></td>
                      <td>{c.cantidad}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {pestana === 'inventario' && inventario && (
        <div className="grilla-2">
          <div className="tarjeta">
            <h3 className="tarjeta-titulo" style={{ marginBottom: 12 }}>Productos Más Vendidos y Ganancias</h3>
            <div className="contenedor-tabla">
              <table className="tabla-datos">
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Cant.</th>
                    <th>Ingreso</th>
                    <th>Costo</th>
                    <th>Ganancia</th>
                  </tr>
                </thead>
                <tbody>
                  {inventario.masVendidosYRentabilidad.map((p) => (
                    <tr key={p.productoId}>
                      <td><strong>{p.nombre}</strong></td>
                      <td>{p.cantidadVendida}</td>
                      <td className="numeros-tabulares">{formatearMoneda(p.ingresoTotal)}</td>
                      <td className="numeros-tabulares">{formatearMoneda(p.costoTotal)}</td>
                      <td className="numeros-tabulares" style={{ color: 'var(--exito)', fontWeight: 700 }}>{formatearMoneda(p.rentabilidad)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div style={{ display: 'grid', gap: 16 }}>
            <div className="tarjeta">
              <h3 className="tarjeta-titulo" style={{ marginBottom: 10 }}>Productos por Agotarse</h3>
              <div className="contenedor-tabla">
                <table className="tabla-datos">
                  <thead>
                    <tr>
                      <th>Producto</th>
                      <th>Actual</th>
                      <th>Mínimo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inventario.alertasStockBajo.map((p) => (
                      <tr key={p.productoId}>
                        <td><strong>{p.nombre}</strong></td>
                        <td><span className="insignia insignia-peligro">{p.stockActual}</span></td>
                        <td>{p.stockMinimo}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="tarjeta">
              <h3 className="tarjeta-titulo" style={{ marginBottom: 10 }}>Pérdidas y Regalos</h3>
              <div className="contenedor-tabla">
                <table className="tabla-datos">
                  <thead>
                    <tr>
                      <th>Producto</th>
                      <th>Tipo</th>
                      <th>Cant.</th>
                      <th>Costo aprox.</th>
                      <th>Motivo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inventario.mermasYCortesias.map((m) => (
                      <tr key={m.movimientoId}>
                        <td>{m.producto}</td>
                        <td><InsigniaEstado valor={m.tipoMovimiento} /></td>
                        <td>{m.cantidad}</td>
                        <td className="numeros-tabulares">{formatearMoneda(m.costoEstimado)}</td>
                        <td>{m.motivo || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {pestana === 'huespedes' && (
        <div className="tarjeta">
          <div className="tarjeta-encabezado">
            <h3 className="tarjeta-titulo">Clientes Alojados por Fecha</h3>
            <div style={{ display: 'flex', gap: 8 }}>
              <select className="campo-seleccion" style={{ width: 170 }} value={origenHuesped} onChange={(e) => setOrigenHuesped(e.target.value)}>
                <option value="TODOS">Todos</option>
                <option value="NACIONALES">Nacionales</option>
                <option value="EXTRANJEROS">Extranjeros</option>
              </select>
              <button type="button" className="boton boton-acento" onClick={descargarLibroCsv}>
                <Download size={15} /> Exportar CSV
              </button>
            </div>
          </div>

          <div className="contenedor-tabla">
            <table className="tabla-datos">
              <thead>
                <tr>
                  <th>Reserva</th>
                  <th>Rol</th>
                  <th>Hab.</th>
                  <th>Documento</th>
                  <th>Huésped</th>
                  <th>Nacionalidad</th>
                  <th>Entrada</th>
                  <th>Salida</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {libro.map((row, idx) => (
                  <tr key={idx}>
                    <td><strong>{row.reservaCodigo}</strong></td>
                    <td>{row.rolEstadia}</td>
                    <td>{row.habitaciones}</td>
                    <td>{row.tipoDocumento} {row.numeroDocumento}</td>
                    <td>{row.nombreCompleto}</td>
                    <td>{row.nacionalidad}</td>
                    <td>{formatearFechaHora(row.fechaEntrada)}</td>
                    <td>{formatearFechaHora(row.fechaSalida)}</td>
                    <td><InsigniaEstado valor={row.estado} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {pestana === 'historialHabitaciones' && (
        <div className="tarjeta">
          <div className="tarjeta-encabezado">
            <div>
              <h3 className="tarjeta-titulo">Historial de Habitaciones Usadas</h3>
              <div style={{ fontSize: 12, color: 'var(--texto-tenue)' }}>
                Solo estadías con ingreso efectivo (en casa, salidas registradas y cambios de habitación)
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                className="campo-entrada"
                style={{ width: 220 }}
                placeholder="Buscar huésped, DNI o código..."
                value={buscarHistorial}
                onChange={(e) => setBuscarHistorial(e.target.value)}
              />
              <select className="campo-seleccion" style={{ width: 185 }} value={habitacionFiltroId} onChange={(e) => setHabitacionFiltroId(e.target.value)}>
                <option value="">Todas las habitaciones</option>
                {habitaciones.map((h) => (
                  <option key={h.habitacionId} value={h.habitacionId}>
                    Hab. {h.numero} ({h.tipoNombre})
                  </option>
                ))}
              </select>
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
        </div>
      )}

      {/* Modal Detalle Completo de Habitación Usada */}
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
