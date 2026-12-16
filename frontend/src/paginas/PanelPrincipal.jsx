import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BedDouble,
  LogIn,
  LogOut,
  Sparkles,
  AlertTriangle,
  PackageOpen,
  ClipboardList,
  Clock,
  BarChart2,
  List
} from 'lucide-react';
import { api } from '../servicios/clienteApi';
import { usarNotificaciones } from '../contextos/ContextoNotificaciones';
import TarjetaMetrica from '../componentes/TarjetaMetrica';
import InsigniaEstado from '../componentes/InsigniaEstado';
import { formatearFecha, formatearFechaHora } from '../utilidades/formato';
import './PanelPrincipal.css';

// Interpolación cúbica monótona para curvas suaves que nunca bajan de la línea base 0
function construirRutaCurva(puntos, yBase, yTope) {
  if (puntos.length === 0) return { linea: '', area: '' };
  if (puntos.length === 1) {
    const p = puntos[0];
    return {
      linea: `M ${p.x} ${p.y}`,
      area: `M ${p.x} ${yBase} L ${p.x} ${p.y} L ${p.x} ${yBase} Z`
    };
  }

  const n = puntos.length;
  const d = [];
  for (let i = 0; i < n - 1; i += 1) {
    const dx = puntos[i + 1].x - puntos[i].x;
    d.push(dx === 0 ? 0 : (puntos[i + 1].y - puntos[i].y) / dx);
  }

  const m = new Array(n).fill(0);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i += 1) {
    if (d[i - 1] * d[i] <= 0) {
      m[i] = 0;
    } else {
      m[i] = (d[i - 1] + d[i]) / 2;
    }
  }

  // Ajuste Fritsch-Carlson para evitar sobrepasos en mesetas o ceros consecutivos
  for (let i = 0; i < n - 1; i += 1) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
    } else {
      const alpha = m[i] / d[i];
      const beta = m[i + 1] / d[i];
      const hip = Math.hypot(alpha, beta);
      if (hip > 3) {
        const tau = 3 / hip;
        m[i] = tau * alpha * d[i];
        m[i + 1] = tau * beta * d[i];
      }
    }
  }

  const acotarY = (y) => Math.max(yTope, Math.min(yBase, y));

  let linea = `M ${puntos[0].x.toFixed(2)} ${puntos[0].y.toFixed(2)}`;
  for (let i = 0; i < n - 1; i += 1) {
    const p0 = puntos[i];
    const p1 = puntos[i + 1];
    const dx = (p1.x - p0.x) / 3;
    const cp1x = p0.x + dx;
    const cp1y = acotarY(p0.y + m[i] * dx);
    const cp2x = p1.x - dx;
    const cp2y = acotarY(p1.y - m[i + 1] * dx);
    linea += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
  }

  const primero = puntos[0];
  const ultimo = puntos[n - 1];
  const area = `${linea} L ${ultimo.x.toFixed(2)} ${yBase.toFixed(2)} L ${primero.x.toFixed(2)} ${yBase.toFixed(2)} Z`;

  return { linea, area };
}

export default function PanelPrincipal() {
  const [panel, setPanel] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [vistaFlujo, setVistaFlujo] = useState('grafico'); // grafico | ingresos | salidas
  const [horaHover, setHoraHover] = useState(null);
  const { error } = usarNotificaciones();

  const cargar = async () => {
    setCargando(true);
    try {
      const datos = await api.obtener('/reportes/panel-dia');
      setPanel(datos);
    } catch (err) {
      error(err.message);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargar();
  }, []);

  if (cargando || !panel) {
    return <div className="tarjeta">Cargando resumen del día...</div>;
  }

  const hab = panel.resumenHabitaciones;
  const llegadasDia = panel.flujoHoy?.llegadas || [];
  const salidasDia = panel.flujoHoy?.salidas || [];

  const serieHoras = [];
  for (let h = 0; h < 24; h += 1) {
    serieHoras.push({
      hora: h,
      etiqueta: `${String(h).padStart(2, '0')}h`,
      ingresos: llegadasDia.filter((m) => m.hora === h),
      salidas: salidasDia.filter((m) => m.hora === h)
    });
  }

  const maxValorCrudo = Math.max(
    2,
    ...serieHoras.map((s) => Math.max(s.ingresos.length, s.salidas.length))
  );
  const pasoY = maxValorCrudo <= 4 ? 1 : 2;
  const maxEjeY = Math.ceil(maxValorCrudo / pasoY) * pasoY;
  const marcasY = [];
  for (let y = 0; y <= maxEjeY; y += pasoY) {
    marcasY.push(y);
  }

  // Geometría compacta del gráfico SVG (24 horas: 00h a 23h)
  const anchoSvg = 1200;
  const altoSvg = 155;
  const padIzq = 32;
  const padDer = 18;
  const padSup = 12;
  const padInf = 26;
  const anchoUtil = anchoSvg - padIzq - padDer;
  const altoUtil = altoSvg - padSup - padInf;
  const yBase = padSup + altoUtil;

  const coordX = (idx) =>
    serieHoras.length <= 1
      ? padIzq + anchoUtil / 2
      : padIzq + (idx / (serieHoras.length - 1)) * anchoUtil;
  const coordY = (val) => yBase - (val / maxEjeY) * altoUtil;

  const puntosIngresos = serieHoras.map((s, i) => ({ x: coordX(i), y: coordY(s.ingresos.length) }));
  const puntosSalidas = serieHoras.map((s, i) => ({ x: coordX(i), y: coordY(s.salidas.length) }));

  const rutaIngresos = construirRutaCurva(puntosIngresos, yBase, padSup);
  const rutaSalidas = construirRutaCurva(puntosSalidas, yBase, padSup);

  const horaActual = new Date().getHours();
  const primeraConDatos = serieHoras.find((s) => s.ingresos.length > 0 || s.salidas.length > 0)?.hora;
  const horaActiva = horaHover ?? (
    serieHoras.some((s) => s.hora === horaActual && (s.ingresos.length > 0 || s.salidas.length > 0))
      ? horaActual
      : primeraConDatos ?? horaActual
  );
  const idxActivo = serieHoras.findIndex((s) => s.hora === horaActiva);
  const infoHora = idxActivo >= 0 ? serieHoras[idxActivo] : null;

  return (
    <div>
      <div className="grilla-metricas">
        <TarjetaMetrica
          etiqueta="Disponibles"
          valor={hab.disponibles}
          detalle={`De ${hab.total} habitaciones activas`}
          icono={BedDouble}
          colorFondo="#dcfce7"
          colorIcono="#15803d"
        />
        <TarjetaMetrica
          etiqueta="Ocupadas"
          valor={hab.ocupadas}
          detalle={`${hab.reservadas} reservadas · ${hab.bloqueadas} bloqueadas`}
          icono={LogIn}
          colorFondo="#dbeafe"
          colorIcono="#1d4ed8"
        />
        <TarjetaMetrica
          etiqueta="Por Limpiar"
          valor={hab.sucias}
          detalle={`${hab.enLimpieza} en limpieza · ${hab.limpias} limpias`}
          icono={Sparkles}
          colorFondo="#ffedd5"
          colorIcono="#c2410c"
        />
        <TarjetaMetrica
          etiqueta="Llegadas Hoy"
          valor={panel.llegadasEsperadas.length}
          detalle={`${panel.salidasPendientes.length} salidas pendientes`}
          icono={LogOut}
          colorFondo="#fef3c7"
          colorIcono="#b45309"
        />
      </div>

      <div className="tarjeta panel-grafico-tarjeta">
        <div className="panel-grafico-cabecera">
          <div className="panel-grafico-titulo-bloque">
            <div className="panel-grafico-icono">
              <Clock size={18} />
            </div>
            <div>
              <h3 className="tarjeta-titulo">Horarios de Mayor Afluencia (Ingresos vs Salidas)</h3>
              <div className="panel-grafico-subtitulo">
                Distribución 24 horas para hoy ({formatearFecha(new Date().toISOString())})
              </div>
            </div>
          </div>

          <div className="panel-grafico-controles">
            <div className="panel-grafico-leyenda">
              <span className="panel-leyenda-item ingreso">
                <span className="panel-leyenda-punto ingreso" />
                Ingresos
              </span>
              <span className="panel-leyenda-item salida">
                <span className="panel-leyenda-punto salida" />
                Salidas
              </span>
            </div>

            <div className="panel-vista-selector" role="tablist" aria-label="Vista de afluencia">
              <button
                type="button"
                className={`panel-vista-btn ${vistaFlujo === 'grafico' ? 'activo' : ''}`}
                onClick={() => setVistaFlujo('grafico')}
              >
                <BarChart2 size={13} /> Gráfico
              </button>
              <button
                type="button"
                className={`panel-vista-btn ${vistaFlujo === 'ingresos' ? 'activo' : ''}`}
                onClick={() => setVistaFlujo('ingresos')}
              >
                <List size={13} /> Ingresos ({llegadasDia.length})
              </button>
              <button
                type="button"
                className={`panel-vista-btn ${vistaFlujo === 'salidas' ? 'activo' : ''}`}
                onClick={() => setVistaFlujo('salidas')}
              >
                <LogOut size={13} /> Salidas ({salidasDia.length})
              </button>
            </div>
          </div>
        </div>

        {vistaFlujo === 'grafico' && (
          <>
            <div className="panel-svg-envoltura">
              <svg
                className="panel-svg-grafico"
                viewBox={`0 0 ${anchoSvg} ${altoSvg}`}
                role="img"
                aria-label="Gráfico de horarios de mayor afluencia entre ingresos y salidas"
              >
                <defs>
                  <linearGradient id="gradIngresos" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#15803d" stopOpacity="0.30" />
                    <stop offset="100%" stopColor="#15803d" stopOpacity="0.01" />
                  </linearGradient>
                  <linearGradient id="gradSalidas" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#de5d65" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#de5d65" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {/* Líneas guía horizontales y eje Y */}
                {marcasY.map((val) => {
                  const y = coordY(val);
                  return (
                    <g key={val}>
                      <line
                        x1={padIzq}
                        y1={y}
                        x2={anchoSvg - padDer}
                        y2={y}
                        stroke={val === 0 ? '#d4d4d8' : '#ececef'}
                        strokeDasharray={val === 0 ? undefined : '4 4'}
                        strokeWidth="1"
                      />
                      <text
                        x={padIzq - 10}
                        y={y + 4}
                        textAnchor="end"
                        fontSize="11"
                        fill="#71717a"
                        fontWeight="600"
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}

                {/* Áreas con degradado */}
                <path d={rutaSalidas.area} fill="url(#gradSalidas)" />
                <path d={rutaIngresos.area} fill="url(#gradIngresos)" />

                {/* Curvas suaves */}
                <path
                  d={rutaSalidas.linea}
                  fill="none"
                  stroke="#de5d65"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={rutaIngresos.linea}
                  fill="none"
                  stroke="#15803d"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Guía vertical e indicadores del punto seleccionado */}
                {idxActivo >= 0 && infoHora && (
                  <g>
                    <line
                      x1={coordX(idxActivo)}
                      y1={padSup}
                      x2={coordX(idxActivo)}
                      y2={yBase}
                      stroke="#a1a1aa"
                      strokeDasharray="3 3"
                      strokeWidth="1.2"
                    />
                    <circle
                      cx={coordX(idxActivo)}
                      cy={coordY(infoHora.salidas.length)}
                      r="5"
                      fill="#de5d65"
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                    <circle
                      cx={coordX(idxActivo)}
                      cy={coordY(infoHora.ingresos.length)}
                      r="5"
                      fill="#15803d"
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                  </g>
                )}

                {/* Etiquetas del eje X y zonas interactivas por hora */}
                {serieHoras.map((s, idx) => {
                  const x = coordX(idx);
                  const anchoPaso = anchoUtil / Math.max(1, serieHoras.length - 1);
                  const esActiva = s.hora === horaActiva;
                  return (
                    <g key={s.hora}>
                      <text
                        x={x}
                        y={yBase + 16}
                        textAnchor="middle"
                        fontSize="10.5"
                        fontWeight={esActiva ? '800' : '500'}
                        fill={esActiva ? '#18181b' : '#71717a'}
                      >
                        {s.etiqueta}
                      </text>
                      <rect
                        x={x - anchoPaso / 2}
                        y={padSup}
                        width={anchoPaso}
                        height={altoUtil + 20}
                        fill="transparent"
                        style={{ cursor: 'pointer' }}
                        onMouseEnter={() => setHoraHover(s.hora)}
                        onClick={() => setHoraHover(s.hora)}
                      />
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="panel-detalle-hora">
              <span className="panel-detalle-hora-titulo">
                <Clock size={14} /> {String(horaActiva).padStart(2, '0')}:00
              </span>
              {!infoHora || (infoHora.ingresos.length === 0 && infoHora.salidas.length === 0) ? (
                <span style={{ color: 'var(--texto-tenue)' }}>
                  Sin ingresos ni salidas en esta hora. Pasa el cursor sobre las curvas para ver el detalle.
                </span>
              ) : (
                <>
                  {infoHora.ingresos.map((item) => (
                    <span key={`ll-${item.reservaId}`} className="panel-detalle-chip">
                      <span className="panel-detalle-chip-punto ingreso" />
                      <strong>Ingreso {item.horaTexto}</strong> · Hab. {item.habitaciones.join(', ')} · {item.huesped}
                      <span style={{ color: item.completada ? 'var(--exito)' : 'var(--advertencia)', fontWeight: 700 }}>
                        ({item.completada ? 'Ya ingresó' : 'Por llegar'})
                      </span>
                    </span>
                  ))}
                  {infoHora.salidas.map((item) => (
                    <span key={`sa-${item.reservaId}`} className="panel-detalle-chip">
                      <span className="panel-detalle-chip-punto salida" />
                      <strong>Salida {item.horaTexto}</strong> · Hab. {item.habitaciones.join(', ')} · {item.huesped}
                      <span style={{ color: item.completada ? 'var(--exito)' : 'var(--peligro)', fontWeight: 700 }}>
                        ({item.completada ? 'Ya salió' : 'Pendiente'})
                      </span>
                    </span>
                  ))}
                </>
              )}
            </div>
          </>
        )}

        {vistaFlujo === 'ingresos' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span style={{ fontSize: 12.5, color: 'var(--texto-tenue)', fontWeight: 600 }}>
                Llegadas esperadas e ingresos realizados hoy
              </span>
              <Link to="/rack" className="boton boton-secundario boton-pequeno">Ver Calendario</Link>
            </div>
            <div className="contenedor-tabla">
              {llegadasDia.length === 0 ? (
                <p style={{ color: 'var(--texto-tenue)', margin: 0 }}>No hay ingresos registrados ni programados para hoy.</p>
              ) : (
                <table className="tabla-datos">
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Huésped</th>
                      <th>Hab.</th>
                      <th>Fecha / Hora</th>
                      <th>Canal</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {llegadasDia.map((item) => (
                      <tr key={item.reservaId}>
                        <td><strong>{item.codigoReserva}</strong></td>
                        <td>{item.huesped}</td>
                        <td>{item.habitaciones.join(', ') || '-'}</td>
                        <td className="numeros-tabulares">
                          {formatearFechaHora(item.fechaCheckInReal || item.fechaEntradaProgramada)}
                        </td>
                        <td><InsigniaEstado valor={item.canal} /></td>
                        <td>
                          <span className={`insignia ${item.completada ? 'insignia-exito' : 'insignia-advertencia'}`}>
                            {item.completada ? 'YA INGRESÓ' : 'POR LLEGAR'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {vistaFlujo === 'salidas' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span style={{ fontSize: 12.5, color: 'var(--texto-tenue)', fontWeight: 600 }}>
                Salidas pendientes y completadas de hoy
              </span>
              <Link to="/rack" className="boton boton-secundario boton-pequeno">Gestionar</Link>
            </div>
            <div className="contenedor-tabla">
              {salidasDia.length === 0 ? (
                <p style={{ color: 'var(--texto-tenue)', margin: 0 }}>No hay salidas registradas ni pendientes para hoy.</p>
              ) : (
                <table className="tabla-datos">
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Huésped</th>
                      <th>Hab.</th>
                      <th>Salida Prog. / Real</th>
                      <th>Canal</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {salidasDia.map((item) => (
                      <tr key={item.reservaId}>
                        <td><strong>{item.codigoReserva}</strong></td>
                        <td>{item.huesped}</td>
                        <td>{item.habitaciones.join(', ') || '-'}</td>
                        <td className="numeros-tabulares">
                          {formatearFechaHora(item.completada && item.fechaCheckOutReal ? item.fechaCheckOutReal : item.fechaSalidaProgramada)}
                        </td>
                        <td><InsigniaEstado valor={item.canal} /></td>
                        <td>
                          <span className={`insignia ${item.completada ? 'insignia-exito' : 'insignia-peligro'}`}>
                            {item.completada ? 'YA SALIÓ' : 'PENDIENTE'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="grilla-3">
        <div className="tarjeta">
          <div className="tarjeta-encabezado">
            <h3 className="tarjeta-titulo" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <PackageOpen size={17} /> Productos por Agotarse
            </h3>
            <Link to="/inventario" className="boton boton-secundario boton-pequeno">Ver</Link>
          </div>
          {panel.productosStockBajo.length === 0 ? (
            <p style={{ color: 'var(--texto-tenue)', margin: 0 }}>Todos los productos tienen buen stock.</p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {panel.productosStockBajo.map((p) => (
                <li key={p.productoId} style={{ marginBottom: 6 }}>
                  <strong>{p.nombre}</strong> — Stock: <span style={{ color: 'var(--peligro)', fontWeight: 700 }}>{p.stockActual}</span> (Mín: {p.stockMinimo})
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="tarjeta">
          <div className="tarjeta-encabezado">
            <h3 className="tarjeta-titulo" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <AlertTriangle size={17} /> Fallas por Arreglar
            </h3>
            <Link to="/operacion" className="boton boton-secundario boton-pequeno">Ver</Link>
          </div>
          {panel.incidenciasAbiertas.length === 0 ? (
            <p style={{ color: 'var(--texto-tenue)', margin: 0 }}>Todo funciona bien, sin fallas.</p>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              {panel.incidenciasAbiertas.map((inc) => (
                <div key={inc.incidenciaId} style={{ padding: 8, background: 'var(--fondo-sutil)', borderRadius: 6, border: '1px solid var(--borde-suave)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <strong>Hab. {inc.habitacion}</strong>
                    <InsigniaEstado valor={inc.prioridad} />
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--texto-secundario)' }}>{inc.descripcion}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="tarjeta">
          <div className="tarjeta-encabezado">
            <h3 className="tarjeta-titulo" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <ClipboardList size={17} /> Notas entre Turnos
            </h3>
            <Link to="/operacion" className="boton boton-secundario boton-pequeno">Ver</Link>
          </div>
          {panel.pendientesBitacora.length === 0 ? (
            <p style={{ color: 'var(--texto-tenue)', margin: 0 }}>Sin avisos pendientes entre turnos.</p>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              {panel.pendientesBitacora.map((b) => (
                <div key={b.bitacoraId} style={{ padding: 8, background: 'var(--color-acento-suave)', borderRadius: 6 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 600 }}>
                    {b.habitacion ? `Hab. ${b.habitacion}: ` : ''}{b.mensaje}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--texto-tenue)', marginTop: 2 }}>
                    {b.usuario} · {formatearFechaHora(b.fechaRegistro)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
