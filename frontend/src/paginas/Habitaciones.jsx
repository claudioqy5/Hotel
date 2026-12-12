import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, BedDouble } from 'lucide-react';
import { api } from '../servicios/clienteApi';
import { usarAutenticacion } from '../contextos/ContextoAutenticacion';
import { usarNotificaciones } from '../contextos/ContextoNotificaciones';
import InsigniaEstado from '../componentes/InsigniaEstado';
import ModalBase from '../componentes/ModalBase';
import { formatearFecha, formatearMoneda } from '../utilidades/formato';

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

  const [modalTipo, setModalTipo] = useState(null);
  const [modalHab, setModalHab] = useState(null);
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

  const abrirNuevoTipo = () => {
    setModalTipo({
      nombre: '',
      descripcion: '',
      capacidadAdultos: 2,
      capacidadNinos: 0,
      precioBaseNoche: 150,
      activo: true,
      bloquesIniciales: [
        { horas: 4, activo: false, precio: '' },
        { horas: 12, activo: false, precio: '' },
        { horas: 24, activo: false, precio: '' }
      ]
    });
  };

  const abrirNuevaHabitacion = () => {
    if (tipos.length === 0) {
      error('Primero debes crear al menos un Tipo de Habitación (ej. Simple, Doble, Suite).');
      abrirNuevoTipo();
      return;
    }
    setModalHab({
      tipoHabitacionId: tipos[0].tipoHabitacionId,
      numero: '',
      piso: 1,
      notas: '',
      activo: true
    });
  };

  const abrirNuevaTarifa = (tipoIdPreseleccionado = null) => {
    if (tipos.length === 0) {
      error('Primero debes crear al menos un Tipo de Habitación.');
      abrirNuevoTipo();
      return;
    }
    const idTipo = tipoIdPreseleccionado || tipos[0].tipoHabitacionId;
    const tipoObj = tipos.find((t) => t.tipoHabitacionId === idTipo);
    setModalTarifa({
      tipoHabitacionId: idTipo,
      nombre: tipoObj ? `${tipoObj.nombre} 4 horas` : 'Bloque 4 horas',
      modalidad: 'HORAS',
      cantidadHoras: 4,
      precio: 60,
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

  const guardarTipo = async (e) => {
    e.preventDefault();
    try {
      const cuerpoTipo = {
        nombre: modalTipo.nombre,
        descripcion: modalTipo.descripcion,
        capacidadAdultos: Number(modalTipo.capacidadAdultos),
        capacidadNinos: Number(modalTipo.capacidadNinos),
        precioBaseNoche: Number(modalTipo.precioBaseNoche),
        activo: modalTipo.activo
      };

      if (modalTipo.tipoHabitacionId) {
        await api.actualizar(`/tipos-habitacion/${modalTipo.tipoHabitacionId}`, cuerpoTipo);
      } else {
        const tipoCreado = await api.enviar('/tipos-habitacion', cuerpoTipo);
        const bloques = (modalTipo.bloquesIniciales || []).filter((b) => b.activo && Number(b.precio) > 0);
        for (const b of bloques) {
          await api.enviar('/tarifas', {
            tipoHabitacionId: tipoCreado.tipoHabitacionId,
            nombre: `${cuerpoTipo.nombre.trim()} ${b.horas} horas`,
            modalidad: 'HORAS',
            cantidadHoras: b.horas,
            precio: Number(b.precio),
            fechaInicio: null,
            fechaFin: null,
            activo: true
          });
        }
      }
      exito('Tipo de habitación guardado.');
      setModalTipo(null);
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
    try {
      if (modalHab.habitacionId) {
        await api.actualizar(`/habitaciones/${modalHab.habitacionId}`, modalHab);
      } else {
        await api.enviar('/habitaciones', modalHab);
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
      const payload = {
        ...modalTarifa,
        cantidadHoras: modalTarifa.modalidad === 'HORAS' ? Number(modalTarifa.cantidadHoras || 3) : null,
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
    if (!window.confirm(`¿Eliminar la tarifa "${tarifa.nombre}"?`)) return;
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
    return true;
  });

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
        <div className="barra-pestanas" style={{ marginBottom: 0 }}>
          <button type="button" className={`pestana ${pestana === 'tablero' ? 'activa' : ''}`} onClick={() => setPestana('tablero')}>
            Control en Tiempo Real
          </button>
          {esRecepcionOAdmin && (
            <>
              <button type="button" className={`pestana ${pestana === 'catalogo' ? 'activa' : ''}`} onClick={() => setPestana('catalogo')}>
                Catálogo y Tipos ({habitaciones.length})
              </button>
              <button type="button" className={`pestana ${pestana === 'tarifas' ? 'activa' : ''}`} onClick={() => setPestana('tarifas')}>
                Tarifas y Modalidades ({tarifas.length})
              </button>
            </>
          )}
        </div>

        {esAdmin && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="boton boton-secundario" onClick={abrirNuevoTipo}>
              <Plus size={15} /> Nuevo Tipo
            </button>
            <button type="button" className="boton boton-primario" onClick={abrirNuevaHabitacion}>
              <Plus size={15} /> Nueva Habitación
            </button>
            <button type="button" className="boton boton-acento" onClick={() => abrirNuevaTarifa()}>
              <Plus size={15} /> Nueva Tarifa
            </button>
          </div>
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
          </div>

          {habitaciones.length === 0 ? (
            <div className="tarjeta" style={{ textAlign: 'center', padding: '36px 20px' }}>
              <BedDouble size={36} style={{ color: 'var(--color-acento)', marginBottom: 10 }} />
              <h3 style={{ margin: '0 0 6px', color: 'var(--color-primario)' }}>No hay habitaciones registradas</h3>
              <p style={{ margin: '0 0 16px', color: 'var(--texto-tenue)' }}>
                {esAdmin
                  ? 'Crea primero al menos un Tipo de Habitación (ej. Simple, Doble, Matrimonial) y luego agrega tus habitaciones.'
                  : 'El administrador aún no ha registrado habitaciones en el sistema.'}
              </p>
              {esAdmin && (
                <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <button type="button" className="boton boton-secundario" onClick={abrirNuevoTipo}>
                    <Plus size={15} /> 1. Crear Tipo de Habitación
                  </button>
                  <button type="button" className="boton boton-primario" onClick={abrirNuevaHabitacion}>
                    <Plus size={15} /> 2. Crear Habitación
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="grilla-habitaciones">
              {habitacionesFiltradas.map((h) => (
                <div key={h.habitacionId} className={`tarjeta-habitacion estado-${h.estadoOperativo}`} style={{ opacity: h.activo ? 1 : 0.6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--color-primario)' }}>
                        Hab. {h.numero} {!h.activo && <span style={{ fontSize: 11, color: 'var(--peligro)' }}>(Inactiva)</span>}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--texto-tenue)' }}>
                        {h.tipoNombre} · Piso {h.piso}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <div style={{ fontWeight: 700, color: 'var(--color-acento)' }} className="numeros-tabulares">
                        {formatearMoneda(h.precioBaseNoche)}
                      </div>
                      {esAdmin && (
                        <button type="button" className="boton boton-secundario boton-pequeno" title="Editar habitación" onClick={() => setModalHab({ ...h })}>
                          <Edit2 size={12} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <InsigniaEstado valor={h.estadoOperativo} />
                    <InsigniaEstado valor={h.estadoLimpieza} />
                  </div>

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

                  {esRecepcionOAdmin && h.estadoOperativo !== 'OCUPADA' && (
                    <div className="campo-grupo" style={{ marginBottom: 0 }}>
                      <label className="campo-etiqueta">Estado Operativo</label>
                      <select
                        className="campo-seleccion"
                        value={h.estadoOperativo}
                        onChange={(e) => cambiarEstadoOperativo(h.habitacionId, e.target.value)}
                      >
                        <option value="DISPONIBLE">DISPONIBLE</option>
                        <option value="RESERVADA">RESERVADA</option>
                        <option value="BLOQUEADA">BLOQUEADA</option>
                      </select>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {pestana === 'catalogo' && (
        <div className="grilla-2">
          <div className="tarjeta">
            <div className="tarjeta-encabezado">
              <h3 className="tarjeta-titulo">Tipos de Habitación</h3>
              {esAdmin && (
                <button type="button" className="boton boton-primario boton-pequeno" onClick={abrirNuevoTipo}>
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
                    <th>Precio Base</th>
                    <th>Estado</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {tipos.length === 0 ? (
                    <tr><td colSpan={5} style={{ color: 'var(--texto-tenue)', textAlign: 'center' }}>Sin tipos registrados</td></tr>
                  ) : tipos.map((t) => {
                    const tarifasTipo = tarifas.filter((ta) => ta.tipoHabitacionId === t.tipoHabitacionId);
                    return (
                      <tr key={t.tipoHabitacionId}>
                        <td>
                          <strong>{t.nombre}</strong>
                          <div style={{ fontSize: 11.5, color: 'var(--texto-tenue)' }}>{t.descripcion}</div>
                          {tarifasTipo.length > 0 && (
                            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
                              {tarifasTipo.map((ta) => (
                                <span key={ta.tarifaId} className="insignia insignia-info">
                                  {ta.modalidad === 'HORAS' ? `${ta.cantidadHoras}h` : ta.nombre}: {formatearMoneda(ta.precio)}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td>{t.capacidadAdultos} Ad. / {t.capacidadNinos} Ni.</td>
                        <td className="numeros-tabulares"><strong>{formatearMoneda(t.precioBaseNoche)}</strong></td>
                        <td><span className={`insignia ${t.activo ? 'insignia-exito' : 'insignia-neutro'}`}>{t.activo ? 'ACTIVO' : 'INACTIVO'}</span></td>
                        <td>
                          {esAdmin && (
                            <div style={{ display: 'flex', gap: 5 }}>
                              <button type="button" className="boton boton-acento boton-pequeno" title="Agregar tarifa a este tipo" onClick={() => abrirNuevaTarifa(t.tipoHabitacionId)}>
                                <Plus size={13} />
                              </button>
                              <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => setModalTipo({ ...t })}>
                                <Edit2 size={13} />
                              </button>
                              <button type="button" className="boton boton-peligro boton-pequeno" onClick={() => eliminarTipo(t)}>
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
              <h3 className="tarjeta-titulo">Habitaciones Registradas</h3>
              {esAdmin && (
                <button type="button" className="boton boton-primario boton-pequeno" onClick={abrirNuevaHabitacion}>
                  <Plus size={14} /> Nueva Habitación
                </button>
              )}
            </div>
            <div className="contenedor-tabla">
              <table className="tabla-datos">
                <thead>
                  <tr>
                    <th>Número</th>
                    <th>Tipo</th>
                    <th>Piso</th>
                    <th>Estado</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {habitaciones.length === 0 ? (
                    <tr><td colSpan={5} style={{ color: 'var(--texto-tenue)', textAlign: 'center' }}>Sin habitaciones registradas</td></tr>
                  ) : habitaciones.map((h) => (
                    <tr key={h.habitacionId}>
                      <td>
                        <strong>{h.numero}</strong>
                        {!h.activo && <div style={{ fontSize: 11, color: 'var(--peligro)' }}>Inactiva</div>}
                      </td>
                      <td>{h.tipoNombre}</td>
                      <td>Piso {h.piso}</td>
                      <td><InsigniaEstado valor={h.estadoOperativo} /></td>
                      <td>
                        {esAdmin && (
                          <div style={{ display: 'flex', gap: 5 }}>
                            <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => setModalHab({ ...h })}>
                              <Edit2 size={13} />
                            </button>
                            <button type="button" className="boton boton-peligro boton-pequeno" onClick={() => eliminarHabitacion(h)}>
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

      {pestana === 'tarifas' && (
        <div className="tarjeta">
          <div className="tarjeta-encabezado">
            <h3 className="tarjeta-titulo">Tarifas por Noche, Temporada y Bloques de Horas</h3>
            {esAdmin && (
              <button type="button" className="boton boton-primario boton-pequeno" onClick={() => abrirNuevaTarifa()}>
                <Plus size={14} /> Nueva Tarifa
              </button>
            )}
          </div>
          <div className="contenedor-tabla">
            <table className="tabla-datos">
              <thead>
                <tr>
                  <th>Nombre Tarifa</th>
                  <th>Tipo Hab.</th>
                  <th>Modalidad</th>
                  <th>Vigencia</th>
                  <th>Precio</th>
                  <th>Estado</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {tarifas.length === 0 ? (
                  <tr><td colSpan={7} style={{ color: 'var(--texto-tenue)', textAlign: 'center' }}>Sin tarifas registradas</td></tr>
                ) : tarifas.map((ta) => (
                  <tr key={ta.tarifaId}>
                    <td><strong>{ta.nombre}</strong></td>
                    <td>{ta.tipoNombre}</td>
                    <td>{ta.modalidad === 'HORAS' ? `${ta.cantidadHoras} horas` : 'Por Noche'}</td>
                    <td>{ta.fechaInicio ? `${formatearFecha(ta.fechaInicio)} - ${formatearFecha(ta.fechaFin)}` : 'Permanente'}</td>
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
                          <button type="button" className="boton boton-peligro boton-pequeno" onClick={() => eliminarTarifa(ta)}>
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
      )}

      {/* Modal Tipo Habitación */}
      <ModalBase abierto={!!modalTipo} titulo={modalTipo?.tipoHabitacionId ? 'Editar Tipo' : 'Nuevo Tipo de Habitación'} alCerrar={() => setModalTipo(null)}>
        {modalTipo && (
          <form onSubmit={guardarTipo}>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Nombre</label>
              <input className="campo-entrada" placeholder="Ej. Simple, Doble, Matrimonial, Suite" value={modalTipo.nombre} onChange={(e) => setModalTipo({ ...modalTipo, nombre: e.target.value })} required />
            </div>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Descripción</label>
              <textarea className="campo-area" rows={2} value={modalTipo.descripcion || ''} onChange={(e) => setModalTipo({ ...modalTipo, descripcion: e.target.value })} />
            </div>
            <div className="fila-formulario">
              <div className="campo-grupo">
                <label className="campo-etiqueta">Capacidad Adultos</label>
                <input type="number" min="1" className="campo-entrada" value={modalTipo.capacidadAdultos} onChange={(e) => setModalTipo({ ...modalTipo, capacidadAdultos: Number(e.target.value) })} required />
              </div>
              <div className="campo-grupo">
                <label className="campo-etiqueta">Capacidad Niños</label>
                <input type="number" min="0" className="campo-entrada" value={modalTipo.capacidadNinos} onChange={(e) => setModalTipo({ ...modalTipo, capacidadNinos: Number(e.target.value) })} required />
              </div>
              <div className="campo-grupo">
                <label className="campo-etiqueta">Precio Base Noche</label>
                <input type="number" step="0.01" min="0" className="campo-entrada" value={modalTipo.precioBaseNoche} onChange={(e) => setModalTipo({ ...modalTipo, precioBaseNoche: Number(e.target.value) })} required />
              </div>
            </div>
            {!modalTipo.tipoHabitacionId && modalTipo.bloquesIniciales && (
              <div style={{ padding: 10, background: 'var(--fondo-sutil)', borderRadius: 8, border: '1px solid var(--borde-suave)', marginBottom: 12 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-primario)', marginBottom: 8 }}>
                  Tarifas rápidas por bloques de horas (opcional)
                </div>
                {modalTipo.bloquesIniciales.map((b, idx) => (
                  <div key={b.horas} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, width: 110, fontSize: 13 }}>
                      <input
                        type="checkbox"
                        checked={b.activo}
                        onChange={(e) => {
                          const copia = [...modalTipo.bloquesIniciales];
                          copia[idx] = { ...copia[idx], activo: e.target.checked };
                          setModalTipo({ ...modalTipo, bloquesIniciales: copia });
                        }}
                      />
                      {b.horas} horas
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder={`Precio ${b.horas}h`}
                      className="campo-entrada"
                      style={{ maxWidth: 150, padding: '5px 8px' }}
                      disabled={!b.activo}
                      value={b.precio}
                      onChange={(e) => {
                        const copia = [...modalTipo.bloquesIniciales];
                        copia[idx] = { ...copia[idx], precio: e.target.value };
                        setModalTipo({ ...modalTipo, bloquesIniciales: copia });
                      }}
                    />
                  </div>
                ))}
              </div>
            )}
            <label style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 14, fontSize: 13 }}>
              <input type="checkbox" checked={modalTipo.activo} onChange={(e) => setModalTipo({ ...modalTipo, activo: e.target.checked })} />
              Tipo activo
            </label>
            <button type="submit" className="boton boton-primario">Guardar Tipo</button>
          </form>
        )}
      </ModalBase>

      {/* Modal Habitación */}
      <ModalBase abierto={!!modalHab} titulo={modalHab?.habitacionId ? 'Editar Habitación' : 'Nueva Habitación'} alCerrar={() => setModalHab(null)}>
        {modalHab && (
          <form onSubmit={guardarHabitacion}>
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
              <select className="campo-seleccion" value={modalHab.tipoHabitacionId} onChange={(e) => setModalHab({ ...modalHab, tipoHabitacionId: Number(e.target.value) })} required>
                {tipos.map((t) => <option key={t.tipoHabitacionId} value={t.tipoHabitacionId}>{t.nombre} ({formatearMoneda(t.precioBaseNoche)})</option>)}
              </select>
            </div>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Notas</label>
              <input className="campo-entrada" value={modalHab.notas || ''} onChange={(e) => setModalHab({ ...modalHab, notas: e.target.value })} />
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 14, fontSize: 13 }}>
              <input type="checkbox" checked={modalHab.activo} onChange={(e) => setModalHab({ ...modalHab, activo: e.target.checked })} />
              Habitación activa
            </label>
            <button type="submit" className="boton boton-primario">Guardar Habitación</button>
          </form>
        )}
      </ModalBase>

      {/* Modal Tarifa */}
      <ModalBase abierto={!!modalTarifa} titulo={modalTarifa?.tarifaId ? 'Editar Tarifa' : 'Nueva Tarifa'} alCerrar={() => setModalTarifa(null)}>
        {modalTarifa && (
          <form onSubmit={guardarTarifa}>
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--texto-tenue)', marginBottom: 6 }}>Plantilla rápida:</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {[4, 12, 24].map((hrs) => (
                  <button
                    key={hrs}
                    type="button"
                    className="boton boton-secundario boton-pequeno"
                    onClick={() => {
                      const tObj = tipos.find((t) => t.tipoHabitacionId === Number(modalTarifa.tipoHabitacionId));
                      setModalTarifa({
                        ...modalTarifa,
                        nombre: `${tObj ? tObj.nombre + ' ' : ''}${hrs} horas`,
                        modalidad: 'HORAS',
                        cantidadHoras: hrs
                      });
                    }}
                  >
                    Bloque {hrs}h
                  </button>
                ))}
                <button
                  type="button"
                  className="boton boton-secundario boton-pequeno"
                  onClick={() => {
                    const tObj = tipos.find((t) => t.tipoHabitacionId === Number(modalTarifa.tipoHabitacionId));
                    setModalTarifa({
                      ...modalTarifa,
                      nombre: `${tObj ? tObj.nombre + ' ' : ''}Temporada / Noche`,
                      modalidad: 'NOCHE',
                      cantidadHoras: null
                    });
                  }}
                >
                  Por Noche
                </button>
              </div>
            </div>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Nombre de la Tarifa</label>
              <input className="campo-entrada" value={modalTarifa.nombre} onChange={(e) => setModalTarifa({ ...modalTarifa, nombre: e.target.value })} required />
            </div>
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
                  <input type="number" min="1" className="campo-entrada" value={modalTarifa.cantidadHoras || 3} onChange={(e) => setModalTarifa({ ...modalTarifa, cantidadHoras: Number(e.target.value) })} required />
                </div>
              )}
              <div className="campo-grupo">
                <label className="campo-etiqueta">Precio</label>
                <input type="number" step="0.01" min="0" className="campo-entrada" value={modalTarifa.precio} onChange={(e) => setModalTarifa({ ...modalTarifa, precio: Number(e.target.value) })} required />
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
