import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  UserPlus,
  ArrowRightLeft,
  KeyRound,
  LogIn,
  LogOut,
  XCircle
} from 'lucide-react';
import { api } from '../servicios/clienteApi';
import { usarNotificaciones } from '../contextos/ContextoNotificaciones';
import InsigniaEstado from '../componentes/InsigniaEstado';
import ModalBase from '../componentes/ModalBase';
import {
  fechaHoraInputLocal,
  fechaInputHoy,
  formatearFecha,
  formatearFechaHora,
  formatearMoneda
} from '../utilidades/formato';
import '../estilos/rack.css';

export default function RackHotelero() {
  const { exito, error } = usarNotificaciones();

  const [pestana, setPestana] = useState('rack');
  const [fechaInicio, setFechaInicio] = useState(fechaInputHoy(-1));
  const [dias, setDias] = useState(14);
  const [rack, setRack] = useState(null);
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
    nacionalidad: 'Peruana',
    telefono: ''
  });

  // Modal detalle reserva
  const [detalleReserva, setDetalleReserva] = useState(null);
  const [modalRoomMove, setModalRoomMove] = useState(null);
  const [modalAcompanante, setModalAcompanante] = useState(null);
  const [modalLlaves, setModalLlaves] = useState(null);

  const cargarRack = async () => {
    try {
      const [datosRack, datosReservas, listaHuespedes, listaTarifas] = await Promise.all([
        api.obtener(`/reservas/rack?fechaInicio=${fechaInicio}&dias=${dias}`),
        api.obtener(`/reservas?estado=${encodeURIComponent(filtroEstado)}&buscar=${encodeURIComponent(buscarReserva)}`),
        api.obtener('/huespedes'),
        api.obtener('/tarifas?soloActivas=true')
      ]);
      setRack(datosRack);
      setReservas(datosReservas);
      setHuespedes(listaHuespedes);
      setTarifas(listaTarifas);
    } catch (err) {
      error(err.message);
    }
  };

  useEffect(() => {
    cargarRack();
  }, [fechaInicio, dias, filtroEstado]);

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

  const abrirModalCrear = (esWalkIn = false, habitacionPrevia = null, fechaPrevia = null) => {
    const habDefault = habitacionPrevia || rack?.habitaciones?.[0];
    const tarifaDefault = tarifas.find((t) => t.tipoHabitacionId === habDefault?.tipoHabitacionId);
    const ahora = new Date();
    const ahoraLocal = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-${String(ahora.getDate()).padStart(2, '0')}T${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;
    const entrada = esWalkIn
      ? ahoraLocal
      : (fechaPrevia ? `${fechaPrevia}T14:00` : fechaHoraInputLocal(0, 14));

    let salida;
    if (tarifaDefault?.modalidad === 'HORAS' && tarifaDefault.cantidadHoras) {
      salida = sumarHorasInputLocal(entrada, tarifaDefault.cantidadHoras);
    } else if (fechaPrevia && !esWalkIn) {
      const d = new Date(`${fechaPrevia}T12:00:00`);
      d.setDate(d.getDate() + 1);
      salida = `${d.toISOString().slice(0, 10)}T12:00`;
    } else {
      salida = fechaHoraInputLocal(1, 12);
    }

    setModalNueva({
      esWalkIn,
      huespedTitularId: huespedes[0]?.huespedId || '',
      canal: 'DIRECTO',
      fechaEntradaProgramada: entrada,
      fechaSalidaProgramada: salida,
      esReservaGrupal: false,
      usarFolioMaestro: false,
      observaciones: '',
      habitaciones: habDefault
        ? [{
            habitacionId: habDefault.habitacionId,
            tarifaId: tarifaDefault?.tarifaId || '',
            precioPactado: tarifaDefault?.precio ?? habDefault.precioBaseNoche,
            cantidadLlavesEntregadas: 1,
            placaVehiculo: '',
            vehiculoDetalle: '',
            espacioCochera: ''
          }]
        : []
    });
  };

  const abrirDetalle = async (reservaId) => {
    try {
      const det = await api.obtener(`/reservas/${reservaId}`);
      setDetalleReserva(det);
    } catch (err) {
      error(err.message);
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
      setNuevoHuesped({ tipoDocumento: 'DNI', numeroDocumento: '', nombres: '', apellidos: '', nacionalidad: 'Peruana', telefono: '' });
    } catch (err) {
      error(err.message);
    }
  };

  const enviarReserva = async (e) => {
    e.preventDefault();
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
        exito('Walk-In registrado y check-in realizado.');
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
      exito('Check-In realizado y folio aperturado.');
      await abrirDetalle(detalleReserva.reservaId);
      cargarRack();
    } catch (err) {
      error(err.message);
    }
  };

  const ejecutarCheckOut = async () => {
    try {
      await api.enviar(`/reservas/${detalleReserva.reservaId}/check-out`, {});
      exito('Check-Out completado. Habitación marcada como SUCIA.');
      await abrirDetalle(detalleReserva.reservaId);
      cargarRack();
    } catch (err) {
      error(err.message);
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

  const hoyIso = fechaInputHoy(0);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
        <div className="barra-pestanas" style={{ marginBottom: 0 }}>
          <button type="button" className={`pestana ${pestana === 'rack' ? 'activa' : ''}`} onClick={() => setPestana('rack')}>
            Rack Visual (Calendario)
          </button>
          <button type="button" className={`pestana ${pestana === 'listado' ? 'activa' : ''}`} onClick={() => setPestana('listado')}>
            Listado de Reservas y Estadías
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="boton boton-acento" onClick={() => abrirModalCrear(true)}>
            <LogIn size={15} /> Walk-In Directo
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
                </select>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 11.5 }}>
                <span className="insignia insignia-info">EN CASA</span>
                <span className="insignia insignia-advertencia">CONFIRMADA</span>
                <span className="insignia insignia-exito">CHECK OUT</span>
                <span className="insignia insignia-peligro">BLOQUEADA</span>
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
                {rack.habitaciones.map((hab) => (
                  <tr key={hab.habitacionId}>
                    <td className="rack-celda-hab">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong>Hab. {hab.numero}</strong>
                        <InsigniaEstado valor={hab.estadoLimpieza} />
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--texto-tenue)' }}>
                        {hab.tipoNombre} · {formatearMoneda(hab.precioBaseNoche)}
                      </div>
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

                      return (
                        <td
                          key={iso}
                          className={`rack-celda-dia ${hab.estadoOperativo === 'BLOQUEADA' ? 'rack-celda-bloqueada' : ''}`}
                          onClick={() => {
                            if (reservaEnCelda) {
                              abrirDetalle(reservaEnCelda.reservaId);
                            } else if (hab.estadoOperativo !== 'BLOQUEADA') {
                              abrirModalCrear(false, hab, iso);
                            }
                          }}
                          title={reservaEnCelda ? `${reservaEnCelda.codigoReserva} - ${reservaEnCelda.huesped}` : `Reservar Hab. ${hab.numero} (${iso})`}
                        >
                          {reservaEnCelda && (
                            <div className={`rack-bloque ${reservaEnCelda.estado}`}>
                              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {reservaEnCelda.huesped.split(' ')[0]}
                              </span>
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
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
              <option value="EN_CASA">EN CASA</option>
              <option value="CHECK_OUT">CHECK OUT</option>
              <option value="CANCELADA">CANCELADA</option>
              <option value="NO_SHOW">NO SHOW</option>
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
                {reservas.map((r) => (
                  <tr key={r.reservaId}>
                    <td>
                      <strong>{r.codigoReserva}</strong>
                      {r.esReservaGrupal && <div style={{ fontSize: 10.5, color: 'var(--color-acento)', fontWeight: 700 }}>GRUPAL</div>}
                    </td>
                    <td>{r.huespedTitular?.nombreCompleto}</td>
                    <td>{r.habitaciones.filter((h) => h.estado !== 'CANCELADA').map((h) => h.numeroHabitacion).join(', ')}</td>
                    <td>{r.canal}</td>
                    <td>{formatearFecha(r.fechaEntradaProgramada)}</td>
                    <td>{formatearFecha(r.fechaSalidaProgramada)}</td>
                    <td><InsigniaEstado valor={r.Estado || r.estado} /></td>
                    <td>
                      <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => abrirDetalle(r.reservaId)}>
                        Gestionar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Crear Reserva o Walk-In */}
      <ModalBase
        abierto={!!modalNueva}
        titulo={modalNueva?.esWalkIn ? 'Registrar Walk-In (Ingreso Directo)' : 'Nueva Reserva'}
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
                      setModalNueva({ ...modalNueva, fechaEntradaProgramada: nuevaEntrada, fechaSalidaProgramada: nuevaSalida });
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
                  onChange={(e) => setModalNueva({ ...modalNueva, fechaSalidaProgramada: e.target.value })}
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
                Unificar cuenta en Folio Maestro
              </label>
            </div>

            <div style={{ marginBottom: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <strong>Habitaciones Asignadas</strong>
                <button
                  type="button"
                  className="boton boton-secundario boton-pequeno"
                  onClick={() => {
                    const hab = rack?.habitaciones?.[0];
                    setModalNueva({
                      ...modalNueva,
                      esReservaGrupal: true,
                      habitaciones: [
                        ...modalNueva.habitaciones,
                        {
                          habitacionId: hab?.habitacionId || '',
                          tarifaId: '',
                          precioPactado: hab?.precioBaseNoche || 120,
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
                const tarifasHab = tarifas.filter((t) => !habObj || t.tipoHabitacionId === habObj.tipoHabitacionId);

                return (
                  <div key={idx} style={{ padding: 10, border: '1px solid var(--borde-suave)', borderRadius: 8, marginBottom: 8, background: 'var(--fondo-sutil)' }}>
                    <div className="fila-formulario">
                      <div className="campo-grupo" style={{ marginBottom: 4 }}>
                        <label className="campo-etiqueta">Habitación</label>
                        <select
                          className="campo-seleccion"
                          value={item.habitacionId}
                          onChange={(e) => {
                            const idHab = Number(e.target.value);
                            const hSel = rack?.habitaciones?.find((h) => h.habitacionId === idHab);
                            const copia = [...modalNueva.habitaciones];
                            copia[idx] = { ...copia[idx], habitacionId: idHab, tarifaId: '', precioPactado: hSel?.precioBaseNoche || 120 };
                            setModalNueva({ ...modalNueva, habitaciones: copia });
                          }}
                        >
                          {rack?.habitaciones?.map((h) => (
                            <option key={h.habitacionId} value={h.habitacionId}>
                              Hab. {h.numero} ({h.tipoNombre}) - {h.estadoOperativo}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="campo-grupo" style={{ marginBottom: 4 }}>
                        <label className="campo-etiqueta">Tarifa</label>
                        <select
                          className="campo-seleccion"
                          value={item.tarifaId}
                          onChange={(e) => {
                            const tId = e.target.value;
                            const tSel = tarifas.find((t) => t.tarifaId === Number(tId));
                            const copia = [...modalNueva.habitaciones];
                            copia[idx] = {
                              ...copia[idx],
                              tarifaId: tId,
                              precioPactado: tSel ? tSel.precio : (habObj?.precioBaseNoche || copia[idx].precioPactado)
                            };
                            let nuevaSalida = modalNueva.fechaSalidaProgramada;
                            if (tSel?.modalidad === 'HORAS' && tSel.cantidadHoras) {
                              nuevaSalida = sumarHorasInputLocal(modalNueva.fechaEntradaProgramada, tSel.cantidadHoras);
                            }
                            setModalNueva({ ...modalNueva, habitaciones: copia, fechaSalidaProgramada: nuevaSalida });
                          }}
                        >
                          <option value="">Tarifa Base</option>
                          {tarifasHab.map((t) => (
                            <option key={t.tarifaId} value={t.tarifaId}>
                              {t.nombre} ({t.modalidad === 'HORAS' ? `${t.cantidadHoras}h` : 'Noche'}) - {formatearMoneda(t.precio)}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="campo-grupo" style={{ marginBottom: 4 }}>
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
              {modalNueva.esWalkIn ? 'Registrar Walk-In e Ingresar' : 'Confirmar Reserva'}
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
              <input className="campo-entrada" value={nuevoHuesped.nacionalidad} onChange={(e) => setNuevoHuesped({ ...nuevoHuesped, nacionalidad: e.target.value })} />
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
        alCerrar={() => setDetalleReserva(null)}
        grande
      >
        {detalleReserva && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
              <div>
                <div style={{ fontSize: 16, fontWeight: 700 }}>
                  {detalleReserva.huespedTitular?.nombres} {detalleReserva.huespedTitular?.apellidos}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--texto-tenue)' }}>
                  {detalleReserva.huespedTitular?.tipoDocumento} {detalleReserva.huespedTitular?.numeroDocumento} · Canal: {detalleReserva.canal}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <InsigniaEstado valor={detalleReserva.estado} />
                {(detalleReserva.estado === 'CONFIRMADA' || detalleReserva.estado === 'PENDIENTE') && (
                  <>
                    <button type="button" className="boton boton-exito boton-pequeno" onClick={() => ejecutarCheckIn(detalleReserva.esReservaGrupal)}>
                      <LogIn size={14} /> Check-In
                    </button>
                    <button type="button" className="boton boton-peligro boton-pequeno" onClick={() => cancelarONoShow('cancelar')}>
                      <XCircle size={14} /> Cancelar
                    </button>
                    <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => cancelarONoShow('no-show')}>
                      No Show
                    </button>
                  </>
                )}
                {detalleReserva.estado === 'EN_CASA' && (
                  <button type="button" className="boton boton-primario boton-pequeno" onClick={ejecutarCheckOut}>
                    <LogOut size={14} /> Realizar Check-Out
                  </button>
                )}
              </div>
            </div>

            <div className="fila-formulario" style={{ marginBottom: 14, fontSize: 12.5, background: 'var(--fondo-sutil)', padding: 10, borderRadius: 8 }}>
              <div><strong>Entrada Prog.:</strong> {formatearFechaHora(detalleReserva.fechaEntradaProgramada)}</div>
              <div><strong>Salida Prog.:</strong> {formatearFechaHora(detalleReserva.fechaSalidaProgramada)}</div>
              <div><strong>Check-In Real:</strong> {formatearFechaHora(detalleReserva.fechaCheckInReal)}</div>
              <div><strong>Check-Out Real:</strong> {formatearFechaHora(detalleReserva.fechaCheckOutReal)}</div>
            </div>

            {detalleReserva.folios.length > 0 && (
              <div style={{ marginBottom: 14 }}>
                <strong>Cuentas / Folios Asociados:</strong>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                  {detalleReserva.folios.map((f) => (
                    <Link
                      key={f.folioId}
                      to={`/folios?id=${f.folioId}`}
                      className="boton boton-secundario boton-pequeno"
                    >
                      Folio #{f.folioId} ({f.tipoFolio}) · Saldo: {formatearMoneda(f.saldoPendiente)}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <strong>Habitaciones, Llaves, Cochera y Acompañantes</strong>
            <div style={{ display: 'grid', gap: 10, marginTop: 8 }}>
              {detalleReserva.habitaciones.map((rh) => (
                <div key={rh.reservaHabitacionId} style={{ padding: 12, border: '1px solid var(--borde-suave)', borderRadius: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <div>
                      <strong>Hab. {rh.numeroHabitacion}</strong> · {formatearMoneda(rh.precioPactado)} · <InsigniaEstado valor={rh.estado} />
                      {rh.motivoCambio && <span style={{ fontSize: 12, color: 'var(--peligro)', marginLeft: 8 }}>Motivo cambio: {rh.motivoCambio}</span>}
                    </div>

                    {rh.estado === 'ACTIVA' && detalleReserva.estado === 'EN_CASA' && (
                      <div style={{ display: 'flex', gap: 6 }}>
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
                            nuevo: { tipoDocumento: 'DNI', numeroDocumento: '', nombres: '', apellidos: '', nacionalidad: 'Peruana' }
                          })}
                        >
                          <UserPlus size={13} /> Acompañante
                        </button>
                        <button
                          type="button"
                          className="boton boton-acento boton-pequeno"
                          onClick={() => {
                            const disp = rack?.habitaciones?.find((h) => h.estadoOperativo === 'DISPONIBLE');
                            setModalRoomMove({
                              reservaHabitacionId: rh.reservaHabitacionId,
                              nuevaHabitacionId: disp?.habitacionId || '',
                              nuevoPrecioPactado: disp?.precioBaseNoche || rh.precioPactado,
                              motivoCambio: ''
                            });
                          }}
                        >
                          <ArrowRightLeft size={13} /> Room Move
                        </button>
                      </div>
                    )}
                  </div>

                  <div style={{ fontSize: 12, color: 'var(--texto-secundario)', marginTop: 6 }}>
                    Llaves entregadas: <strong>{rh.cantidadLlavesEntregadas}</strong> ·
                    Vehículo: <strong>{rh.placaVehiculo || 'Sin vehículo'}</strong> {rh.vehiculoDetalle ? `(${rh.vehiculoDetalle})` : ''} ·
                    Cochera: <strong>{rh.espacioCochera || '-'}</strong>
                  </div>

                  {rh.acompanantes.length > 0 && (
                    <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px dashed var(--borde-suave)' }}>
                      <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Acompañantes:</div>
                      {rh.acompanantes.map((ac) => (
                        <div key={ac.acompananteId} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 3 }}>
                          <span>{ac.nombreCompleto} ({ac.documento}) — Ingreso: {formatearFechaHora(ac.fechaIngreso)}</span>
                          {ac.fechaSalida ? (
                            <span style={{ color: 'var(--texto-tenue)' }}>Salió: {formatearFechaHora(ac.fechaSalida)}</span>
                          ) : (
                            <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => marcarSalidaAcompanante(ac.acompananteId)}>
                              Registrar Salida
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </ModalBase>

      {/* Modal Room Move */}
      <ModalBase abierto={!!modalRoomMove} titulo="Cambio de Habitación (Room Move)" alCerrar={() => setModalRoomMove(null)}>
        {modalRoomMove && (
          <form onSubmit={confirmarRoomMove}>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Nueva Habitación Disponible</label>
              <select
                className="campo-seleccion"
                value={modalRoomMove.nuevaHabitacionId}
                onChange={(e) => {
                  const hab = rack?.habitaciones?.find((h) => h.habitacionId === Number(e.target.value));
                  setModalRoomMove({ ...modalRoomMove, nuevaHabitacionId: e.target.value, nuevoPrecioPactado: hab?.precioBaseNoche || modalRoomMove.nuevoPrecioPactado });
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
    </div>
  );
}
