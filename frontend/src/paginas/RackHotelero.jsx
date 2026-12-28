import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  UserPlus,
  ArrowRightLeft,
  KeyRound,
  LogIn,
  LogOut,
  XCircle,
  Clock
} from 'lucide-react';
import { api } from '../servicios/clienteApi';
import { usarNotificaciones } from '../contextos/ContextoNotificaciones';
import InsigniaEstado from '../componentes/InsigniaEstado';
import ModalBase from '../componentes/ModalBase';
import SelectorNacionalidad from '../componentes/SelectorNacionalidad';
import DetalleCuentaPanel from '../componentes/DetalleCuentaPanel';
import {
  etiquetaTipoCuenta,
  fechaInputHoy,
  formatearFecha,
  formatearFechaHora,
  formatearMoneda
} from '../utilidades/formato';
import { calcularDesgloseTarifas } from '../utilidades/tarifas';
import './RackHotelero.css';

function formatearCuentaRegresiva(fechaFin, ahoraMs, toleranciaMinutos = 15) {
  if (!fechaFin) return null;
  const finMs = new Date(fechaFin).getTime();
  if (Number.isNaN(finMs)) return null;

  const diffMs = finMs - ahoraMs;
  const toleranciaMs = Math.max(0, Number(toleranciaMinutos || 0)) * 60 * 1000;
  const enTolerancia = diffMs <= 0 && toleranciaMs > 0 && Math.abs(diffMs) <= toleranciaMs;
  const vencido = diffMs <= 0 && !enTolerancia;
  const porVencer = !vencido && !enTolerancia && diffMs <= 30 * 60 * 1000;

  if (enTolerancia) {
    const restSeg = Math.max(0, Math.floor((toleranciaMs + diffMs) / 1000));
    const hTol = Math.floor(restSeg / 3600);
    const mTol = Math.floor((restSeg % 3600) / 60);
    const sTol = restSeg % 60;
    const relojTol = hTol > 0
      ? `${String(hTol).padStart(2, '0')}:${String(mTol).padStart(2, '0')}:${String(sTol).padStart(2, '0')}`
      : `${String(mTol).padStart(2, '0')}:${String(sTol).padStart(2, '0')}`;
    return {
      vencido: false,
      enTolerancia: true,
      porVencer: false,
      reloj: relojTol,
      textoCorto: `Tol. ${relojTol}`,
      textoLargo: `Tolerancia: ${relojTol}`
    };
  }

  const totalSeg = Math.floor(Math.abs(diffMs) / 1000);
  const horas = Math.floor(totalSeg / 3600);
  const minutos = Math.floor((totalSeg % 3600) / 60);
  const segundos = totalSeg % 60;
  const reloj = `${String(horas).padStart(2, '0')}:${String(minutos).padStart(2, '0')}:${String(segundos).padStart(2, '0')}`;

  return {
    vencido,
    enTolerancia: false,
    porVencer,
    reloj,
    textoCorto: vencido ? `Venc. ${reloj}` : reloj,
    textoLargo: vencido ? `Excedido ${reloj}` : `Restante ${reloj}`
  };
}

export default function RackHotelero() {
  const [parametros] = useSearchParams();
  const { exito, error } = usarNotificaciones();

  const [pestana, setPestana] = useState('rack');
  const [fechaInicio, setFechaInicio] = useState(fechaInputHoy(-1));
  const [dias, setDias] = useState(14);
  const [mesSeleccionado, setMesSeleccionado] = useState(() => fechaInputHoy(0).slice(0, 7));
  const [rack, setRack] = useState(null);
  const [resumenMensual, setResumenMensual] = useState(null);
  const [reservas, setReservas] = useState([]);
  const [filtroEstado, setFiltroEstado] = useState('');
  const [buscarReserva, setBuscarReserva] = useState('');

  // Catálogos auxiliares
  const [huespedes, setHuespedes] = useState([]);
  const [tarifas, setTarifas] = useState([]);

  // Modal nueva reserva / walk-in
  const [modalNueva, setModalNueva] = useState(null);
  const [modalNuevoHuesped, setModalNuevoHuesped] = useState(false);
  const [nuevoHuesped, setNuevoHuesped] = useState({
    tipoDocumento: 'DNI',
    numeroDocumento: '',
    nombres: '',
    apellidos: '',
    nacionalidad: '',
    telefono: ''
  });

  // Modal detalle reserva
  const [detalleReserva, setDetalleReserva] = useState(null);
  const [excedenteReserva, setExcedenteReserva] = useState(null);
  const [aplicandoExcedente, setAplicandoExcedente] = useState(false);
  const [cuentaModalId, setCuentaModalId] = useState(null);
  const [versionCuenta, setVersionCuenta] = useState(0);
  const [modalRoomMove, setModalRoomMove] = useState(null);
  const [modalAcompanante, setModalAcompanante] = useState(null);
  const [modalLlaves, setModalLlaves] = useState(null);
  const [modalCheckOut, setModalCheckOut] = useState(null);
  const [ahoraMs, setAhoraMs] = useState(() => Date.now());
  const [toleranciaMinutos, setToleranciaMinutos] = useState(15);

  useEffect(() => {
    const id = setInterval(() => setAhoraMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    api.obtener('/configuracion')
      .then((cfg) => {
        if (typeof cfg?.toleranciaMinutos === 'number') {
          setToleranciaMinutos(cfg.toleranciaMinutos);
        }
      })
      .catch(() => {});
  }, []);

  const cargarRack = async () => {
    try {
      const [anioMes, numMes] = mesSeleccionado.split('-').map(Number);
      const [datosRack, datosMensual, datosReservas, listaHuespedes, listaTarifas] = await Promise.all([
        api.obtener(`/reservas/rack?fechaInicio=${fechaInicio}&dias=${dias}`),
        api.obtener(`/reservas/resumen-mensual?anio=${anioMes}&mes=${numMes}`),
        api.obtener(`/reservas?estado=${encodeURIComponent(filtroEstado)}&buscar=${encodeURIComponent(buscarReserva)}`),
        api.obtener('/huespedes'),
        api.obtener('/tarifas?soloActivas=true')
      ]);
      setRack(datosRack);
      setResumenMensual(datosMensual);
      setReservas(datosReservas);
      setHuespedes(listaHuespedes);
      setTarifas(listaTarifas);
    } catch (err) {
      error(err.message);
    }
  };

  useEffect(() => {
    cargarRack();
  }, [fechaInicio, dias, mesSeleccionado, filtroEstado]);

  useEffect(() => {
    const reservaUrl = parametros.get('reserva');
    if (reservaUrl) {
      setCuentaModalId(null);
      api.obtener(`/reservas/${Number(reservaUrl)}`)
        .then((det) => setDetalleReserva(det))
        .catch((err) => error(err.message));
    }
  }, [parametros]);

  const listaDias = useMemo(() => {
    const arr = [];
    const base = new Date(`${fechaInicio}T00:00:00`);
    for (let i = 0; i < dias; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      arr.push(d);
    }
    return arr;
  }, [fechaInicio, dias]);

  const sumarHorasInputLocal = (fechaIsoLocal, horas) => {
    const base = fechaIsoLocal ? new Date(fechaIsoLocal) : new Date();
    base.setHours(base.getHours() + Number(horas || 0));
    const anio = base.getFullYear();
    const mes = String(base.getMonth() + 1).padStart(2, '0');
    const dia = String(base.getDate()).padStart(2, '0');
    const hh = String(base.getHours()).padStart(2, '0');
    const mm = String(base.getMinutes()).padStart(2, '0');
    return `${anio}-${mes}-${dia}T${hh}:${mm}`;
  };

  const tiposHabitacionDisponibles = useMemo(() => {
    const mapa = new Map();
    for (const h of rack?.habitaciones || []) {
      if (!mapa.has(h.tipoHabitacionId)) {
        mapa.set(h.tipoHabitacionId, { tipoHabitacionId: h.tipoHabitacionId, nombre: h.tipoNombre });
      }
    }
    return Array.from(mapa.values());
  }, [rack]);

  const obtenerHabitacionesDisponibles = (esWalkIn, entradaIso, salidaIso, tipoHabitacionId = null, indiceActual = -1, habitacionesActuales = []) => {
    const lista = rack?.habitaciones || [];
    const iniSel = entradaIso ? new Date(entradaIso) : null;
    const finSel = salidaIso ? new Date(salidaIso) : null;
    const validarCruceFechas = !esWalkIn && iniSel && finSel && !Number.isNaN(iniSel.getTime()) && !Number.isNaN(finSel.getTime()) && finSel > iniSel;

    const idsUsadosEnOtrasFilas = new Set(
      habitacionesActuales
        .filter((_, idx) => idx !== indiceActual)
        .map((h) => Number(h.habitacionId))
        .filter((id) => id > 0)
    );

    return lista.filter((h) => {
      if (h.estadoOperativo === 'BLOQUEADA') return false;
      if (esWalkIn && h.estadoOperativo !== 'DISPONIBLE') return false;
      if (idsUsadosEnOtrasFilas.has(h.habitacionId)) return false;
      if (tipoHabitacionId && Number(h.tipoHabitacionId) !== Number(tipoHabitacionId)) return false;

      if (validarCruceFechas) {
        const hayCruce = (rack?.asignaciones || []).some((a) => {
          if (a.habitacionId !== h.habitacionId) return false;
          if (!['PENDIENTE', 'CONFIRMADA', 'EN_CASA'].includes(a.estado)) return false;
          const aIni = new Date(a.fechaInicio);
          const aFin = new Date(a.fechaFin);
          return aIni < finSel && aFin > iniSel;
        });
        if (hayCruce) return false;
      }

      return true;
    });
  };

  const calcularPrecioItemPorFechas = (tipoHabitacionId, entradaIso, salidaIso) => {
    const tarifasTipo = tarifas.filter((t) => Number(t.tipoHabitacionId) === Number(tipoHabitacionId));
    return calcularDesgloseTarifas(entradaIso, salidaIso, tarifasTipo);
  };

  const sincronizarHabitaciones = (esWalkIn, entradaIso, salidaIso, listaActual) => {
    return listaActual.map((item, idx, arr) => {
      const habObj = rack?.habitaciones?.find((h) => h.habitacionId === Number(item.habitacionId));
      const tipoId = item.tipoHabitacionId || habObj?.tipoHabitacionId || '';
      const disp = obtenerHabitacionesDisponibles(esWalkIn, entradaIso, salidaIso, tipoId, idx, arr);
      const sigueLibre = disp.some((h) => h.habitacionId === Number(item.habitacionId));
      const nuevoHabId = sigueLibre ? item.habitacionId : (disp[0]?.habitacionId || '');

      if (!item.tarifaId) {
        const calc = calcularPrecioItemPorFechas(tipoId, entradaIso, salidaIso);
        return { ...item, habitacionId: nuevoHabId, precioPactado: calc.totalPrecio };
      }

      return { ...item, habitacionId: nuevoHabId };
    });
  };

  const abrirModalCrear = (esWalkIn = false, habitacionPrevia = null, fechaPrevia = null) => {
    const ahora = new Date();
    const hh = String(ahora.getHours()).padStart(2, '0');
    const mm = String(ahora.getMinutes()).padStart(2, '0');
    const ahoraLocal = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-${String(ahora.getDate()).padStart(2, '0')}T${hh}:${mm}`;

    const entrada = !esWalkIn && fechaPrevia && fechaPrevia !== fechaInputHoy(0)
      ? `${fechaPrevia}T${hh}:${mm}`
      : ahoraLocal;

    const salida = sumarHorasInputLocal(entrada, 24);
    const disponibles = obtenerHabitacionesDisponibles(esWalkIn, entrada, salida);
    const habDefault = habitacionPrevia
      ? (disponibles.find((h) => h.habitacionId === habitacionPrevia.habitacionId) || disponibles[0] || habitacionPrevia)
      : disponibles[0];

    const tipoDefaultId = habDefault?.tipoHabitacionId || tiposHabitacionDisponibles[0]?.tipoHabitacionId || '';
    const calc = calcularPrecioItemPorFechas(tipoDefaultId, entrada, salida);

    setModalNueva({
      esWalkIn,
      huespedTitularId: huespedes[0]?.huespedId || '',
      canal: 'DIRECTO',
      fechaEntradaProgramada: entrada,
      fechaSalidaProgramada: salida,
      esReservaGrupal: false,
      usarFolioMaestro: false,
      observaciones: '',
      habitaciones: tipoDefaultId
        ? [{
            tipoHabitacionId: tipoDefaultId,
            habitacionId: habDefault?.habitacionId || '',
            tarifaId: '',
            precioPactado: calc.totalPrecio,
            cantidadLlavesEntregadas: 1,
            placaVehiculo: '',
            vehiculoDetalle: '',
            espacioCochera: ''
          }]
        : []
    });
  };

  const abrirDetalle = async (reservaId, reiniciarCuenta = true) => {
    try {
      const det = await api.obtener(`/reservas/${reservaId}`);
      setDetalleReserva(det);
      if (reiniciarCuenta) {
        setCuentaModalId(null);
      }
      if (det?.estado === 'EN_CASA') {
        try {
          const exc = await api.obtener(`/reservas/${reservaId}/excedente?toleranciaMinutos=${toleranciaMinutos}`);
          setExcedenteReserva(exc);
        } catch {
          setExcedenteReserva(null);
        }
      } else {
        setExcedenteReserva(null);
      }
    } catch (err) {
      error(err.message);
    }
  };

  useEffect(() => {
    if (!detalleReserva || detalleReserva.estado !== 'EN_CASA') return;
    api.obtener(`/reservas/${detalleReserva.reservaId}/excedente?toleranciaMinutos=${toleranciaMinutos}`)
      .then((exc) => setExcedenteReserva(exc))
      .catch(() => {});
  }, [toleranciaMinutos]);

  const aplicarExcedente = async () => {
    if (!detalleReserva) return;
    setAplicandoExcedente(true);
    try {
      const res = await api.enviar(`/reservas/${detalleReserva.reservaId}/aplicar-excedente?toleranciaMinutos=${toleranciaMinutos}`, {});
      if (res.cargosAgregados > 0) {
        exito(`Tiempo extra cargado automáticamente: ${formatearMoneda(res.totalAplicado)}.`);
      } else {
        exito('No hay tiempo extra pendiente por cargar.');
      }
      setVersionCuenta((v) => v + 1);
      await abrirDetalle(detalleReserva.reservaId, false);
      cargarRack();
    } catch (err) {
      error(err.message);
    } finally {
      setAplicandoExcedente(false);
    }
  };

  const crearHuespedRapido = async (e) => {
    e.preventDefault();
    try {
      const creado = await api.enviar('/huespedes', nuevoHuesped);
      exito('Huésped creado y seleccionado.');
      setHuespedes((prev) => [creado, ...prev]);
      setModalNueva((prev) => ({ ...prev, huespedTitularId: creado.huespedId }));
      setModalNuevoHuesped(false);
      setNuevoHuesped({ tipoDocumento: 'DNI', numeroDocumento: '', nombres: '', apellidos: '', nacionalidad: '', telefono: '' });
    } catch (err) {
      error(err.message);
    }
  };

  const enviarReserva = async (e) => {
    e.preventDefault();
    if (!modalNueva.habitaciones.length || modalNueva.habitaciones.some((h) => !h.habitacionId)) {
      error('Seleccione un tipo y una habitación disponible para continuar.');
      return;
    }
    try {
      const cuerpo = {
        huespedTitularId: Number(modalNueva.huespedTitularId),
        canal: modalNueva.canal,
        fechaEntradaProgramada: modalNueva.fechaEntradaProgramada,
        fechaSalidaProgramada: modalNueva.fechaSalidaProgramada,
        esReservaGrupal: modalNueva.esReservaGrupal || modalNueva.habitaciones.length > 1,
        usarFolioMaestro: modalNueva.usarFolioMaestro,
        observaciones: modalNueva.observaciones,
        habitaciones: modalNueva.habitaciones.map((h) => ({
          habitacionId: Number(h.habitacionId),
          tarifaId: h.tarifaId ? Number(h.tarifaId) : null,
          precioPactado: Number(h.precioPactado),
          cantidadLlavesEntregadas: Number(h.cantidadLlavesEntregadas || 1),
          placaVehiculo: h.placaVehiculo || null,
          vehiculoDetalle: h.vehiculoDetalle || null,
          espacioCochera: h.espacioCochera || null
        }))
      };

      if (modalNueva.esWalkIn) {
        await api.enviar('/reservas/walk-in', cuerpo);
        exito('Ingreso directo registrado.');
      } else {
        await api.enviar('/reservas', cuerpo);
        exito('Reserva creada correctamente.');
      }

      setModalNueva(null);
      cargarRack();
    } catch (err) {
      error(err.message);
    }
  };

  const ejecutarCheckIn = async (usarFolioMaestro) => {
    try {
      await api.enviar(`/reservas/${detalleReserva.reservaId}/check-in`, {
        usarFolioMaestro,
        detalleHabitaciones: detalleReserva.habitaciones
          .filter((h) => h.estado === 'ACTIVA')
          .map((h) => ({
            reservaHabitacionId: h.reservaHabitacionId,
            cantidadLlavesEntregadas: h.cantidadLlavesEntregadas,
            placaVehiculo: h.placaVehiculo,
            vehiculoDetalle: h.vehiculoDetalle,
            espacioCochera: h.espacioCochera
          }))
      });
      exito('Ingreso registrado y cuenta abierta.');
      await abrirDetalle(detalleReserva.reservaId);
      cargarRack();
    } catch (err) {
      error(err.message);
    }
  };

  const abrirModalCheckOut = () => {
    setModalCheckOut({
      tipoObservacion: '',
      observacion: ''
    });
  };

  const ejecutarCheckOut = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    try {
      const obsTexto = (modalCheckOut?.observacion || '').trim();
      const cuerpo = obsTexto
        ? {
            tipoObservacion: modalCheckOut?.tipoObservacion || 'NEUTRAL',
            observacion: obsTexto
          }
        : {};
      await api.enviar(`/reservas/${detalleReserva.reservaId}/check-out?toleranciaMinutos=${toleranciaMinutos}`, cuerpo);
      exito(obsTexto ? 'Salida registrada y observación guardada en el perfil del huésped.' : 'Salida registrada. Habitación marcada como SUCIA.');
      setModalCheckOut(null);
      setVersionCuenta((v) => v + 1);
      await abrirDetalle(detalleReserva.reservaId, false);
      cargarRack();
    } catch (err) {
      error(err.message);
      setModalCheckOut(null);
      setVersionCuenta((v) => v + 1);
      await abrirDetalle(detalleReserva.reservaId, false);
      cargarRack();
    }
  };

  const cancelarONoShow = async (accion) => {
    try {
      await api.enviar(`/reservas/${detalleReserva.reservaId}/${accion}`, {});
      exito(`Reserva actualizada (${accion}).`);
      await abrirDetalle(detalleReserva.reservaId);
      cargarRack();
    } catch (err) {
      error(err.message);
    }
  };

  const confirmarRoomMove = async (e) => {
    e.preventDefault();
    try {
      await api.enviar(`/reservas/asignaciones/${modalRoomMove.reservaHabitacionId}/cambiar-habitacion`, {
        nuevaHabitacionId: Number(modalRoomMove.nuevaHabitacionId),
        nuevoPrecioPactado: Number(modalRoomMove.nuevoPrecioPactado),
        motivoCambio: modalRoomMove.motivoCambio
      });
      exito('Cambio de habitación realizado.');
      setModalRoomMove(null);
      await abrirDetalle(detalleReserva.reservaId);
      cargarRack();
    } catch (err) {
      error(err.message);
    }
  };

  const guardarLlavesCochera = async (e) => {
    e.preventDefault();
    try {
      await api.actualizar(`/reservas/asignaciones/${modalLlaves.reservaHabitacionId}/llaves-cochera`, {
        cantidadLlavesEntregadas: Number(modalLlaves.cantidadLlavesEntregadas),
        placaVehiculo: modalLlaves.placaVehiculo,
        vehiculoDetalle: modalLlaves.vehiculoDetalle,
        espacioCochera: modalLlaves.espacioCochera
      });
      exito('Llaves y cochera actualizadas.');
      setModalLlaves(null);
      await abrirDetalle(detalleReserva.reservaId);
    } catch (err) {
      error(err.message);
    }
  };

  const agregarAcompanante = async (e) => {
    e.preventDefault();
    try {
      const cuerpo = modalAcompanante.modo === 'existente'
        ? { huespedId: Number(modalAcompanante.huespedId) }
        : { nuevoHuesped: modalAcompanante.nuevo };
      await api.enviar(`/reservas/asignaciones/${modalAcompanante.reservaHabitacionId}/acompanantes`, cuerpo);
      exito('Acompañante registrado.');
      setModalAcompanante(null);
      await abrirDetalle(detalleReserva.reservaId);
    } catch (err) {
      error(err.message);
    }
  };

  const marcarSalidaAcompanante = async (acompananteId) => {
    try {
      await api.parcial(`/reservas/acompanantes/${acompananteId}/salida`, {});
      exito('Salida de acompañante registrada.');
      await abrirDetalle(detalleReserva.reservaId);
    } catch (err) {
      error(err.message);
    }
  };

  const desplazarFecha = (delta) => {
    const d = new Date(`${fechaInicio}T00:00:00`);
    d.setDate(d.getDate() + delta);
    setFechaInicio(d.toISOString().slice(0, 10));
  };

  const desplazarMes = (deltaMes) => {
    const [anio, mes] = mesSeleccionado.split('-').map(Number);
    const d = new Date(anio, mes - 1 + deltaMes, 1);
    setMesSeleccionado(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };

  const celdasMes = useMemo(() => {
    if (!resumenMensual) return [];
    const primerDia = new Date(resumenMensual.anio, resumenMensual.mes - 1, 1);
    const desplazamientoLunes = (primerDia.getDay() + 6) % 7;
    const celdas = [];
    for (let i = 0; i < desplazamientoLunes; i++) celdas.push(null);
    for (const d of resumenMensual.dias) celdas.push(d);
    return celdas;
  }, [resumenMensual]);

  const hoyIso = fechaInputHoy(0);

  const estadiaActivaPorHab = useMemo(() => {
    const mapa = new Map();
    const fuente = rack?.estadiasActivas || (rack?.asignaciones || []).filter((a) => a.estado === 'EN_CASA');
    for (const est of fuente) {
      if (!mapa.has(est.habitacionId)) {
        mapa.set(est.habitacionId, est);
      }
    }
    return mapa;
  }, [rack]);

  const celdaCronoPorClave = useMemo(() => {
    const mapa = new Map();
    if (!rack?.asignaciones?.length || listaDias.length === 0) return mapa;

    for (const a of rack.asignaciones) {
      if (a.estado !== 'EN_CASA') continue;
      const ini = new Date(a.fechaInicio);
      const fin = new Date(a.fechaFin);
      let isoHoyEnRango = null;
      let ultimoIso = null;

      for (const d of listaDias) {
        const iso = d.toISOString().slice(0, 10);
        const diaInicio = new Date(`${iso}T00:00:00`);
        const diaFin = new Date(`${iso}T23:59:59`);
        if (ini <= diaFin && fin > diaInicio) {
          ultimoIso = iso;
          if (iso === hoyIso) isoHoyEnRango = iso;
        }
      }

      const elegido = isoHoyEnRango || ultimoIso;
      if (elegido) {
        mapa.set(`${a.habitacionId}-${a.reservaId}`, elegido);
      }
    }
    return mapa;
  }, [rack, listaDias, hoyIso]);

  const cuentaDetalleModal = detalleReserva?.estado === 'EN_CASA'
    ? formatearCuentaRegresiva(detalleReserva.fechaSalidaProgramada, ahoraMs, toleranciaMinutos)
    : null;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
        <div className="barra-pestanas" style={{ marginBottom: 0 }}>
          <button type="button" className={`pestana ${pestana === 'rack' ? 'activa' : ''}`} onClick={() => setPestana('rack')}>
            Calendario de Habitaciones
          </button>
          <button type="button" className={`pestana ${pestana === 'mensual' ? 'activa' : ''}`} onClick={() => setPestana('mensual')}>
            Resumen Mensual
          </button>
          <button type="button" className={`pestana ${pestana === 'listado' ? 'activa' : ''}`} onClick={() => setPestana('listado')}>
            Listado de Reservas y Estadías
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="boton boton-acento" onClick={() => abrirModalCrear(true)}>
            <LogIn size={15} /> Ingreso Directo (sin reserva)
          </button>
          <button type="button" className="boton boton-primario" onClick={() => abrirModalCrear(false)}>
            <Plus size={15} /> Nueva Reserva
          </button>
        </div>
      </div>

      {pestana === 'rack' && rack && (
        <div>
          <div className="tarjeta" style={{ marginBottom: 14, padding: '12px 16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => desplazarFecha(-7)}>
                  <ChevronLeft size={15} /> 7d
                </button>
                <input type="date" className="campo-entrada" style={{ width: 150 }} value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} />
                <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => setFechaInicio(fechaInputHoy(-1))}>
                  Hoy
                </button>
                <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => desplazarFecha(7)}>
                  7d <ChevronRight size={15} />
                </button>
                <select className="campo-seleccion" style={{ width: 110 }} value={dias} onChange={(e) => setDias(Number(e.target.value))}>
                  <option value={7}>7 días</option>
                  <option value={14}>14 días</option>
                  <option value={21}>21 días</option>
                  <option value={30}>30 días</option>
                </select>
                <span
                  className="rack-tolerancia-control"
                  title="Configurado por el Administrador en Usuarios y Registro → Configuración"
                >
                  <Clock size={12} /> Tolerancia: <strong>{toleranciaMinutos} min</strong>
                </span>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 11.5 }}>
                <span className="insignia insignia-info">HOSPEDADO</span>
                <span className="insignia insignia-advertencia">CONFIRMADA</span>
                <span className="insignia insignia-neutro">PENDIENTE</span>                
              </div>
            </div>
          </div>

          <div className="rack-contenedor">
            <table className="rack-tabla">
              <thead>
                <tr>
                  <th className="rack-cabecera-hab">Habitación</th>
                  {listaDias.map((d) => {
                    const iso = d.toISOString().slice(0, 10);
                    return (
                      <th key={iso} className={`rack-cabecera-dia ${iso === hoyIso ? 'hoy' : ''}`}>
                        <div>{d.toLocaleDateString('es-PE', { weekday: 'short' })}</div>
                        <div>{d.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit' })}</div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {rack.habitaciones.map((hab) => {
                  const estadiaHab = estadiaActivaPorHab.get(hab.habitacionId);
                  const cuentaHab = estadiaHab ? formatearCuentaRegresiva(estadiaHab.fechaFin, ahoraMs, toleranciaMinutos) : null;
                  const finEstadiaHab = estadiaHab ? new Date(estadiaHab.fechaFin) : null;
                  const ahoraFecha = new Date(ahoraMs);
                  const finHoy = new Date(ahoraFecha.getFullYear(), ahoraFecha.getMonth(), ahoraFecha.getDate(), 23, 59, 59, 999);

                  let ultimoIsoExcedido = null;
                  if (estadiaHab && cuentaHab?.vencido && finEstadiaHab) {
                    for (const d of listaDias) {
                      const isoTmp = d.toISOString().slice(0, 10);
                      const dIni = new Date(`${isoTmp}T00:00:00`);
                      const dFin = new Date(`${isoTmp}T23:59:59`);
                      if (dFin > finEstadiaHab && dIni <= finHoy) {
                        ultimoIsoExcedido = isoTmp;
                      }
                    }
                  }

                  return (
                  <tr key={hab.habitacionId}>
                    <td className="rack-celda-hab">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <strong>Hab. {hab.numero}</strong>
                        <InsigniaEstado valor={hab.estadoLimpieza} />
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--texto-tenue)' }}>
                        {hab.tipoNombre} · Piso {hab.piso}
                      </div>
                      {estadiaHab && cuentaHab && (
                        <button
                          type="button"
                          className={`rack-hab-crono ${cuentaHab.vencido ? 'vencido' : cuentaHab.enTolerancia ? 'en-tolerancia' : cuentaHab.porVencer ? 'por-vencer' : ''}`}
                          onClick={() => abrirDetalle(estadiaHab.reservaId)}
                          title={`${estadiaHab.huesped} · Salida: ${formatearFechaHora(estadiaHab.fechaFin)}`}
                        >
                          <Clock size={10} />
                          <span className="rack-hab-crono-huesped">{estadiaHab.huesped.split(' ')[0]}</span>
                          <span className="numeros-tabulares">{cuentaHab.textoCorto}</span>
                        </button>
                      )}
                    </td>

                    {listaDias.map((d) => {
                      const iso = d.toISOString().slice(0, 10);
                      const diaInicio = new Date(`${iso}T00:00:00`);
                      const diaFin = new Date(`${iso}T23:59:59`);

                      const reservaEnCelda = rack.asignaciones.find((a) => {
                        if (a.habitacionId !== hab.habitacionId) return false;
                        const ini = new Date(a.fechaInicio);
                        const fin = new Date(a.fechaFin);
                        return ini <= diaFin && fin > diaInicio;
                      });

                      const esDiaExcedido = Boolean(
                        estadiaHab &&
                        cuentaHab?.vencido &&
                        finEstadiaHab &&
                        diaFin > finEstadiaHab &&
                        diaInicio <= finHoy
                      );
                      const esBloqueExcedidoSolo = esDiaExcedido && !reservaEnCelda;
                      const esConflictoConVencida = esDiaExcedido && reservaEnCelda && reservaEnCelda.reservaId !== estadiaHab.reservaId;
                      const esMismoBloqueVencido = esDiaExcedido && reservaEnCelda && reservaEnCelda.reservaId === estadiaHab.reservaId;

                      const mostrarCronoBloque = esBloqueExcedidoSolo || esMismoBloqueVencido
                        ? iso === ultimoIsoExcedido
                        : (reservaEnCelda?.estado === 'EN_CASA' &&
                          !cuentaHab?.vencido &&
                          celdaCronoPorClave.get(`${hab.habitacionId}-${reservaEnCelda.reservaId}`) === iso);

                      const cuentaBloque = mostrarCronoBloque
                        ? (esBloqueExcedidoSolo || esMismoBloqueVencido
                            ? cuentaHab
                            : formatearCuentaRegresiva(reservaEnCelda.fechaFin, ahoraMs, toleranciaMinutos))
                        : null;

                      return (
                        <td
                          key={iso}
                          className={`rack-celda-dia ${hab.estadoOperativo === 'BLOQUEADA' ? 'rack-celda-bloqueada' : ''} ${esConflictoConVencida ? 'rack-celda-conflicto-vencida' : ''}`}
                          onClick={() => {
                            if (reservaEnCelda) {
                              abrirDetalle(reservaEnCelda.reservaId);
                            } else if (esBloqueExcedidoSolo) {
                              abrirDetalle(estadiaHab.reservaId);
                            } else if (hab.estadoOperativo !== 'BLOQUEADA') {
                              abrirModalCrear(false, hab, iso);
                            }
                          }}
                          title={
                            reservaEnCelda
                              ? `${reservaEnCelda.codigoReserva} - ${reservaEnCelda.huesped}${esConflictoConVencida ? ` (Conflicto: ${estadiaHab.huesped} vencida)` : cuentaBloque ? ` (${cuentaBloque.textoLargo})` : ''}`
                              : esBloqueExcedidoSolo
                                ? `${estadiaHab.codigoReserva} - ${estadiaHab.huesped} (${cuentaHab.textoLargo})`
                                : `Reservar Hab. ${hab.numero} (${iso})`
                          }
                        >
                          {reservaEnCelda ? (
                            <div
                              className={`rack-bloque ${reservaEnCelda.estado} ${cuentaBloque ? 'con-crono' : ''} ${esMismoBloqueVencido || cuentaBloque?.vencido ? 'vencido' : cuentaBloque?.enTolerancia ? 'en-tolerancia' : cuentaBloque?.porVencer ? 'por-vencer' : ''}`}
                            >
                              <span className="rack-bloque-nombre">
                                {reservaEnCelda.huesped.split(' ')[0]}
                              </span>
                              {cuentaBloque && (
                                <span className="rack-bloque-crono numeros-tabulares">
                                  <Clock size={9} /> {cuentaBloque.textoCorto}
                                </span>
                              )}
                            </div>
                          ) : esBloqueExcedidoSolo ? (
                            <div className={`rack-bloque EN_CASA vencido ${cuentaBloque ? 'con-crono' : ''}`}>
                              <span className="rack-bloque-nombre">
                                {estadiaHab.huesped.split(' ')[0]}
                              </span>
                              {cuentaBloque && (
                                <span className="rack-bloque-crono numeros-tabulares">
                                  <Clock size={9} /> {cuentaBloque.textoCorto}
                                </span>
                              )}
                            </div>
                          ) : null}
                        </td>
                      );
                    })}
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {pestana === 'mensual' && resumenMensual && (
        <div>
          <div className="tarjeta" style={{ marginBottom: 14, padding: '12px 16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => desplazarMes(-1)}>
                  <ChevronLeft size={15} /> Mes Anterior
                </button>
                <input
                  type="month"
                  className="campo-entrada"
                  style={{ width: 170 }}
                  value={mesSeleccionado}
                  onChange={(e) => setMesSeleccionado(e.target.value)}
                />
                <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => setMesSeleccionado(hoyIso.slice(0, 7))}>
                  Mes Actual
                </button>
                <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => desplazarMes(1)}>
                  Mes Siguiente <ChevronRight size={15} />
                </button>
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--texto-tenue)' }}>
                Haz clic en cualquier día para ver el calendario detallado de esa fecha
              </div>
            </div>
          </div>

          <div className="tarjeta" style={{ marginBottom: 16 }}>
            <div className="tarjeta-encabezado">
              <h3 className="tarjeta-titulo">
                Ocupación Diaria del Mes ({new Date(resumenMensual.anio, resumenMensual.mes - 1, 1).toLocaleDateString('es-PE', { month: 'long', year: 'numeric' })})
              </h3>
            </div>
            <div className="mes-grilla">
              {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((nom) => (
                <div key={nom} className="mes-cabecera-dia">{nom}</div>
              ))}
              {celdasMes.map((celda, idx) => {
                if (!celda) {
                  return <div key={`vacio-${idx}`} className="mes-celda vacia" />;
                }
                const esHoy = celda.fecha === hoyIso;
                return (
                  <div
                    key={celda.fecha}
                    className={`mes-celda ${esHoy ? 'hoy' : ''}`}
                    onClick={() => {
                      setFechaInicio(celda.fecha);
                      setPestana('rack');
                    }}
                    title={`Ver detalle del ${celda.fecha}`}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: 14, color: 'var(--texto-principal)' }}>{celda.dia}</strong>
                      <span style={{ fontSize: 11, fontWeight: 700, color: celda.habitacionesOcupadas > 0 ? 'var(--info)' : 'var(--texto-tenue)' }}>
                        {celda.habitacionesOcupadas}/{celda.totalHabitaciones} hab.
                      </span>
                    </div>

                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
                      {celda.llegadas > 0 && (
                        <span className="insignia insignia-advertencia">+{celda.llegadas} ent.</span>
                      )}
                      {celda.salidas > 0 && (
                        <span className="insignia insignia-exito">-{celda.salidas} sal.</span>
                      )}
                    </div>

                    <div>
                      <div style={{ fontSize: 10.5, color: 'var(--texto-tenue)', textAlign: 'right' }}>
                        {celda.porcentajeOcupacion}%
                      </div>
                      <div className="mes-barra">
                        <div className="mes-barra-relleno" style={{ width: `${celda.porcentajeOcupacion}%` }} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="tarjeta">
            <div className="tarjeta-encabezado">
              <h3 className="tarjeta-titulo">Resumen por Habitación en el Mes</h3>
            </div>
            <div className="contenedor-tabla">
              <table className="tabla-datos">
                <thead>
                  <tr>
                    <th>Habitación</th>
                    <th>Tipo</th>
                    <th>Piso</th>
                    <th>Estadías</th>
                    <th>Días Ocupados</th>
                    <th>% Ocupación</th>
                    <th>Ingreso Estimado</th>
                  </tr>
                </thead>
                <tbody>
                  {resumenMensual.porHabitacion.map((h) => (
                    <tr key={h.habitacionId}>
                      <td><strong>Hab. {h.numero}</strong></td>
                      <td>{h.tipoNombre}</td>
                      <td>Piso {h.piso}</td>
                      <td>{h.cantidadEstadias}</td>
                      <td className="numeros-tabulares">{h.diasOcupados} / {resumenMensual.diasEnMes}</td>
                      <td className="numeros-tabulares"><strong>{h.porcentajeOcupacion}%</strong></td>
                      <td className="numeros-tabulares"><strong>{formatearMoneda(h.ingresoEstimado)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {pestana === 'listado' && (
        <div className="tarjeta">
          <form
            className="barra-filtros"
            onSubmit={(e) => {
              e.preventDefault();
              cargarRack();
            }}
          >
            <input
              className="campo-entrada"
              style={{ maxWidth: 280 }}
              placeholder="Buscar código, huésped o DNI..."
              value={buscarReserva}
              onChange={(e) => setBuscarReserva(e.target.value)}
            />
            <select className="campo-seleccion" style={{ width: 170 }} value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}>
              <option value="">Todos los estados</option>
              <option value="CONFIRMADA">CONFIRMADA</option>
              <option value="EN_CASA">HOSPEDADO</option>
              <option value="CHECK_OUT">SALIDA REGISTRADA</option>
              <option value="CANCELADA">CANCELADA</option>
              <option value="NO_SHOW">NO SE PRESENTÓ</option>
            </select>
            <button type="submit" className="boton boton-secundario">Filtrar</button>
          </form>

          <div className="contenedor-tabla">
            <table className="tabla-datos">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Huésped Titular</th>
                  <th>Habitaciones</th>
                  <th>Canal</th>
                  <th>Entrada</th>
                  <th>Salida</th>
                  <th>Estado</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {reservas.map((r) => {
                  const estadoR = r.Estado || r.estado;
                  const cuentaFila = estadoR === 'EN_CASA'
                    ? formatearCuentaRegresiva(r.fechaSalidaProgramada, ahoraMs, toleranciaMinutos)
                    : null;
                  return (
                  <tr key={r.reservaId}>
                    <td>
                      <strong>{r.codigoReserva}</strong>
                      {r.esReservaGrupal && <div style={{ fontSize: 10.5, color: 'var(--color-acento)', fontWeight: 700 }}>GRUPAL</div>}
                    </td>
                    <td>{r.huespedTitular?.nombreCompleto}</td>
                    <td>{r.habitaciones.filter((h) => h.estado !== 'CANCELADA').map((h) => h.numeroHabitacion).join(', ')}</td>
                    <td>{r.canal}</td>
                    <td>{formatearFechaHora(r.fechaEntradaProgramada)}</td>
                    <td>
                      <div>{formatearFechaHora(r.fechaSalidaProgramada)}</div>
                      {cuentaFila && (
                        <div className={`rack-crono-pill ${cuentaFila.vencido ? 'vencido' : cuentaFila.enTolerancia ? 'en-tolerancia' : cuentaFila.porVencer ? 'por-vencer' : ''}`}>
                          <Clock size={10} /> <span className="numeros-tabulares">{cuentaFila.textoLargo}</span>
                        </div>
                      )}
                    </td>
                    <td><InsigniaEstado valor={estadoR} /></td>
                    <td>
                      <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => abrirDetalle(r.reservaId)}>
                        Gestionar
                      </button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Crear Reserva o Walk-In */}
      <ModalBase
        abierto={!!modalNueva}
        titulo={modalNueva?.esWalkIn ? 'Ingreso Directo (sin reserva)' : 'Nueva Reserva'}
        alCerrar={() => setModalNueva(null)}
        grande
      >
        {modalNueva && (
          <form onSubmit={enviarReserva}>
            <div className="fila-formulario">
              <div className="campo-grupo">
                <label className="campo-etiqueta">Huésped Titular</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <select
                    className="campo-seleccion"
                    value={modalNueva.huespedTitularId}
                    onChange={(e) => setModalNueva({ ...modalNueva, huespedTitularId: e.target.value })}
                    required
                  >
                    <option value="">Seleccione huésped...</option>
                    {huespedes.map((h) => (
                      <option key={h.huespedId} value={h.huespedId}>
                        {h.tipoDocumento} {h.numeroDocumento} - {h.nombres} {h.apellidos}
                      </option>
                    ))}
                  </select>
                  <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => setModalNuevoHuesped(true)}>
                    <UserPlus size={14} />
                  </button>
                </div>
                {(() => {
                  const sel = huespedes.find((h) => String(h.huespedId) === String(modalNueva.huespedTitularId));
                  if (!sel?.observacion) return null;
                  const tipo = sel.tipoObservacion === 'MALA' ? 'mala' : sel.tipoObservacion === 'BUENA' ? 'buena' : 'neutral';
                  const titulo = tipo === 'mala' ? 'Advertencia sobre este huésped' : tipo === 'buena' ? 'Buena referencia del huésped' : 'Nota del huésped';
                  return (
                    <div className={`huesped-obs-alerta ${tipo}`}>
                      <strong>{titulo}:</strong> {sel.observacion}
                    </div>
                  );
                })()}
              </div>

              <div className="campo-grupo">
                <label className="campo-etiqueta">Canal de Origen</label>
                <select className="campo-seleccion" value={modalNueva.canal} onChange={(e) => setModalNueva({ ...modalNueva, canal: e.target.value })}>
                  <option value="DIRECTO">DIRECTO</option>
                  <option value="WHATSAPP">WHATSAPP</option>
                  <option value="BOOKING">BOOKING</option>
                  <option value="AIRBNB">AIRBNB</option>
                </select>
              </div>
            </div>

            <div className="fila-formulario">
              {!modalNueva.esWalkIn && (
                <div className="campo-grupo">
                  <label className="campo-etiqueta">Entrada Programada</label>
                  <input
                    type="datetime-local"
                    className="campo-entrada"
                    value={modalNueva.fechaEntradaProgramada}
                    onChange={(e) => {
                      const nuevaEntrada = e.target.value;
                      const primeraTarifa = tarifas.find((t) => t.tarifaId === Number(modalNueva.habitaciones[0]?.tarifaId));
                      const nuevaSalida = primeraTarifa?.modalidad === 'HORAS' && primeraTarifa.cantidadHoras
                        ? sumarHorasInputLocal(nuevaEntrada, primeraTarifa.cantidadHoras)
                        : modalNueva.fechaSalidaProgramada;
                      const habsActualizadas = sincronizarHabitaciones(modalNueva.esWalkIn, nuevaEntrada, nuevaSalida, modalNueva.habitaciones);
                      setModalNueva({ ...modalNueva, fechaEntradaProgramada: nuevaEntrada, fechaSalidaProgramada: nuevaSalida, habitaciones: habsActualizadas });
                    }}
                    required
                  />
                </div>
              )}
              <div className="campo-grupo">
                <label className="campo-etiqueta">Salida Programada</label>
                <input
                  type="datetime-local"
                  className="campo-entrada"
                  value={modalNueva.fechaSalidaProgramada}
                  onChange={(e) => {
                    const nuevaSalida = e.target.value;
                    const habsActualizadas = sincronizarHabitaciones(modalNueva.esWalkIn, modalNueva.fechaEntradaProgramada, nuevaSalida, modalNueva.habitaciones);
                    setModalNueva({ ...modalNueva, fechaSalidaProgramada: nuevaSalida, habitaciones: habsActualizadas });
                  }}
                  required
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: 18, marginBottom: 12, flexWrap: 'wrap' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={modalNueva.esReservaGrupal}
                  onChange={(e) => setModalNueva({ ...modalNueva, esReservaGrupal: e.target.checked })}
                />
                Reserva Grupal
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={modalNueva.usarFolioMaestro}
                  onChange={(e) => setModalNueva({ ...modalNueva, usarFolioMaestro: e.target.checked })}
                />
                Unificar todas las habitaciones en una sola cuenta
              </label>
            </div>

            <div style={{ marginBottom: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <strong>Habitaciones Asignadas</strong>
                <button
                  type="button"
                  className="boton boton-secundario boton-pequeno"
                  onClick={() => {
                    const disponibles = obtenerHabitacionesDisponibles(
                      modalNueva.esWalkIn,
                      modalNueva.fechaEntradaProgramada,
                      modalNueva.fechaSalidaProgramada,
                      null,
                      modalNueva.habitaciones.length,
                      modalNueva.habitaciones
                    );
                    const hab = disponibles[0];
                    const tipoId = hab?.tipoHabitacionId || tiposHabitacionDisponibles[0]?.tipoHabitacionId || '';
                    const calc = calcularPrecioItemPorFechas(tipoId, modalNueva.fechaEntradaProgramada, modalNueva.fechaSalidaProgramada);
                    setModalNueva({
                      ...modalNueva,
                      esReservaGrupal: true,
                      habitaciones: [
                        ...modalNueva.habitaciones,
                        {
                          tipoHabitacionId: tipoId,
                          habitacionId: hab?.habitacionId || '',
                          tarifaId: '',
                          precioPactado: calc.totalPrecio,
                          cantidadLlavesEntregadas: 1,
                          placaVehiculo: '',
                          vehiculoDetalle: '',
                          espacioCochera: ''
                        }
                      ]
                    });
                  }}
                >
                  <Plus size={13} /> Agregar Habitación (Grupal)
                </button>
              </div>

              {modalNueva.habitaciones.map((item, idx) => {
                const habObj = rack?.habitaciones?.find((h) => h.habitacionId === Number(item.habitacionId));
                const tipoActualId = item.tipoHabitacionId || habObj?.tipoHabitacionId || '';
                const habitacionesDelTipo = obtenerHabitacionesDisponibles(
                  modalNueva.esWalkIn,
                  modalNueva.fechaEntradaProgramada,
                  modalNueva.fechaSalidaProgramada,
                  tipoActualId,
                  idx,
                  modalNueva.habitaciones
                );
                const tarifasHab = tarifas.filter((t) => !tipoActualId || Number(t.tipoHabitacionId) === Number(tipoActualId));
                const desgloseAuto = !item.tarifaId
                  ? calcularPrecioItemPorFechas(tipoActualId, modalNueva.fechaEntradaProgramada, modalNueva.fechaSalidaProgramada)
                  : null;

                return (
                  <div key={idx} style={{ padding: 10, border: '1px solid var(--borde-suave)', borderRadius: 8, marginBottom: 8, background: 'var(--fondo-sutil)' }}>
                    {modalNueva.habitaciones.length > 1 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <strong style={{ fontSize: 12, color: 'var(--texto-secundario)' }}>Habitación #{idx + 1}</strong>
                        <button
                          type="button"
                          className="boton boton-secundario boton-pequeno"
                          onClick={() => {
                            const restantes = modalNueva.habitaciones.filter((_, i) => i !== idx);
                            setModalNueva({ ...modalNueva, habitaciones: restantes, esReservaGrupal: restantes.length > 1 });
                          }}
                        >
                          <XCircle size={13} /> Quitar
                        </button>
                      </div>
                    )}

                    <div className="fila-formulario">
                      <div className="campo-grupo" style={{ marginBottom: 8 }}>
                        <label className="campo-etiqueta">Tipo de Habitación</label>
                        <select
                          className="campo-seleccion"
                          value={tipoActualId}
                          onChange={(e) => {
                            const nuevoTipoId = Number(e.target.value);
                            const dispTipo = obtenerHabitacionesDisponibles(
                              modalNueva.esWalkIn,
                              modalNueva.fechaEntradaProgramada,
                              modalNueva.fechaSalidaProgramada,
                              nuevoTipoId,
                              idx,
                              modalNueva.habitaciones
                            );
                            const primeraHab = dispTipo[0];
                            const calc = calcularPrecioItemPorFechas(nuevoTipoId, modalNueva.fechaEntradaProgramada, modalNueva.fechaSalidaProgramada);
                            const copia = [...modalNueva.habitaciones];
                            copia[idx] = {
                              ...copia[idx],
                              tipoHabitacionId: nuevoTipoId,
                              habitacionId: primeraHab?.habitacionId || '',
                              tarifaId: '',
                              precioPactado: calc.totalPrecio
                            };
                            setModalNueva({ ...modalNueva, habitaciones: copia });
                          }}
                          required
                        >
                          <option value="">Seleccione un tipo...</option>
                          {tiposHabitacionDisponibles.map((tp) => {
                            const cantDisp = obtenerHabitacionesDisponibles(
                              modalNueva.esWalkIn,
                              modalNueva.fechaEntradaProgramada,
                              modalNueva.fechaSalidaProgramada,
                              tp.tipoHabitacionId,
                              idx,
                              modalNueva.habitaciones
                            ).length;
                            return (
                              <option key={tp.tipoHabitacionId} value={tp.tipoHabitacionId}>
                                {tp.nombre} ({cantDisp} disp.)
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      <div className="campo-grupo" style={{ marginBottom: 8 }}>
                        <label className="campo-etiqueta">Habitación Disponible</label>
                        <select
                          className="campo-seleccion"
                          value={item.habitacionId}
                          onChange={(e) => {
                            const idHab = Number(e.target.value);
                            const copia = [...modalNueva.habitaciones];
                            copia[idx] = { ...copia[idx], habitacionId: idHab };
                            setModalNueva({ ...modalNueva, habitaciones: copia });
                          }}
                          required
                        >
                          {habitacionesDelTipo.length === 0 ? (
                            <option value="">Sin habitaciones disponibles de este tipo</option>
                          ) : (
                            habitacionesDelTipo.map((h) => (
                              <option key={h.habitacionId} value={h.habitacionId}>
                                Hab. {h.numero} · Piso {h.piso} ({h.estadoLimpieza})
                              </option>
                            ))
                          )}
                        </select>
                      </div>
                    </div>

                    <div className="fila-formulario">
                      <div className="campo-grupo" style={{ marginBottom: 8 }}>
                        <label className="campo-etiqueta">Tarifa</label>
                        <select
                          className="campo-seleccion"
                          value={item.tarifaId}
                          onChange={(e) => {
                            const tId = e.target.value;
                            const copia = [...modalNueva.habitaciones];
                            if (!tId) {
                              const calc = calcularPrecioItemPorFechas(tipoActualId, modalNueva.fechaEntradaProgramada, modalNueva.fechaSalidaProgramada);
                              copia[idx] = { ...copia[idx], tarifaId: '', precioPactado: calc.totalPrecio };
                              setModalNueva({ ...modalNueva, habitaciones: copia });
                              return;
                            }
                            const tSel = tarifas.find((t) => t.tarifaId === Number(tId));
                            const horasTarifa = tSel?.modalidad === 'HORAS' && tSel.cantidadHoras ? tSel.cantidadHoras : 24;
                            const nuevaSalida = sumarHorasInputLocal(modalNueva.fechaEntradaProgramada, horasTarifa);
                            copia[idx] = {
                              ...copia[idx],
                              tarifaId: tId,
                              precioPactado: tSel ? tSel.precio : copia[idx].precioPactado
                            };
                            setModalNueva({ ...modalNueva, habitaciones: copia, fechaSalidaProgramada: nuevaSalida });
                          }}
                        >
                          <option value="">Automático según fechas</option>
                          {tarifasHab.map((t) => (
                            <option key={t.tarifaId} value={t.tarifaId}>
                              Solo {t.modalidad === 'HORAS' ? `${t.cantidadHoras} horas` : 'Por Noche'} — {formatearMoneda(t.precio)}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="campo-grupo" style={{ marginBottom: 8 }}>
                        <label className="campo-etiqueta">Precio Pactado</label>
                        <input
                          type="number"
                          step="0.01"
                          className="campo-entrada"
                          value={item.precioPactado}
                          onChange={(e) => {
                            const copia = [...modalNueva.habitaciones];
                            copia[idx] = { ...copia[idx], precioPactado: e.target.value };
                            setModalNueva({ ...modalNueva, habitaciones: copia });
                          }}
                          required
                        />
                      </div>
                    </div>

                    {desgloseAuto && desgloseAuto.totalHoras > 0 && (
                      <div className="reserva-desglose-tarifa">
                        {desgloseAuto.desglose.length > 0 ? (
                          <span>
                            <strong>Cálculo ({desgloseAuto.totalHoras}h):</strong>{' '}
                            {desgloseAuto.desglose
                              .map((d) => `${d.etiqueta} × ${d.cantidad} (${formatearMoneda(d.subtotal)})`)
                              .join(' + ')}{' '}
                            = <strong>{formatearMoneda(desgloseAuto.totalPrecio)}</strong>
                          </span>
                        ) : (
                          <span>Sin tarifas configuradas para este tipo ({desgloseAuto.totalHoras}h). Ingrese precio manual.</span>
                        )}
                      </div>
                    )}

                    <div className="fila-formulario">
                      <div className="campo-grupo" style={{ marginBottom: 0 }}>
                        <label className="campo-etiqueta">Llaves</label>
                        <input
                          type="number"
                          min="1"
                          className="campo-entrada"
                          value={item.cantidadLlavesEntregadas}
                          onChange={(e) => {
                            const copia = [...modalNueva.habitaciones];
                            copia[idx] = { ...copia[idx], cantidadLlavesEntregadas: e.target.value };
                            setModalNueva({ ...modalNueva, habitaciones: copia });
                          }}
                        />
                      </div>
                      <div className="campo-grupo" style={{ marginBottom: 0 }}>
                        <label className="campo-etiqueta">Placa Vehículo</label>
                        <input
                          className="campo-entrada"
                          placeholder="Ej. ABC-123"
                          value={item.placaVehiculo}
                          onChange={(e) => {
                            const copia = [...modalNueva.habitaciones];
                            copia[idx] = { ...copia[idx], placaVehiculo: e.target.value };
                            setModalNueva({ ...modalNueva, habitaciones: copia });
                          }}
                        />
                      </div>
                      <div className="campo-grupo" style={{ marginBottom: 0 }}>
                        <label className="campo-etiqueta">Espacio Cochera</label>
                        <input
                          className="campo-entrada"
                          placeholder="Ej. C-02"
                          value={item.espacioCochera}
                          onChange={(e) => {
                            const copia = [...modalNueva.habitaciones];
                            copia[idx] = { ...copia[idx], espacioCochera: e.target.value };
                            setModalNueva({ ...modalNueva, habitaciones: copia });
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="campo-grupo">
              <label className="campo-etiqueta">Observaciones</label>
              <input className="campo-entrada" value={modalNueva.observaciones} onChange={(e) => setModalNueva({ ...modalNueva, observaciones: e.target.value })} />
            </div>

            <button type="submit" className="boton boton-primario">
              {modalNueva.esWalkIn ? 'Registrar Ingreso' : 'Confirmar Reserva'}
            </button>
          </form>
        )}
      </ModalBase>

      {/* Modal Rápido Nuevo Huésped */}
      <ModalBase abierto={modalNuevoHuesped} titulo="Registro Rápido de Huésped" alCerrar={() => setModalNuevoHuesped(false)}>
        <form onSubmit={crearHuespedRapido}>
          <div className="fila-formulario">
            <div className="campo-grupo">
              <label className="campo-etiqueta">Tipo Doc.</label>
              <select className="campo-seleccion" value={nuevoHuesped.tipoDocumento} onChange={(e) => setNuevoHuesped({ ...nuevoHuesped, tipoDocumento: e.target.value })}>
                <option value="DNI">DNI</option>
                <option value="PASAPORTE">PASAPORTE</option>
                <option value="CE">CE</option>
              </select>
            </div>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Número</label>
              <input className="campo-entrada" value={nuevoHuesped.numeroDocumento} onChange={(e) => setNuevoHuesped({ ...nuevoHuesped, numeroDocumento: e.target.value })} required />
            </div>
          </div>
          <div className="fila-formulario">
            <div className="campo-grupo">
              <label className="campo-etiqueta">Nombres</label>
              <input className="campo-entrada" value={nuevoHuesped.nombres} onChange={(e) => setNuevoHuesped({ ...nuevoHuesped, nombres: e.target.value })} required />
            </div>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Apellidos</label>
              <input className="campo-entrada" value={nuevoHuesped.apellidos} onChange={(e) => setNuevoHuesped({ ...nuevoHuesped, apellidos: e.target.value })} required />
            </div>
          </div>
          <div className="fila-formulario">
            <div className="campo-grupo">
              <label className="campo-etiqueta">Nacionalidad</label>
              <SelectorNacionalidad
                valor={nuevoHuesped.nacionalidad}
                alCambiar={(nacionalidad) => setNuevoHuesped({ ...nuevoHuesped, nacionalidad })}
              />
            </div>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Teléfono</label>
              <input className="campo-entrada" value={nuevoHuesped.telefono} onChange={(e) => setNuevoHuesped({ ...nuevoHuesped, telefono: e.target.value })} />
            </div>
          </div>
          <button type="submit" className="boton boton-primario">Guardar y Seleccionar</button>
        </form>
      </ModalBase>

      {/* Modal Detalle de Reserva / Estadía */}
      <ModalBase
        abierto={!!detalleReserva}
        titulo={`Reserva ${detalleReserva?.codigoReserva || ''}`}
        alCerrar={() => {
          setDetalleReserva(null);
          setCuentaModalId(null);
        }}
        grande
        claseVentana={cuentaModalId ? 'con-cuenta' : ''}
      >
        {detalleReserva && (
          <div className={`reserva-modal-disposicion ${cuentaModalId ? 'con-cuenta' : ''}`}>
            <div className="reserva-modal-izquierda">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--texto-principal)' }}>
                  {detalleReserva.huespedTitular?.nombres} {detalleReserva.huespedTitular?.apellidos}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--texto-tenue)', marginTop: 2 }}>
                  {detalleReserva.huespedTitular?.tipoDocumento} {detalleReserva.huespedTitular?.numeroDocumento} · Canal: {detalleReserva.canal}
                </div>
                {detalleReserva.huespedTitular?.observacion && (() => {
                  const tipo = detalleReserva.huespedTitular.tipoObservacion === 'MALA'
                    ? 'mala'
                    : detalleReserva.huespedTitular.tipoObservacion === 'BUENA'
                      ? 'buena'
                      : 'neutral';
                  const titulo = tipo === 'mala' ? 'Advertencia del huésped' : tipo === 'buena' ? 'Buena referencia' : 'Observación';
                  return (
                    <div className={`huesped-obs-alerta ${tipo}`} style={{ marginTop: 8 }}>
                      <strong>{titulo}:</strong> {detalleReserva.huespedTitular.observacion}
                    </div>
                  );
                })()}
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                {cuentaDetalleModal && (
                  <span className={`rack-crono-pill grande ${cuentaDetalleModal.vencido ? 'vencido' : cuentaDetalleModal.enTolerancia ? 'en-tolerancia' : cuentaDetalleModal.porVencer ? 'por-vencer' : ''}`}>
                    <Clock size={12} /> <span className="numeros-tabulares">{cuentaDetalleModal.textoLargo}</span>
                  </span>
                )}
                <InsigniaEstado valor={detalleReserva.estado} />
                {(detalleReserva.estado === 'CONFIRMADA' || detalleReserva.estado === 'PENDIENTE') && (
                  <>
                    <button type="button" className="boton boton-exito boton-pequeno" onClick={() => ejecutarCheckIn(detalleReserva.esReservaGrupal)}>
                      <LogIn size={14} /> Registrar Ingreso
                    </button>
                    <button type="button" className="boton boton-peligro boton-pequeno" onClick={() => cancelarONoShow('cancelar')}>
                      <XCircle size={14} /> Cancelar
                    </button>
                    <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => cancelarONoShow('no-show')}>
                      No se presentó
                    </button>
                  </>
                )}
                {detalleReserva.estado === 'EN_CASA' && (
                  <button type="button" className="boton boton-primario boton-pequeno" onClick={abrirModalCheckOut}>
                    <LogOut size={14} /> Registrar Salida
                  </button>
                )}
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                gap: 12,
                background: 'var(--fondo-sutil)',
                padding: '12px 14px',
                borderRadius: 8,
                border: '1px solid var(--borde-suave)'
              }}
            >
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--texto-tenue)', marginBottom: 2 }}>Entrada Programada</div>
                <div style={{ fontSize: 13, fontWeight: 700 }} className="numeros-tabulares">{formatearFechaHora(detalleReserva.fechaEntradaProgramada)}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--texto-tenue)', marginBottom: 2 }}>Salida Programada</div>
                <div style={{ fontSize: 13, fontWeight: 700 }} className="numeros-tabulares">{formatearFechaHora(detalleReserva.fechaSalidaProgramada)}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--texto-tenue)', marginBottom: 2 }}>Ingreso Real</div>
                <div style={{ fontSize: 13, fontWeight: 700 }} className="numeros-tabulares">{formatearFechaHora(detalleReserva.fechaCheckInReal)}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--texto-tenue)', marginBottom: 2 }}>Salida Real</div>
                <div style={{ fontSize: 13, fontWeight: 700 }} className="numeros-tabulares">{formatearFechaHora(detalleReserva.fechaCheckOutReal)}</div>
              </div>
            </div>

            {detalleReserva.estado === 'EN_CASA' && excedenteReserva?.tieneExcedente && (
              <div className="reserva-excedente-alerta">
                <div className="reserva-excedente-info">
                  <div className="reserva-excedente-titulo">
                    <Clock size={14} />
                    <span>Tiempo extra calculado automáticamente</span>
                  </div>
                  <div className="reserva-excedente-detalle">
                    {excedenteReserva.items.map((item) => (
                      <div key={item.reservaHabitacionId}>
                        <strong>Hab. {item.habitacionNumero}</strong> ({item.horasExcedidas}h extra):{' '}
                        {item.desglose.map((b) => `${b.cantidad}×${b.etiqueta}`).join(' + ')}{' '}
                        = <strong className="numeros-tabulares">{formatearMoneda(item.subtotal)}</strong>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="reserva-excedente-accion">
                  <div className="reserva-excedente-total numeros-tabulares">
                    {formatearMoneda(excedenteReserva.totalExcedente)}
                  </div>
                  <button
                    type="button"
                    className="boton boton-peligro boton-pequeno"
                    disabled={aplicandoExcedente}
                    onClick={aplicarExcedente}
                  >
                    {aplicandoExcedente ? 'Cargando...' : 'Cargar a cuenta'}
                  </button>
                </div>
              </div>
            )}

            {detalleReserva.folios.length > 0 && (
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>Cuentas Asociadas</div>
                <div style={{ display: 'grid', gap: 8 }}>
                  {detalleReserva.folios.map((f) => {
                    const estaAbierta = cuentaModalId === f.folioId;
                    return (
                      <button
                        key={f.folioId}
                        type="button"
                        className={`reserva-cuenta-fila ${estaAbierta ? 'activa' : ''}`}
                        onClick={() => setCuentaModalId((prev) => (prev === f.folioId ? null : f.folioId))}
                      >
                        <div style={{ fontSize: 13 }}>
                          <strong>Cuenta #{f.folioId}</strong>{' '}
                          <span style={{ color: 'var(--texto-tenue)' }}>· {etiquetaTipoCuenta(f.tipoFolio)}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <span
                            className="numeros-tabulares"
                            style={{
                              fontSize: 13,
                              fontWeight: 700,
                              color: f.saldoPendiente > 0 ? 'var(--peligro)' : 'var(--exito)'
                            }}
                          >
                            Saldo: {formatearMoneda(f.saldoPendiente)}
                          </span>
                          <span className={`boton boton-pequeno ${estaAbierta ? 'boton-primario' : 'boton-secundario'}`}>
                            {estaAbierta ? 'Ocultar cuenta' : 'Ver cuenta'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>
                Habitaciones, Llaves, Cochera y Acompañantes
              </div>
              <div style={{ display: 'grid', gap: 10 }}>
                {detalleReserva.habitaciones.map((rh) => (
                  <div
                    key={rh.reservaHabitacionId}
                    style={{
                      padding: 14,
                      border: '1px solid var(--borde-suave)',
                      borderRadius: 10,
                      display: 'grid',
                      gap: 10
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: 15 }}>Hab. {rh.numeroHabitacion}</strong>
                        <span className="numeros-tabulares" style={{ fontWeight: 600, color: 'var(--texto-secundario)' }}>
                          {formatearMoneda(rh.precioPactado)}
                        </span>
                        <InsigniaEstado valor={rh.estado} />
                        {rh.motivoCambio && (
                          <span style={{ fontSize: 12, color: 'var(--peligro)' }}>Motivo cambio: {rh.motivoCambio}</span>
                        )}
                      </div>

                      {rh.estado === 'ACTIVA' && detalleReserva.estado === 'EN_CASA' && (
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="boton boton-secundario boton-pequeno"
                            onClick={() => setModalLlaves({ ...rh })}
                          >
                            <KeyRound size={13} /> Llaves/Cochera
                          </button>
                          <button
                            type="button"
                            className="boton boton-secundario boton-pequeno"
                            onClick={() => setModalAcompanante({
                              reservaHabitacionId: rh.reservaHabitacionId,
                              modo: 'existente',
                              huespedId: huespedes[0]?.huespedId || '',
                              nuevo: { tipoDocumento: 'DNI', numeroDocumento: '', nombres: '', apellidos: '', nacionalidad: '' }
                            })}
                          >
                            <UserPlus size={13} /> Acompañante
                          </button>
                          <button
                            type="button"
                            className="boton boton-acento boton-pequeno"
                            onClick={() => {
                              const disp = rack?.habitaciones?.find((h) => h.estadoOperativo === 'DISPONIBLE');
                              const tDisp = tarifas.find((t) => t.tipoHabitacionId === disp?.tipoHabitacionId);
                              setModalRoomMove({
                                reservaHabitacionId: rh.reservaHabitacionId,
                                nuevaHabitacionId: disp?.habitacionId || '',
                                nuevoPrecioPactado: tDisp?.precio || rh.precioPactado,
                                motivoCambio: ''
                              });
                            }}
                          >
                            <ArrowRightLeft size={13} /> Cambiar Habitación
                          </button>
                        </div>
                      )}
                    </div>

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                        gap: 10,
                        background: 'var(--fondo-sutil)',
                        padding: '8px 12px',
                        borderRadius: 6,
                        fontSize: 12
                      }}
                    >
                      <div>
                        <span style={{ color: 'var(--texto-tenue)' }}>Llaves entregadas: </span>
                        <strong>{rh.cantidadLlavesEntregadas}</strong>
                      </div>
                      <div>
                        <span style={{ color: 'var(--texto-tenue)' }}>Vehículo: </span>
                        <strong>{rh.placaVehiculo || 'Sin vehículo'}</strong>
                        {rh.vehiculoDetalle ? ` (${rh.vehiculoDetalle})` : ''}
                      </div>
                      <div>
                        <span style={{ color: 'var(--texto-tenue)' }}>Cochera: </span>
                        <strong>{rh.espacioCochera || '-'}</strong>
                      </div>
                    </div>

                    {rh.acompanantes.length > 0 && (
                      <div style={{ paddingTop: 10, borderTop: '1px dashed var(--borde-suave)' }}>
                        <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, color: 'var(--texto-secundario)' }}>
                          Acompañantes ({rh.acompanantes.length})
                        </div>
                        <div style={{ display: 'grid', gap: 6 }}>
                          {rh.acompanantes.map((ac) => (
                            <div
                              key={ac.acompananteId}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 10,
                                fontSize: 12.5,
                                padding: '6px 10px',
                                background: 'var(--fondo-sutil)',
                                borderRadius: 6
                              }}
                            >
                              <div>
                                <strong>{ac.nombreCompleto}</strong>{' '}
                                <span style={{ color: 'var(--texto-tenue)' }}>({ac.documento}) · Ingreso: {formatearFechaHora(ac.fechaIngreso)}</span>
                              </div>
                              {ac.fechaSalida ? (
                                <span style={{ color: 'var(--texto-tenue)', fontSize: 12 }}>Salió: {formatearFechaHora(ac.fechaSalida)}</span>
                              ) : (
                                <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => marcarSalidaAcompanante(ac.acompananteId)}>
                                  Registrar Salida
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
            </div>

            {cuentaModalId && (
              <div className="reserva-modal-cuenta-derecha">
                <DetalleCuentaPanel
                  key={`${cuentaModalId}-${versionCuenta}`}
                  folioId={cuentaModalId}
                  enModal
                  permitirCerrar={detalleReserva.estado !== 'EN_CASA'}
                  alCerrarPanel={() => setCuentaModalId(null)}
                  alActualizar={async () => {
                    await abrirDetalle(detalleReserva.reservaId, false);
                    cargarRack();
                  }}
                />
              </div>
            )}
          </div>
        )}
      </ModalBase>

      {/* Modal Cambiar de Habitación */}
      <ModalBase abierto={!!modalRoomMove} titulo="Cambiar de Habitación" alCerrar={() => setModalRoomMove(null)}>
        {modalRoomMove && (
          <form onSubmit={confirmarRoomMove}>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Nueva Habitación Disponible</label>
              <select
                className="campo-seleccion"
                value={modalRoomMove.nuevaHabitacionId}
                onChange={(e) => {
                  const hab = rack?.habitaciones?.find((h) => h.habitacionId === Number(e.target.value));
                  const tHab = tarifas.find((t) => t.tipoHabitacionId === hab?.tipoHabitacionId);
                  setModalRoomMove({ ...modalRoomMove, nuevaHabitacionId: e.target.value, nuevoPrecioPactado: tHab?.precio || modalRoomMove.nuevoPrecioPactado });
                }}
                required
              >
                {rack?.habitaciones?.filter((h) => h.estadoOperativo === 'DISPONIBLE').map((h) => (
                  <option key={h.habitacionId} value={h.habitacionId}>
                    Hab. {h.numero} ({h.tipoNombre} - {h.estadoLimpieza})
                  </option>
                ))}
              </select>
            </div>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Nuevo Precio Pactado</label>
              <input
                type="number"
                step="0.01"
                className="campo-entrada"
                value={modalRoomMove.nuevoPrecioPactado}
                onChange={(e) => setModalRoomMove({ ...modalRoomMove, nuevoPrecioPactado: e.target.value })}
                required
              />
            </div>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Motivo del Cambio</label>
              <input
                className="campo-entrada"
                placeholder="Ej. Aire acondicionado con ruido / Upgrade solicitado"
                value={modalRoomMove.motivoCambio}
                onChange={(e) => setModalRoomMove({ ...modalRoomMove, motivoCambio: e.target.value })}
                required
              />
            </div>
            <button type="submit" className="boton boton-primario">Confirmar Traslado</button>
          </form>
        )}
      </ModalBase>

      {/* Modal Llaves y Cochera */}
      <ModalBase abierto={!!modalLlaves} titulo="Control de Llaves y Cochera" alCerrar={() => setModalLlaves(null)}>
        {modalLlaves && (
          <form onSubmit={guardarLlavesCochera}>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Cantidad de Llaves Entregadas</label>
              <input type="number" min="1" className="campo-entrada" value={modalLlaves.cantidadLlavesEntregadas} onChange={(e) => setModalLlaves({ ...modalLlaves, cantidadLlavesEntregadas: e.target.value })} required />
            </div>
            <div className="fila-formulario">
              <div className="campo-grupo">
                <label className="campo-etiqueta">Placa Vehículo</label>
                <input className="campo-entrada" value={modalLlaves.placaVehiculo || ''} onChange={(e) => setModalLlaves({ ...modalLlaves, placaVehiculo: e.target.value })} />
              </div>
              <div className="campo-grupo">
                <label className="campo-etiqueta">Espacio Cochera</label>
                <input className="campo-entrada" value={modalLlaves.espacioCochera || ''} onChange={(e) => setModalLlaves({ ...modalLlaves, espacioCochera: e.target.value })} />
              </div>
            </div>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Detalle del Vehículo</label>
              <input className="campo-entrada" placeholder="Ej. SUV Negra" value={modalLlaves.vehiculoDetalle || ''} onChange={(e) => setModalLlaves({ ...modalLlaves, vehiculoDetalle: e.target.value })} />
            </div>
            <button type="submit" className="boton boton-primario">Guardar</button>
          </form>
        )}
      </ModalBase>

      {/* Modal Acompañante */}
      <ModalBase abierto={!!modalAcompanante} titulo="Registrar Acompañante en Habitación" alCerrar={() => setModalAcompanante(null)}>
        {modalAcompanante && (
          <form onSubmit={agregarAcompanante}>
            <div className="barra-pestanas">
              <button type="button" className={`pestana ${modalAcompanante.modo === 'existente' ? 'activa' : ''}`} onClick={() => setModalAcompanante({ ...modalAcompanante, modo: 'existente' })}>
                Huésped Existente
              </button>
              <button type="button" className={`pestana ${modalAcompanante.modo === 'nuevo' ? 'activa' : ''}`} onClick={() => setModalAcompanante({ ...modalAcompanante, modo: 'nuevo' })}>
                Nuevo Huésped
              </button>
            </div>

            {modalAcompanante.modo === 'existente' ? (
              <div className="campo-grupo">
                <label className="campo-etiqueta">Seleccionar Huésped</label>
                <select className="campo-seleccion" value={modalAcompanante.huespedId} onChange={(e) => setModalAcompanante({ ...modalAcompanante, huespedId: e.target.value })}>
                  {huespedes.map((h) => (
                    <option key={h.huespedId} value={h.huespedId}>
                      {h.tipoDocumento} {h.numeroDocumento} - {h.nombres} {h.apellidos}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <>
                <div className="fila-formulario">
                  <div className="campo-grupo">
                    <label className="campo-etiqueta">Tipo Doc.</label>
                    <select className="campo-seleccion" value={modalAcompanante.nuevo.tipoDocumento} onChange={(e) => setModalAcompanante({ ...modalAcompanante, nuevo: { ...modalAcompanante.nuevo, tipoDocumento: e.target.value } })}>
                      <option value="DNI">DNI</option>
                      <option value="PASAPORTE">PASAPORTE</option>
                      <option value="CE">CE</option>
                    </select>
                  </div>
                  <div className="campo-grupo">
                    <label className="campo-etiqueta">Número</label>
                    <input className="campo-entrada" value={modalAcompanante.nuevo.numeroDocumento} onChange={(e) => setModalAcompanante({ ...modalAcompanante, nuevo: { ...modalAcompanante.nuevo, numeroDocumento: e.target.value } })} required />
                  </div>
                </div>
                <div className="fila-formulario">
                  <div className="campo-grupo">
                    <label className="campo-etiqueta">Nombres</label>
                    <input className="campo-entrada" value={modalAcompanante.nuevo.nombres} onChange={(e) => setModalAcompanante({ ...modalAcompanante, nuevo: { ...modalAcompanante.nuevo, nombres: e.target.value } })} required />
                  </div>
                  <div className="campo-grupo">
                    <label className="campo-etiqueta">Apellidos</label>
                    <input className="campo-entrada" value={modalAcompanante.nuevo.apellidos} onChange={(e) => setModalAcompanante({ ...modalAcompanante, nuevo: { ...modalAcompanante.nuevo, apellidos: e.target.value } })} required />
                  </div>
                </div>
              </>
            )}

            <button type="submit" className="boton boton-primario">Agregar Acompañante</button>
          </form>
        )}
      </ModalBase>

      {/* Modal Confirmar Salida con Observación del Huésped */}
      <ModalBase
        abierto={!!modalCheckOut}
        titulo="Registrar Salida"
        alCerrar={() => setModalCheckOut(null)}
      >
        {modalCheckOut && detalleReserva && (
          <form onSubmit={ejecutarCheckOut}>
            <div style={{ marginBottom: 12, fontSize: 13.5, color: 'var(--texto-principal)' }}>
              ¿Confirmas la salida de <strong>{detalleReserva.huespedTitular?.nombres} {detalleReserva.huespedTitular?.apellidos}</strong>?
              <div style={{ fontSize: 12, color: 'var(--texto-tenue)', marginTop: 2 }}>
                La habitación pasará a estado disponible y marcada como sucia para limpieza.
              </div>
            </div>

            {detalleReserva.huespedTitular?.observacion && (
              <div
                className={`huesped-obs-alerta ${detalleReserva.huespedTitular.tipoObservacion === 'MALA' ? 'mala' : detalleReserva.huespedTitular.tipoObservacion === 'BUENA' ? 'buena' : 'neutral'}`}
                style={{ marginBottom: 12 }}
              >
                <strong>Observación previa:</strong> {detalleReserva.huespedTitular.observacion}
              </div>
            )}

            <div className="campo-grupo">
              <label className="campo-etiqueta">Observación sobre el huésped (opcional)</label>
              <select
                className="campo-seleccion"
                value={modalCheckOut.tipoObservacion}
                onChange={(e) => setModalCheckOut({ ...modalCheckOut, tipoObservacion: e.target.value })}
              >
                <option value="">Sin observación</option>
                <option value="BUENA">Buena (recomendado / excelente comportamiento)</option>
                <option value="MALA">Mala / Advertencia (daños, deuda, mal comportamiento)</option>
                <option value="NEUTRAL">Nota general</option>
              </select>
            </div>

            <div className="campo-grupo">
              <label className="campo-etiqueta">Comentario (se verá en sus próximas estadías)</label>
              <textarea
                className="campo-entrada"
                rows={3}
                maxLength={500}
                placeholder="Ej: Dejó todo ordenado / Dejó el control remoto roto / Hizo mucho ruido..."
                value={modalCheckOut.observacion}
                onChange={(e) => setModalCheckOut({
                  ...modalCheckOut,
                  observacion: e.target.value,
                  tipoObservacion: modalCheckOut.tipoObservacion || (e.target.value.trim() ? 'NEUTRAL' : '')
                })}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="boton boton-secundario" onClick={() => setModalCheckOut(null)}>
                Cancelar
              </button>
              <button type="submit" className="boton boton-primario">
                <LogOut size={14} /> Confirmar Salida
              </button>
            </div>
          </form>
        )}
      </ModalBase>
    </div>
  );
}
