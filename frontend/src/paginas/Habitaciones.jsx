import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Power, BedDouble, Lock, Users } from 'lucide-react';
import { api } from '../servicios/clienteApi';
import { usarAutenticacion } from '../contextos/ContextoAutenticacion';
import { usarNotificaciones } from '../contextos/ContextoNotificaciones';
import InsigniaEstado from '../componentes/InsigniaEstado';
import ModalBase from '../componentes/ModalBase';
import HistorialHabitacionesPanel from '../componentes/HistorialHabitacionesPanel';
import { formatearFecha, formatearFechaHora, formatearMoneda } from '../utilidades/formato';
import './Habitaciones.css';

export default function Habitaciones() {
  const { usuario } = usarAutenticacion();
  const { exito, error } = usarNotificaciones();
  const esAdmin = usuario?.rol === 'ADMINISTRADOR';
  const esRecepcionOAdmin = usuario?.rol === 'ADMINISTRADOR' || usuario?.rol === 'RECEPCIONISTA';

  const [pestana, setPestana] = useState('tablero');
  const [habitaciones, setHabitaciones] = useState([]);
  const [tipos, setTipos] = useState([]);
  const [tarifas, setTarifas] = useState([]);
  const [filtroPiso, setFiltroPiso] = useState('');
  const [filtroLimpieza, setFiltroLimpieza] = useState('');
  const [filtroOperativo, setFiltroOperativo] = useState('');
  const [tipoFiltroTarifas, setTipoFiltroTarifas] = useState(null);

  const [modalHab, setModalHab] = useState(null);
  const [modalTipo, setModalTipo] = useState(null);
  const [modalTarifa, setModalTarifa] = useState(null);

  const cargarTodo = async () => {
    try {
      const [h, t, ta] = await Promise.all([
        api.obtener('/habitaciones'),
        api.obtener('/tipos-habitacion'),
        api.obtener('/tarifas')
      ]);
      setHabitaciones(h);
      setTipos(t);
      setTarifas(ta);
    } catch (err) {
      error(err.message);
    }
  };

  useEffect(() => {
    cargarTodo();
  }, []);

  const abrirNuevaHabitacion = () => {
    setModalHab({
      tipoHabitacionId: tipos[0]?.tipoHabitacionId || '',
      numero: '',
      piso: 1,
      notas: '',
      activo: true
    });
  };

  const abrirNuevoTipo = () => {
    setModalTipo({
      nombre: '',
      descripcion: '',
      capacidadAdultos: 2,
      capacidadNinos: 0,
      precioBaseNoche: 0,
      activo: true
    });
  };

  const abrirEditarTipo = (tipo) => {
    setModalTipo({ ...tipo });
  };

  const abrirNuevaTarifa = (tipoIdPreseleccionado = null) => {
    const idTipo = tipoIdPreseleccionado || tipos[0]?.tipoHabitacionId || '';
    setModalTarifa({
      tipoHabitacionId: idTipo,
      nombre: '',
      modalidad: 'HORAS',
      cantidadHoras: '',
      precio: '',
      fechaInicio: '',
      fechaFin: '',
      activo: true
    });
  };

  const cambiarEstadoLimpieza = async (habId, estadoLimpieza) => {
    try {
      await api.parcial(`/habitaciones/${habId}/estado`, { estadoLimpieza });
      exito('Estado de limpieza actualizado.');
      cargarTodo();
    } catch (err) {
      error(err.message);
    }
  };

  const cambiarEstadoOperativo = async (habId, estadoOperativo) => {
    try {
      await api.parcial(`/habitaciones/${habId}/estado`, { estadoOperativo });
      exito('Estado operativo actualizado.');
      cargarTodo();
    } catch (err) {
      error(err.message);
    }
  };

  const alternarEstadoHabitacion = async (hab) => {
    const accion = hab.activo ? 'desactivar' : 'activar';
    if (!window.confirm(`¿Deseas ${accion} la Hab. ${hab.numero}?`)) return;
    try {
      await api.actualizar(`/habitaciones/${hab.habitacionId}`, {
        tipoHabitacionId: hab.tipoHabitacionId,
        numero: hab.numero,
        piso: hab.piso,
        notas: hab.notas || '',
        activo: !hab.activo
      });
      exito(hab.activo ? 'Habitación desactivada.' : 'Habitación activada.');
      cargarTodo();
    } catch (err) {
      error(err.message);
    }
  };

  const guardarTipo = async (e) => {
    e.preventDefault();
    try {
      const cuerpoTipo = {
        nombre: modalTipo.nombre,
        descripcion: modalTipo.descripcion,
        capacidadAdultos: Number(modalTipo.capacidadAdultos),
        capacidadNinos: Number(modalTipo.capacidadNinos),
        precioBaseNoche: Number(modalTipo.precioBaseNoche || 0),
        activo: modalTipo.activo
      };

      let tipoIdGuardado = modalTipo.tipoHabitacionId;
      if (tipoIdGuardado) {
        await api.actualizar(`/tipos-habitacion/${tipoIdGuardado}`, cuerpoTipo);
      } else {
        const tipoCreado = await api.enviar('/tipos-habitacion', cuerpoTipo);
        tipoIdGuardado = tipoCreado.tipoHabitacionId;
      }

      exito('Tipo de habitación guardado.');
      setModalTipo(null);

      // Si el modal de Habitación está abierto, selecciona el tipo recién creado
      setModalHab((prev) => (prev ? { ...prev, tipoHabitacionId: tipoIdGuardado } : prev));
      cargarTodo();
    } catch (err) {
      error(err.message);
    }
  };

  const eliminarTipo = async (tipo) => {
    if (!window.confirm(`¿Eliminar el tipo de habitación "${tipo.nombre}"?`)) return;
    try {
      await api.eliminar(`/tipos-habitacion/${tipo.tipoHabitacionId}`);
      exito('Tipo de habitación eliminado.');
      cargarTodo();
    } catch (err) {
      error(err.message);
    }
  };

  const guardarHabitacion = async (e) => {
    e.preventDefault();
    if (!modalHab.tipoHabitacionId) {
      error('Selecciona o crea un Tipo de Habitación primero.');
      return;
    }
    try {
      const cuerpo = {
        ...modalHab,
        tipoHabitacionId: Number(modalHab.tipoHabitacionId),
        piso: Number(modalHab.piso)
      };
      if (modalHab.habitacionId) {
        await api.actualizar(`/habitaciones/${modalHab.habitacionId}`, cuerpo);
      } else {
        await api.enviar('/habitaciones', cuerpo);
      }
      exito('Habitación guardada.');
      setModalHab(null);
      cargarTodo();
    } catch (err) {
      error(err.message);
    }
  };

  const eliminarHabitacion = async (hab) => {
    if (!window.confirm(`¿Eliminar la habitación "${hab.numero}"?`)) return;
    try {
      await api.eliminar(`/habitaciones/${hab.habitacionId}`);
      exito('Habitación eliminada.');
      cargarTodo();
    } catch (err) {
      error(err.message);
    }
  };

  const guardarTarifa = async (e) => {
    e.preventDefault();
    try {
      const tipoIdNum = Number(modalTarifa.tipoHabitacionId);
      const tipoObj = tipos.find((t) => t.tipoHabitacionId === tipoIdNum);
      const horasNum = modalTarifa.modalidad === 'HORAS' ? Number(modalTarifa.cantidadHoras || 1) : null;
      const nombreGenerado = `${tipoObj?.nombre || 'Tarifa'} · ${
        modalTarifa.modalidad === 'HORAS' ? `${horasNum} horas` : 'Por Noche'
      }`;

      const payload = {
        ...modalTarifa,
        tipoHabitacionId: tipoIdNum,
        nombre: nombreGenerado,
        cantidadHoras: horasNum,
        precio: Number(modalTarifa.precio),
        fechaInicio: modalTarifa.fechaInicio || null,
        fechaFin: modalTarifa.fechaFin || null
      };
      if (modalTarifa.tarifaId) {
        await api.actualizar(`/tarifas/${modalTarifa.tarifaId}`, payload);
      } else {
        await api.enviar('/tarifas', payload);
      }
      exito('Tarifa guardada.');
      setModalTarifa(null);
      cargarTodo();
    } catch (err) {
      error(err.message);
    }
  };

  const eliminarTarifa = async (tarifa) => {
    const desc = `${tarifa.tipoNombre || ''} ${tarifa.modalidad === 'HORAS' ? `${tarifa.cantidadHoras}h` : 'Por Noche'}`.trim();
    if (!window.confirm(`¿Eliminar la tarifa (${desc})?`)) return;
    try {
      await api.eliminar(`/tarifas/${tarifa.tarifaId}`);
      exito('Tarifa eliminada.');
      cargarTodo();
    } catch (err) {
      error(err.message);
    }
  };

  const pisosUnicos = [...new Set(habitaciones.map((h) => h.piso))].sort((a, b) => a - b);
  const habitacionesFiltradas = habitaciones.filter((h) => {
    if (filtroPiso && String(h.piso) !== filtroPiso) return false;
    if (filtroLimpieza && h.estadoLimpieza !== filtroLimpieza) return false;
    if (filtroOperativo && h.estadoOperativo !== filtroOperativo) return false;
    return true;
  });

  const tipoSeleccionadoHab = modalHab?.tipoHabitacionId
    ? tipos.find((t) => t.tipoHabitacionId === Number(modalHab.tipoHabitacionId))
    : null;
  const tarifasDelTipoEnHab = modalHab?.tipoHabitacionId
    ? tarifas.filter((t) => t.tipoHabitacionId === Number(modalHab.tipoHabitacionId))
    : [];

  const tipoSeleccionadoFiltro = tipoFiltroTarifas
    ? tipos.find((t) => t.tipoHabitacionId === tipoFiltroTarifas)
    : null;
  const tarifasFiltradas = tipoFiltroTarifas
    ? tarifas.filter((ta) => ta.tipoHabitacionId === tipoFiltroTarifas)
    : tarifas;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
        <div className="barra-pestanas" style={{ marginBottom: 0 }}>
          <button type="button" className={`pestana ${pestana === 'tablero' ? 'activa' : ''}`} onClick={() => setPestana('tablero')}>
            Control en Tiempo Real
          </button>
          {esRecepcionOAdmin && (
            <>
              <button type="button" className={`pestana ${pestana === 'lista' ? 'activa' : ''}`} onClick={() => setPestana('lista')}>
                Lista de Habitaciones ({habitaciones.length})
              </button>
              <button type="button" className={`pestana ${pestana === 'tiposTarifas' ? 'activa' : ''}`} onClick={() => setPestana('tiposTarifas')}>
                Tipos y Tarifas ({tipos.length})
              </button>
              <button type="button" className={`pestana ${pestana === 'historial' ? 'activa' : ''}`} onClick={() => setPestana('historial')}>
                Historial de Habitaciones
              </button>
            </>
          )}
        </div>

        {esAdmin && (
          <button type="button" className="boton boton-primario" onClick={abrirNuevaHabitacion}>
            <Plus size={15} /> Nueva Habitación
          </button>
        )}
      </div>

      {pestana === 'tablero' && (
        <div>
          <div className="barra-filtros">
            <div className="campo-grupo" style={{ marginBottom: 0, width: 150 }}>
              <label className="campo-etiqueta">Piso</label>
              <select className="campo-seleccion" value={filtroPiso} onChange={(e) => setFiltroPiso(e.target.value)}>
                <option value="">Todos los pisos</option>
                {pisosUnicos.map((p) => <option key={p} value={p}>Piso {p}</option>)}
              </select>
            </div>
            <div className="campo-grupo" style={{ marginBottom: 0, width: 190 }}>
              <label className="campo-etiqueta">Estado de Limpieza</label>
              <select className="campo-seleccion" value={filtroLimpieza} onChange={(e) => setFiltroLimpieza(e.target.value)}>
                <option value="">Todos</option>
                <option value="LIMPIA">Limpia</option>
                <option value="SUCIA">Sucia</option>
                <option value="EN_LIMPIEZA">En Limpieza</option>
                <option value="MANTENIMIENTO">Mantenimiento</option>
              </select>
            </div>
            <div className="campo-grupo" style={{ marginBottom: 0, width: 205 }}>
              <label className="campo-etiqueta">Ocupación</label>
              <select className="campo-seleccion" value={filtroOperativo} onChange={(e) => setFiltroOperativo(e.target.value)}>
                <option value="">Todas las habitaciones</option>
                <option value="OCUPADA">Con Clientes (Ocupadas)</option>
                <option value="DISPONIBLE">Disponibles</option>
                <option value="RESERVADA">Reservadas</option>
                <option value="BLOQUEADA">Bloqueadas</option>
              </select>
            </div>
          </div>

          {habitaciones.length === 0 ? (
            <div className="tarjeta" style={{ textAlign: 'center', padding: '36px 20px' }}>
              <BedDouble size={36} style={{ color: 'var(--color-acento)', marginBottom: 10 }} />
              <h3 style={{ margin: '0 0 6px', color: 'var(--color-primario)' }}>No hay habitaciones registradas</h3>
              <p style={{ margin: '0 0 16px', color: 'var(--texto-tenue)' }}>
                {esAdmin
                  ? 'Haz clic en "Nueva Habitación" para registrar tu primera habitación y configurar su tipo y tarifas.'
                  : 'El administrador aún no ha registrado habitaciones en el sistema.'}
              </p>
              {esAdmin && (
                <button type="button" className="boton boton-primario" onClick={abrirNuevaHabitacion}>
                  <Plus size={15} /> Nueva Habitación
                </button>
              )}
            </div>
          ) : (
            <div className="grilla-habitaciones">
              {habitacionesFiltradas.map((h) => (
                <div key={h.habitacionId} className={`tarjeta-habitacion estado-${h.estadoOperativo}`} style={{ opacity: h.activo ? 1 : 0.6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--texto-principal)' }}>
                        Hab. {h.numero} {!h.activo && <span style={{ fontSize: 11, color: 'var(--peligro)' }}>(Inactiva)</span>}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--texto-tenue)' }}>
                        {h.tipoNombre} · Piso {h.piso}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {h.estadoOperativo === 'OCUPADA' ? (
                        <span className="insignia insignia-con-cliente" title="Habitación ocupada por cliente">
                          <Lock size={11} /> Con cliente
                        </span>
                      ) : (
                        <>
                          {h.estadoOperativo === 'RESERVADA' ? (
                            <span className="insignia insignia-advertencia" title="Se gestiona desde Calendario y Reservas">
                              <Lock size={11} /> Reservada
                            </span>
                          ) : esRecepcionOAdmin && (
                            <button
                              type="button"
                              role="switch"
                              aria-checked={h.estadoOperativo === 'DISPONIBLE'}
                              className={`hab-switch ${h.estadoOperativo === 'DISPONIBLE' ? 'activo' : 'bloqueada'}`}
                              title={h.estadoOperativo === 'DISPONIBLE' ? 'Disponible (clic para bloquear)' : 'Bloqueada (clic para habilitar)'}
                              onClick={() => cambiarEstadoOperativo(
                                h.habitacionId,
                                h.estadoOperativo === 'DISPONIBLE' ? 'BLOQUEADA' : 'DISPONIBLE'
                              )}
                            >
                              <span className="hab-switch-etiqueta">
                                {h.estadoOperativo === 'DISPONIBLE' ? 'Disp.' : 'Bloq.'}
                              </span>
                              <span className="hab-switch-pista">
                                <span className="hab-switch-pulgar" />
                              </span>
                            </button>
                          )}
                          {esAdmin && (
                            <button type="button" className="boton boton-secundario boton-pequeno" title="Editar habitación" onClick={() => setModalHab({ ...h })}>
                              <Edit2 size={12} />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {!esRecepcionOAdmin && h.estadoOperativo !== 'OCUPADA' && h.estadoOperativo !== 'RESERVADA' && (
                    <div>
                      <InsigniaEstado valor={h.estadoOperativo} />
                    </div>
                  )}

                  {h.estadoOperativo === 'OCUPADA' && h.estadiaActual && (
                    <div className="tarjeta-huesped-activo">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 700, color: '#1e3a8a' }}>
                        <Users size={13} />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {h.estadiaActual.huespedNombre}
                        </span>
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--texto-secundario)' }}>
                        Entrada: <strong>{formatearFechaHora(h.estadiaActual.fechaInicio)}</strong>
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--texto-secundario)' }}>
                        Salida: <strong>{formatearFechaHora(h.estadiaActual.fechaFin)}</strong>
                      </div>
                    </div>
                  )}

                  {h.estadoOperativo === 'RESERVADA' && h.estadiaActual && (
                    <div className="tarjeta-huesped-reserva">
                      <div style={{ fontWeight: 700, color: '#92400e', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        Reserva: {h.estadiaActual.huespedNombre}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--texto-secundario)' }}>
                        Llega: <strong>{formatearFechaHora(h.estadiaActual.fechaInicio)}</strong>
                      </div>
                    </div>
                  )}

                  <div className="campo-grupo" style={{ marginBottom: 0 }}>
                    <label className="campo-etiqueta">Limpieza</label>
                    <select
                      className="campo-seleccion"
                      value={h.estadoLimpieza}
                      onChange={(e) => cambiarEstadoLimpieza(h.habitacionId, e.target.value)}
                    >
                      <option value="LIMPIA">LIMPIA</option>
                      <option value="SUCIA">SUCIA</option>
                      <option value="EN_LIMPIEZA">EN_LIMPIEZA</option>
                      <option value="MANTENIMIENTO">MANTENIMIENTO</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {pestana === 'lista' && (
        <div className="tarjeta">
          <div className="tarjeta-encabezado">
            <h3 className="tarjeta-titulo">Todas las Habitaciones Registradas</h3>
          </div>
          <div className="contenedor-tabla">
            <table className="tabla-datos">
              <thead>
                <tr>
                  <th>Número</th>
                  <th>Tipo</th>
                  <th>Piso</th>
                  <th>Estado Operativo</th>
                  <th>Limpieza</th>
                  <th>Notas</th>
                  <th>Registro</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {habitaciones.length === 0 ? (
                  <tr><td colSpan={8} style={{ color: 'var(--texto-tenue)', textAlign: 'center' }}>Sin habitaciones registradas</td></tr>
                ) : habitaciones.map((h) => {
                  const ocupada = h.estadoOperativo === 'OCUPADA';
                  return (
                    <tr key={h.habitacionId}>
                      <td><strong>Hab. {h.numero}</strong></td>
                      <td>{h.tipoNombre}</td>
                      <td>Piso {h.piso}</td>
                      <td><InsigniaEstado valor={h.estadoOperativo} /></td>
                      <td><InsigniaEstado valor={h.estadoLimpieza} /></td>
                      <td style={{ color: 'var(--texto-secundario)' }}>{h.notas || '-'}</td>
                      <td>
                        <span className={`insignia ${h.activo ? 'insignia-exito' : 'insignia-neutro'}`}>
                          {h.activo ? 'ACTIVA' : 'INACTIVA'}
                        </span>
                      </td>
                      <td>
                        {esAdmin && (
                          ocupada ? (
                            <span className="insignia insignia-neutro" title="Libera la habitación para poder editarla">
                              <Lock size={11} /> En estadía
                            </span>
                          ) : (
                            <div style={{ display: 'flex', gap: 5 }}>
                              <button type="button" className="boton boton-secundario boton-pequeno" title="Editar habitación" onClick={() => setModalHab({ ...h })}>
                                <Edit2 size={13} />
                              </button>
                              <button
                                type="button"
                                className="boton boton-secundario boton-pequeno"
                                title={h.activo ? 'Desactivar habitación' : 'Activar habitación'}
                                onClick={() => alternarEstadoHabitacion(h)}
                              >
                                <Power size={13} />
                              </button>
                              <button type="button" className="boton boton-secundario boton-pequeno" title="Eliminar habitación" onClick={() => eliminarHabitacion(h)}>
                                <Trash2 size={13} />
                              </button>
                            </div>
                          )
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {pestana === 'historial' && esRecepcionOAdmin && (
        <HistorialHabitacionesPanel habitaciones={habitaciones} />
      )}

      {pestana === 'tiposTarifas' && (
        <div className="grilla-2" style={{ alignItems: 'start' }}>
          <div className="tarjeta">
            <div className="tarjeta-encabezado">
              <h3 className="tarjeta-titulo">Tipos de Habitación</h3>
              {esAdmin && (
                <button type="button" className="boton boton-suave boton-pequeno" onClick={abrirNuevoTipo}>
                  <Plus size={14} /> Nuevo Tipo
                </button>
              )}
            </div>
            <div className="contenedor-tabla">
              <table className="tabla-datos">
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Capacidad</th>
                    <th>Tarifas</th>
                    <th>Estado</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {tipos.length === 0 ? (
                    <tr><td colSpan={5} style={{ color: 'var(--texto-tenue)', textAlign: 'center' }}>Sin tipos registrados</td></tr>
                  ) : tipos.map((t) => {
                    const tarifasTipo = tarifas.filter((ta) => ta.tipoHabitacionId === t.tipoHabitacionId);
                    const seleccionado = tipoFiltroTarifas === t.tipoHabitacionId;
                    return (
                      <tr
                        key={t.tipoHabitacionId}
                        onClick={() => setTipoFiltroTarifas(seleccionado ? null : t.tipoHabitacionId)}
                        style={{
                          cursor: 'pointer',
                          background: seleccionado ? 'var(--fondo-sutil)' : undefined
                        }}
                        title="Haz clic para filtrar sus tarifas a la derecha"
                      >
                        <td>
                          <strong>{t.nombre}</strong>
                          <div style={{ fontSize: 11.5, color: 'var(--texto-tenue)' }}>{t.descripcion}</div>
                        </td>
                        <td>{t.capacidadAdultos} Ad. / {t.capacidadNinos} Ni.</td>
                        <td>
                          {tarifasTipo.length === 0 ? (
                            <span style={{ fontSize: 12, color: 'var(--texto-tenue)' }}>Sin tarifas</span>
                          ) : (
                            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                              {tarifasTipo.map((ta) => (
                                <span key={ta.tarifaId} className="insignia insignia-info">
                                  {ta.modalidad === 'HORAS' ? `${ta.cantidadHoras}h` : 'Noche'}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td><span className={`insignia ${t.activo ? 'insignia-exito' : 'insignia-neutro'}`}>{t.activo ? 'ACTIVO' : 'INACTIVO'}</span></td>
                        <td onClick={(e) => e.stopPropagation()}>
                          {esAdmin && (
                            <div style={{ display: 'flex', gap: 5 }}>
                              <button type="button" className="boton boton-secundario boton-pequeno" title="Editar tipo" onClick={() => abrirEditarTipo(t)}>
                                <Edit2 size={13} />
                              </button>
                              <button type="button" className="boton boton-secundario boton-pequeno" title="Eliminar tipo" onClick={() => eliminarTipo(t)}>
                                <Trash2 size={13} />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="tarjeta">
            <div className="tarjeta-encabezado">
              <h3 className="tarjeta-titulo">
                Tarifas y Modalidades {tipoSeleccionadoFiltro ? `— ${tipoSeleccionadoFiltro.nombre}` : ''}
              </h3>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {tipoFiltroTarifas && (
                  <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => setTipoFiltroTarifas(null)}>
                    Ver todas
                  </button>
                )}
                {esAdmin && tipos.length > 0 && (
                  <button type="button" className="boton boton-primario boton-pequeno" onClick={() => abrirNuevaTarifa(tipoFiltroTarifas)}>
                    <Plus size={14} /> Nueva Tarifa
                  </button>
                )}
              </div>
            </div>
            <div className="contenedor-tabla">
              <table className="tabla-datos">
                <thead>
                  <tr>
                    <th>Tipo Hab.</th>
                    <th>Modalidad</th>
                    <th>Vigencia</th>
                    <th>Precio</th>
                    <th>Estado</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {tarifasFiltradas.length === 0 ? (
                    <tr><td colSpan={6} style={{ color: 'var(--texto-tenue)', textAlign: 'center' }}>Sin tarifas registradas para esta selección</td></tr>
                  ) : tarifasFiltradas.map((ta) => (
                    <tr key={ta.tarifaId}>
                      <td><strong>{ta.tipoNombre}</strong></td>
                      <td>{ta.modalidad === 'HORAS' ? `${ta.cantidadHoras} horas` : 'Por Noche'}</td>
                      <td>
                        {ta.fechaInicio
                          ? `${formatearFecha(ta.fechaInicio)} - ${formatearFecha(ta.fechaFin)}`
                          : 'Permanente'}
                      </td>
                      <td className="numeros-tabulares"><strong>{formatearMoneda(ta.precio)}</strong></td>
                      <td><span className={`insignia ${ta.activo ? 'insignia-exito' : 'insignia-neutro'}`}>{ta.activo ? 'ACTIVA' : 'INACTIVA'}</span></td>
                      <td>
                        {esAdmin && (
                          <div style={{ display: 'flex', gap: 5 }}>
                            <button
                              type="button"
                              className="boton boton-secundario boton-pequeno"
                              onClick={() => setModalTarifa({
                                ...ta,
                                fechaInicio: ta.fechaInicio ? ta.fechaInicio.slice(0, 10) : '',
                                fechaFin: ta.fechaFin ? ta.fechaFin.slice(0, 10) : ''
                              })}
                            >
                              <Edit2 size={13} />
                            </button>
                            <button type="button" className="boton boton-secundario boton-pequeno" title="Eliminar tarifa" onClick={() => eliminarTarifa(ta)}>
                              <Trash2 size={13} />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 1. Modal Habitación (datos a la izquierda + gestión de tarifas del tipo al costado) */}
      <ModalBase
        abierto={!!modalHab}
        titulo={modalHab?.habitacionId ? `Editar Habitación ${modalHab.numero}` : 'Nueva Habitación'}
        alCerrar={() => setModalHab(null)}
        grande
      >
        {modalHab && (
          <form onSubmit={guardarHabitacion}>
            <div className="grilla-2" style={{ alignItems: 'start', gap: 20 }}>
              {/* Columna izquierda: Datos de la habitación */}
              <div>
                <div className="fila-formulario">
                  <div className="campo-grupo">
                    <label className="campo-etiqueta">Número</label>
                    <input className="campo-entrada" placeholder="Ej. 101, 204-A" value={modalHab.numero} onChange={(e) => setModalHab({ ...modalHab, numero: e.target.value })} required />
                  </div>
                  <div className="campo-grupo">
                    <label className="campo-etiqueta">Piso</label>
                    <input type="number" className="campo-entrada" value={modalHab.piso} onChange={(e) => setModalHab({ ...modalHab, piso: Number(e.target.value) })} required />
                  </div>
                </div>

                <div className="campo-grupo">
                  <label className="campo-etiqueta">Tipo de Habitación</label>
                  <select
                    className="campo-seleccion"
                    value={modalHab.tipoHabitacionId}
                    onChange={(e) => setModalHab({ ...modalHab, tipoHabitacionId: Number(e.target.value) })}
                    required
                  >
                    {tipos.length === 0 ? (
                      <option value="">Sin tipos registrados — créalos en Catálogo y Tipos</option>
                    ) : (
                      tipos.map((t) => (
                        <option key={t.tipoHabitacionId} value={t.tipoHabitacionId}>
                          {t.nombre}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="campo-grupo">
                  <label className="campo-etiqueta">Notas</label>
                  <input className="campo-entrada" placeholder="Ej. Vista exterior, cama King" value={modalHab.notas || ''} onChange={(e) => setModalHab({ ...modalHab, notas: e.target.value })} />
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 8, fontSize: 13 }}>
                  <input type="checkbox" checked={modalHab.activo} onChange={(e) => setModalHab({ ...modalHab, activo: e.target.checked })} />
                  Habitación activa
                </label>
              </div>

              {/* Columna derecha: Tarifas registradas del tipo seleccionado */}
              <div style={{ padding: 14, background: 'var(--fondo-sutil)', borderRadius: 10, border: '1px solid var(--borde-suave)' }}>
                <div style={{ marginBottom: 10 }}>
                  <div style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--texto-principal)' }}>
                    Tarifas registradas {tipoSeleccionadoHab ? `— ${tipoSeleccionadoHab.nombre}` : ''}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--texto-tenue)' }}>
                    Precios disponibles para este tipo de habitación
                  </div>
                </div>

                {!tipoSeleccionadoHab ? (
                  <div style={{ fontSize: 12.5, color: 'var(--texto-tenue)', textAlign: 'center', padding: '18px 8px' }}>
                    Selecciona un tipo de habitación para ver sus tarifas registradas.
                  </div>
                ) : tarifasDelTipoEnHab.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: 'var(--texto-tenue)', textAlign: 'center', padding: '18px 8px', background: '#fff', borderRadius: 8, border: '1px dashed var(--borde-medio)' }}>
                    Este tipo aún no tiene tarifas registradas. Puedes crearlas en la pestaña Tarifas y Modalidades.
                  </div>
                ) : (
                  <div style={{ display: 'grid', gap: 7, maxHeight: 240, overflowY: 'auto' }}>
                    {tarifasDelTipoEnHab.map((ta) => (
                      <div
                        key={ta.tarifaId}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          background: '#fff',
                          padding: '8px 12px',
                          borderRadius: 8,
                          border: '1px solid var(--borde-suave)',
                          opacity: ta.activo ? 1 : 0.6
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: 13 }}>
                            {ta.modalidad === 'HORAS' ? `${ta.cantidadHoras} horas` : 'Por Noche'}
                          </div>
                          {(ta.fechaInicio || !ta.activo) && (
                            <div style={{ fontSize: 11.5, color: 'var(--texto-tenue)' }}>
                              {ta.fechaInicio ? `${formatearFecha(ta.fechaInicio)} - ${formatearFecha(ta.fechaFin)}` : ''}
                              {!ta.activo ? ' · Inactiva' : ''}
                            </div>
                          )}
                        </div>
                        <strong className="numeros-tabulares" style={{ color: 'var(--texto-principal)', flexShrink: 0 }}>
                          {formatearMoneda(ta.precio)}
                        </strong>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 18, paddingTop: 12, borderTop: '1px solid var(--borde-suave)' }}>
              <button type="button" className="boton boton-secundario" onClick={() => setModalHab(null)}>Cancelar</button>
              <button type="submit" className="boton boton-primario">Guardar Habitación</button>
            </div>
          </form>
        )}
      </ModalBase>

      {/* 2. Modal Tipo Habitación (solo datos del tipo, limpio y compacto) */}
      <ModalBase
        abierto={!!modalTipo}
        titulo={modalTipo?.tipoHabitacionId ? `Editar Tipo: ${modalTipo.nombre}` : 'Nuevo Tipo de Habitación'}
        alCerrar={() => setModalTipo(null)}
      >
        {modalTipo && (
          <form onSubmit={guardarTipo}>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Nombre del Tipo</label>
              <input
                className="campo-entrada"
                placeholder="Ej. Simple, Doble, Matrimonial, Suite"
                value={modalTipo.nombre}
                onChange={(e) => setModalTipo({ ...modalTipo, nombre: e.target.value })}
                required
              />
            </div>

            <div className="fila-formulario">
              <div className="campo-grupo">
                <label className="campo-etiqueta">Capacidad Adultos</label>
                <input type="number" min="1" className="campo-entrada" value={modalTipo.capacidadAdultos} onChange={(e) => setModalTipo({ ...modalTipo, capacidadAdultos: e.target.value })} required />
              </div>
              <div className="campo-grupo">
                <label className="campo-etiqueta">Capacidad Niños</label>
                <input type="number" min="0" className="campo-entrada" value={modalTipo.capacidadNinos} onChange={(e) => setModalTipo({ ...modalTipo, capacidadNinos: e.target.value })} required />
              </div>
            </div>

            <div className="campo-grupo">
              <label className="campo-etiqueta">Descripción</label>
              <textarea className="campo-area" rows={2} placeholder="Características principales del tipo de habitación" value={modalTipo.descripcion || ''} onChange={(e) => setModalTipo({ ...modalTipo, descripcion: e.target.value })} />
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 16, fontSize: 13 }}>
              <input type="checkbox" checked={modalTipo.activo} onChange={(e) => setModalTipo({ ...modalTipo, activo: e.target.checked })} />
              Tipo activo
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="boton boton-secundario" onClick={() => setModalTipo(null)}>Cancelar</button>
              <button type="submit" className="boton boton-primario">Guardar Tipo</button>
            </div>
          </form>
        )}
      </ModalBase>

      {/* 3. Modal Tarifa individual */}
      <ModalBase abierto={!!modalTarifa} titulo={modalTarifa?.tarifaId ? 'Editar Tarifa' : 'Nueva Tarifa'} alCerrar={() => setModalTarifa(null)}>
        {modalTarifa && (
          <form onSubmit={guardarTarifa}>
            <div className="fila-formulario">
              <div className="campo-grupo">
                <label className="campo-etiqueta">Tipo de Habitación</label>
                <select className="campo-seleccion" value={modalTarifa.tipoHabitacionId} onChange={(e) => setModalTarifa({ ...modalTarifa, tipoHabitacionId: Number(e.target.value) })}>
                  {tipos.map((t) => <option key={t.tipoHabitacionId} value={t.tipoHabitacionId}>{t.nombre}</option>)}
                </select>
              </div>
              <div className="campo-grupo">
                <label className="campo-etiqueta">Modalidad</label>
                <select className="campo-seleccion" value={modalTarifa.modalidad} onChange={(e) => setModalTarifa({ ...modalTarifa, modalidad: e.target.value })}>
                  <option value="NOCHE">NOCHE</option>
                  <option value="HORAS">HORAS</option>
                </select>
              </div>
            </div>
            <div className="fila-formulario">
              {modalTarifa.modalidad === 'HORAS' && (
                <div className="campo-grupo">
                  <label className="campo-etiqueta">Cantidad de Horas</label>
                  <input type="number" min="1" className="campo-entrada" value={modalTarifa.cantidadHoras || ''} onChange={(e) => setModalTarifa({ ...modalTarifa, cantidadHoras: Number(e.target.value) })} required />
                </div>
              )}
              <div className="campo-grupo">
                <label className="campo-etiqueta">Precio</label>
                <input type="number" step="0.01" min="0" className="campo-entrada" value={modalTarifa.precio} onChange={(e) => setModalTarifa({ ...modalTarifa, precio: e.target.value })} required />
              </div>
            </div>
            <div className="fila-formulario">
              <div className="campo-grupo">
                <label className="campo-etiqueta">Inicio Temporada (Opcional)</label>
                <input type="date" className="campo-entrada" value={modalTarifa.fechaInicio || ''} onChange={(e) => setModalTarifa({ ...modalTarifa, fechaInicio: e.target.value })} />
              </div>
              <div className="campo-grupo">
                <label className="campo-etiqueta">Fin Temporada (Opcional)</label>
                <input type="date" className="campo-entrada" value={modalTarifa.fechaFin || ''} onChange={(e) => setModalTarifa({ ...modalTarifa, fechaFin: e.target.value })} />
              </div>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 14, fontSize: 13 }}>
              <input type="checkbox" checked={modalTarifa.activo} onChange={(e) => setModalTarifa({ ...modalTarifa, activo: e.target.checked })} />
              Tarifa activa
            </label>
            <button type="submit" className="boton boton-primario">Guardar Tarifa</button>
          </form>
        )}
      </ModalBase>
    </div>
  );
}
