import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  BedDouble,
  LogIn,
  LogOut,
  Wallet,
  ShoppingBag,
  AlertTriangle,
  PackageOpen,
  ClipboardList,
  Clock,
  BarChart2,
  List,
  Calendar,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { api } from '../servicios/clienteApi';
import { usarNotificaciones } from '../contextos/ContextoNotificaciones';
import TarjetaMetrica from '../componentes/TarjetaMetrica';
import InsigniaEstado from '../componentes/InsigniaEstado';
import { fechaInputHoy, formatearFecha, formatearFechaHora, formatearMoneda } from '../utilidades/formato';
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

function obtenerIndiceSlot15Min(item) {
  if (item?.horaTexto && item.horaTexto.includes(':')) {
    const [hhStr, mmStr] = item.horaTexto.split(':');
    const hh = Number(hhStr);
    const mm = Number(mmStr);
    if (!Number.isNaN(hh) && !Number.isNaN(mm)) {
      return Math.min(95, Math.max(0, Math.floor((hh * 60 + mm) / 15)));
    }
  }
  const h = Number(item?.hora ?? 0);
  return Math.min(95, Math.max(0, h * 4));
}

function formatearRetraso(minutos) {
  const mins = Math.max(1, Number(minutos || 0));
  if (mins < 60) return `${mins} min`;
  const horas = Math.floor(mins / 60);
  const restoMin = mins % 60;
  if (horas < 24) return restoMin > 0 ? `${horas}h ${restoMin}m` : `${horas}h`;
  const dias = Math.floor(horas / 24);
  const restoH = horas % 24;
  return restoH > 0 ? `${dias}d ${restoH}h` : `${dias}d`;
}

export default function PanelPrincipal() {
  const [fechaFiltro, setFechaFiltro] = useState(() => fechaInputHoy(0));
  const [panel, setPanel] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [vistaFlujo, setVistaFlujo] = useState('grafico'); // grafico | ingresos | salidas
  const [horaHover, setHoraHover] = useState(null);
  const [ahoraReloj, setAhoraReloj] = useState(() => new Date());
  const [contenedorEncabezado, setContenedorEncabezado] = useState(null);
  const [contenedorCentro, setContenedorCentro] = useState(null);
  const { error } = usarNotificaciones();

  useEffect(() => {
    setContenedorEncabezado(document.getElementById('encabezado-acciones'));
    setContenedorCentro(document.getElementById('encabezado-centro'));
    const timer = setInterval(() => setAhoraReloj(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const cargar = async (fechaParam = fechaFiltro) => {
    setCargando(true);
    try {
      const datos = await api.obtener(`/reportes/panel-dia?fecha=${encodeURIComponent(fechaParam)}`);
      setPanel(datos);
      setHoraHover(null);
    } catch (err) {
      error(err.message);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargar(fechaFiltro);
  }, [fechaFiltro]);

  const desplazarDia = (delta) => {
    const base = new Date(`${fechaFiltro}T00:00:00`);
    base.setDate(base.getDate() + delta);
    const anio = base.getFullYear();
    const mes = String(base.getMonth() + 1).padStart(2, '0');
    const dia = String(base.getDate()).padStart(2, '0');
    setFechaFiltro(`${anio}-${mes}-${dia}`);
  };

  if (cargando && !panel) {
    return <div className="tarjeta">Cargando resumen del día...</div>;
  }

  if (!panel) {
    return null;
  }

  const esHoy = Boolean(panel.esHoy && fechaFiltro === fechaInputHoy(0));
  const fechaObj = new Date(`${fechaFiltro}T00:00:00`);
  const fechaLarga = Number.isNaN(fechaObj.getTime())
    ? fechaFiltro
    : fechaObj.toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const fechaCorta = formatearFecha(`${fechaFiltro}T00:00:00`);

  const hab = panel.resumenHabitaciones;
  const dinero = panel.dineroEntrante || {};
  const pagosHab = Number(dinero.cantidadPagosHabitacion || 0);
  const pagosBod = Number(dinero.cantidadPagosBodega || 0);
  const llegadasDia = panel.flujoHoy?.llegadas || [];
  const salidasDia = panel.flujoHoy?.salidas || [];
  const vencidasDia = panel.flujoHoy?.vencidas || [];
  const vencidasAlerta = panel.salidasVencidas || [];

  const serieSlots = [];
  for (let slot = 0; slot < 96; slot += 1) {
    const h = Math.floor(slot / 4);
    const m = (slot % 4) * 15;
    serieSlots.push({
      slot,
      hora: h,
      minuto: m,
      etiqueta: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
      etiquetaHora: m === 0 ? `${String(h).padStart(2, '0')}h` : null,
      ingresos: [],
      salidas: [],
      vencidas: []
    });
  }
  for (const item of llegadasDia) {
    serieSlots[obtenerIndiceSlot15Min(item)].ingresos.push(item);
  }
  for (const item of salidasDia) {
    serieSlots[obtenerIndiceSlot15Min(item)].salidas.push(item);
  }
  for (const item of vencidasDia) {
    serieSlots[obtenerIndiceSlot15Min(item)].vencidas.push(item);
  }

  const maxValorCrudo = Math.max(
    2,
    ...serieSlots.map((s) => Math.max(s.ingresos.length, s.salidas.length, s.vencidas.length))
  );
  const pasoY = maxValorCrudo <= 4 ? 1 : 2;
  const maxEjeY = Math.ceil(maxValorCrudo / pasoY) * pasoY;
  const marcasY = [];
  for (let y = 0; y <= maxEjeY; y += pasoY) {
    marcasY.push(y);
  }

  // Geometría compacta del gráfico SVG (24 horas en bloques de 15 minutos: 96 intervalos)
  const anchoSvg = 1200;
  const altoSvg = 166;
  const padIzq = 32;
  const padDer = 18;
  const padSup = 24;
  const padInf = 26;
  const anchoUtil = anchoSvg - padIzq - padDer;
  const altoUtil = altoSvg - padSup - padInf;
  const yBase = padSup + altoUtil;

  const coordX = (slotIdx) => padIzq + (slotIdx / 96) * anchoUtil;
  const coordY = (val) => yBase - (val / maxEjeY) * altoUtil;

  const puntosIngresos = serieSlots.map((s, i) => {
    const v = s.ingresos.length;
    const chocaOtro = v > 0 && (v === s.salidas.length || v === s.vencidas.length);
    return { x: coordX(i) + (chocaOtro ? -3.5 : 0), y: coordY(v) };
  });
  const puntosSalidas = serieSlots.map((s, i) => {
    const v = s.salidas.length;
    const chocaConIng = v > 0 && v === s.ingresos.length;
    const chocaConVen = v > 0 && v === s.vencidas.length;
    const dx = chocaConIng && chocaConVen ? 0 : chocaConIng ? 3.5 : chocaConVen ? -3.5 : 0;
    return { x: coordX(i) + dx, y: coordY(v) };
  });
  const puntosVencidas = serieSlots.map((s, i) => {
    const v = s.vencidas.length;
    const chocaOtro = v > 0 && (v === s.ingresos.length || v === s.salidas.length);
    return { x: coordX(i) + (chocaOtro ? 4 : 0), y: coordY(v) };
  });

  const rutaIngresos = construirRutaCurva(puntosIngresos, yBase, padSup);
  const rutaSalidas = construirRutaCurva(puntosSalidas, yBase, padSup);
  const rutaVencidas = construirRutaCurva(puntosVencidas, yBase, padSup);

  const horaActual = ahoraReloj.getHours();
  const minutoActual = ahoraReloj.getMinutes();
  const slotAhoraActual = Math.min(95, Math.floor((horaActual * 60 + minutoActual) / 15));
  const slotAhoraDecimal = Math.min(95.9, (horaActual * 60 + minutoActual) / 15);
  const xAhora = coordX(slotAhoraDecimal);
  const xAhoraPill = Math.max(padIzq + 40, Math.min(anchoSvg - padDer - 40, xAhora));
  const horaAhoraTexto = `${String(horaActual).padStart(2, '0')}:${String(minutoActual).padStart(2, '0')}`;

  const primerSlotConDatos = serieSlots.find(
    (s) => s.ingresos.length > 0 || s.salidas.length > 0 || s.vencidas.length > 0
  )?.slot;
  const slotActivo = horaHover ?? (
    serieSlots.some(
      (s) => s.slot === slotAhoraActual && (s.ingresos.length > 0 || s.salidas.length > 0 || s.vencidas.length > 0)
    )
      ? slotAhoraActual
      : primerSlotConDatos ?? slotAhoraActual
  );
  const idxActivo = serieSlots.findIndex((s) => s.slot === slotActivo);
  const infoHora = idxActivo >= 0 ? serieSlots[idxActivo] : null;

  const filtroFechaEncabezado = (
    <div className="panel-fecha-controles">
      <button
        type="button"
        className="boton boton-secundario boton-pequeno"
        title="Día anterior"
        onClick={() => desplazarDia(-1)}
      >
        <ChevronLeft size={14} />
      </button>
      <label className="panel-input-fecha">
        <span>Ver día:</span>
        <input
          type="date"
          className="campo-entrada"
          value={fechaFiltro}
          onChange={(e) => {
            if (e.target.value) setFechaFiltro(e.target.value);
          }}
        />
      </label>
      <button
        type="button"
        className="boton boton-secundario boton-pequeno"
        title="Día siguiente"
        onClick={() => desplazarDia(1)}
      >
        <ChevronRight size={14} />
      </button>
      {!esHoy && (
        <button
          type="button"
          className="boton boton-primario boton-pequeno"
          onClick={() => setFechaFiltro(fechaInputHoy(0))}
        >
          Hoy
        </button>
      )}
    </div>
  );

  const textoFechaCentro = (
    <div className="panel-fecha-texto">
      <Calendar size={15} />
      <span style={{ textTransform: 'capitalize' }}>{fechaLarga}</span>
      {esHoy && <span className="insignia insignia-exito">Hoy</span>}
      {cargando && <span style={{ fontSize: 12, color: 'var(--texto-tenue)' }}>Actualizando...</span>}
    </div>
  );

  return (
    <div>
      {contenedorCentro && createPortal(textoFechaCentro, contenedorCentro)}
      {contenedorEncabezado && createPortal(filtroFechaEncabezado, contenedorEncabezado)}

      <div className="grilla-metricas panel-grilla-metricas">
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
          detalle={hab.bloqueadas > 0 ? `${hab.bloqueadas} bloqueada(s)` : `${hab.sucias} por limpiar`}
          icono={LogIn}
          colorFondo="#dbeafe"
          colorIcono="#1d4ed8"
        />
        <TarjetaMetrica
          etiqueta="% de Ocupación"
          valor={`${hab.total > 0 ? Math.min(100, Math.round((hab.ocupadas / hab.total) * 1000) / 10) : 0}%`}
          detalle={`${hab.ocupadas} de ${hab.total} hab. · ${hab.reservadas} reservadas`}
          icono={BarChart2}
          colorFondo="#fef3c7"
          colorIcono="#b45309"
        />
        <TarjetaMetrica
          etiqueta="Dinero Entrante Habitación"
          valor={formatearMoneda(dinero.habitacion)}
          detalle={pagosHab === 0 ? `Sin cobros el ${fechaCorta}` : `${pagosHab} cobro(s) · ${fechaCorta}`}
          icono={Wallet}
          colorFondo="#e0f2fe"
          colorIcono="#0369a1"
        />
        <TarjetaMetrica
          etiqueta="Dinero Entrante Bodega"
          valor={formatearMoneda(dinero.bodega)}
          detalle={pagosBod === 0 ? `Sin ventas el ${fechaCorta}` : `${pagosBod} venta(s) · ${fechaCorta}`}
          icono={ShoppingBag}
          colorFondo="#f1f5f9"
          colorIcono="#334155"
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
                {esHoy
                  ? `Distribución 24 horas para hoy (${fechaCorta})`
                  : `Distribución 24 horas para el ${fechaCorta}`}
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
              <span className="panel-leyenda-item vencida">
                <span className="panel-leyenda-punto vencida" />
                Vencidas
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
              <button
                type="button"
                className={`panel-vista-btn ${vencidasAlerta.length > 0 ? 'alerta' : ''} ${vistaFlujo === 'vencidas' ? 'activo' : ''}`}
                onClick={() => setVistaFlujo('vencidas')}
              >
                <AlertTriangle size={13} /> Vencidas ({vencidasAlerta.length})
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
                onMouseLeave={() => setHoraHover(null)}
              >
                <defs>
                  <linearGradient id="gradIngresos" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0284c7" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#0284c7" stopOpacity="0.01" />
                  </linearGradient>
                  <linearGradient id="gradSalidas" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#d97706" stopOpacity="0.20" />
                    <stop offset="100%" stopColor="#d97706" stopOpacity="0.01" />
                  </linearGradient>
                  <linearGradient id="gradVencidas" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#dc2626" stopOpacity="0.26" />
                    <stop offset="100%" stopColor="#dc2626" stopOpacity="0.01" />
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

                {/* Áreas con degradado suave */}
                <path d={rutaSalidas.area} fill="url(#gradSalidas)" />
                <path d={rutaIngresos.area} fill="url(#gradIngresos)" />
                <path d={rutaVencidas.area} fill="url(#gradVencidas)" />

                {/* Curvas suaves */}
                <path
                  d={rutaSalidas.linea}
                  fill="none"
                  stroke="#d97706"
                  strokeWidth="2.1"
                  strokeOpacity="0.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={rutaIngresos.linea}
                  fill="none"
                  stroke="#0284c7"
                  strokeWidth="2.1"
                  strokeOpacity="0.92"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={rutaVencidas.linea}
                  fill="none"
                  stroke="#dc2626"
                  strokeWidth="2.3"
                  strokeOpacity="0.95"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Línea base neutra para que y=0 se vea limpio */}
                <line
                  x1={padIzq}
                  y1={yBase}
                  x2={anchoSvg - padDer}
                  y2={yBase}
                  stroke="#d4d4d8"
                  strokeWidth="1.2"
                />

                {/* Indicador de hora actual (solo cuando se consulta Hoy) */}
                {esHoy && (
                  <g>
                    <line
                      x1={xAhora}
                      y1={padSup - 4}
                      x2={xAhora}
                      y2={yBase}
                      stroke="#de5d65"
                      strokeWidth="1.5"
                      strokeDasharray="4 3"
                    />
                    <circle cx={xAhora} cy={yBase} r="3.5" fill="#de5d65" />
                    <rect
                      x={xAhoraPill - 38}
                      y={2}
                      width="76"
                      height="17"
                      rx="8.5"
                      fill="#de5d65"
                    />
                    <text
                      x={xAhoraPill}
                      y={13.5}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="700"
                      fill="#ffffff"
                    >
                      Ahora · {horaAhoraTexto}
                    </text>
                  </g>
                )}

                {/* Puntos discretos en cada intervalo de 15 min con movimientos */}
                {serieSlots.map((s, idx) => (
                  <g key={`pts-${s.slot}`}>
                    {s.salidas.length > 0 && idx !== idxActivo && (
                      <circle
                        cx={puntosSalidas[idx].x}
                        cy={puntosSalidas[idx].y}
                        r="3"
                        fill="#d97706"
                        stroke="#ffffff"
                        strokeWidth="1.4"
                      />
                    )}
                    {s.ingresos.length > 0 && idx !== idxActivo && (
                      <circle
                        cx={puntosIngresos[idx].x}
                        cy={puntosIngresos[idx].y}
                        r="3"
                        fill="#0284c7"
                        stroke="#ffffff"
                        strokeWidth="1.4"
                      />
                    )}
                    {s.vencidas.length > 0 && idx !== idxActivo && (
                      <circle
                        cx={puntosVencidas[idx].x}
                        cy={puntosVencidas[idx].y}
                        r="3.4"
                        fill="#dc2626"
                        stroke="#ffffff"
                        strokeWidth="1.4"
                      />
                    )}
                  </g>
                ))}

                {/* Guía vertical e indicadores del punto seleccionado */}
                {idxActivo >= 0 && infoHora && (
                  <g>
                    <line
                      x1={coordX(idxActivo)}
                      y1={padSup}
                      x2={coordX(idxActivo)}
                      y2={yBase}
                      stroke="#94a3b8"
                      strokeDasharray="3 3"
                      strokeWidth="1.2"
                    />
                    {infoHora.salidas.length > 0 && (
                      <circle
                        cx={puntosSalidas[idxActivo].x}
                        cy={puntosSalidas[idxActivo].y}
                        r="5"
                        fill="#d97706"
                        stroke="#ffffff"
                        strokeWidth="2"
                      />
                    )}
                    {infoHora.ingresos.length > 0 && (
                      <circle
                        cx={puntosIngresos[idxActivo].x}
                        cy={puntosIngresos[idxActivo].y}
                        r="5"
                        fill="#0284c7"
                        stroke="#ffffff"
                        strokeWidth="2"
                      />
                    )}
                    {infoHora.vencidas.length > 0 && (
                      <circle
                        cx={puntosVencidas[idxActivo].x}
                        cy={puntosVencidas[idxActivo].y}
                        r="5.4"
                        fill="#dc2626"
                        stroke="#ffffff"
                        strokeWidth="2"
                      />
                    )}
                  </g>
                )}

                {/* Etiquetas del eje X (cada hora + marca de media hora) y zonas interactivas cada 15 min */}
                {serieSlots.map((s, idx) => {
                  const x = coordX(idx);
                  const anchoPaso = anchoUtil / 96;
                  const esHoraActiva = infoHora && s.hora === infoHora.hora;
                  return (
                    <g key={s.slot}>
                      {s.minuto === 30 && (
                        <line
                          x1={x}
                          y1={yBase}
                          x2={x}
                          y2={yBase + 4}
                          stroke="#d4d4d8"
                          strokeWidth="1"
                        />
                      )}
                      {s.etiquetaHora && (
                        <text
                          x={x}
                          y={yBase + 16}
                          textAnchor="middle"
                          fontSize="10.5"
                          fontWeight={esHoraActiva ? '800' : '500'}
                          fill={esHoraActiva ? '#18181b' : '#71717a'}
                        >
                          {s.etiquetaHora}
                        </text>
                      )}
                      <rect
                        x={x - anchoPaso / 2}
                        y={padSup}
                        width={anchoPaso}
                        height={altoUtil + 20}
                        fill="transparent"
                        style={{ cursor: 'pointer' }}
                        onMouseEnter={() => setHoraHover(s.slot)}
                        onClick={() => setHoraHover(s.slot)}
                      />
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="panel-detalle-hora">
              <span className="panel-detalle-hora-titulo">
                <Clock size={14} /> {infoHora?.etiqueta || '00:00'}
              </span>
              {!infoHora || (infoHora.ingresos.length === 0 && infoHora.salidas.length === 0 && infoHora.vencidas.length === 0) ? (
                <span style={{ color: 'var(--texto-tenue)' }}>
                  Sin ingresos ni salidas en este bloque de 15 min. Pasa el cursor sobre las curvas para ver el detalle.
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
                      <span style={{ color: item.completada ? 'var(--exito)' : 'var(--advertencia)', fontWeight: 700 }}>
                        ({item.completada ? 'Ya salió' : 'Pendiente'})
                      </span>
                    </span>
                  ))}
                  {infoHora.vencidas.map((item) => (
                    <Link
                      key={`ve-${item.reservaId}`}
                      to={`/rack?reserva=${item.reservaId}`}
                      className="panel-detalle-chip vencida"
                    >
                      <span className="panel-detalle-chip-punto vencida" />
                      <strong>Vencida {item.horaTexto}</strong> · Hab. {item.habitaciones.join(', ')} · {item.huesped}
                      <span style={{ color: 'var(--peligro)', fontWeight: 700 }}>
                        (Retraso {formatearRetraso(item.minutosRetraso)} · Extender o cerrar)
                      </span>
                    </Link>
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
                {esHoy ? 'Llegadas esperadas e ingresos realizados hoy' : `Ingresos programados o realizados el ${fechaCorta}`}
              </span>
              <Link to="/rack" className="boton boton-secundario boton-pequeno">Ver Calendario</Link>
            </div>
            <div className="contenedor-tabla">
              {llegadasDia.length === 0 ? (
                <p style={{ color: 'var(--texto-tenue)', margin: 0 }}>
                  {esHoy ? 'No hay ingresos registrados ni programados para hoy.' : `No hay ingresos registrados ni programados para el ${fechaCorta}.`}
                </p>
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
                {esHoy ? 'Salidas pendientes y completadas de hoy' : `Salidas programadas o registradas el ${fechaCorta}`}
              </span>
              <Link to="/rack" className="boton boton-secundario boton-pequeno">Gestionar</Link>
            </div>
            <div className="contenedor-tabla">
              {salidasDia.length === 0 ? (
                <p style={{ color: 'var(--texto-tenue)', margin: 0 }}>
                  {esHoy ? 'No hay salidas registradas ni pendientes para hoy.' : `No hay salidas registradas ni programadas para el ${fechaCorta}.`}
                </p>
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

        {vistaFlujo === 'vencidas' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
              <span style={{ fontSize: 12.5, color: 'var(--peligro)', fontWeight: 600 }}>
                Estadías activas con salida vencida (registrar salida o ampliar tiempo de estadía)
              </span>
              <Link to="/rack" className="boton boton-secundario boton-pequeno">Ir al Calendario</Link>
            </div>
            <div className="contenedor-tabla">
              {vencidasAlerta.length === 0 ? (
                <p style={{ color: 'var(--texto-tenue)', margin: 0 }}>
                  No hay estadías vencidas sin cerrar.
                </p>
              ) : (
                <table className="tabla-datos">
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Huésped</th>
                      <th>Hab.</th>
                      <th>Salida Programada</th>
                      <th>Tiempo Excedido</th>
                      <th>Estado</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {vencidasAlerta.map((item) => (
                      <tr key={item.reservaId}>
                        <td><strong>{item.codigoReserva}</strong></td>
                        <td>{item.huesped}</td>
                        <td>{item.habitaciones.join(', ') || '-'}</td>
                        <td className="numeros-tabulares">{formatearFechaHora(item.fechaSalidaProgramada)}</td>
                        <td className="numeros-tabulares">
                          <strong style={{ color: 'var(--peligro)' }}>{formatearRetraso(item.minutosRetraso)}</strong>
                        </td>
                        <td>
                          <span className="insignia insignia-peligro">
                            {item.esDelDiaConsultado ? 'VENCIDA' : 'VENCIDA (DÍA ANTERIOR)'}
                          </span>
                        </td>
                        <td>
                          <Link to={`/rack?reserva=${item.reservaId}`} className="boton boton-primario boton-pequeno">
                            Gestionar
                          </Link>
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
            <p style={{ color: 'var(--texto-tenue)', margin: 0 }}>
              {esHoy ? 'Sin avisos pendientes entre turnos.' : `Sin notas registradas el ${fechaCorta}.`}
            </p>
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
