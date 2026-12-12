import React, { useEffect, useState } from 'react';
import { Wrench, ClipboardList, PackageSearch, Plus, Check } from 'lucide-react';
import { api } from '../servicios/clienteApi';
import { usarAutenticacion } from '../contextos/ContextoAutenticacion';
import { usarNotificaciones } from '../contextos/ContextoNotificaciones';
import InsigniaEstado from '../componentes/InsigniaEstado';
import ModalBase from '../componentes/ModalBase';
import { formatearFechaHora } from '../utilidades/formato';

export default function OperacionInterna() {
  const { usuario } = usarAutenticacion();
  const { exito, error } = usarNotificaciones();
  const puedeGestionarObjetos = usuario?.rol === 'ADMINISTRADOR' || usuario?.rol === 'RECEPCIONISTA';
  const puedeResolverIncidencia = usuario?.rol !== 'HOUSEKEEPING';

  const [pestana, setPestana] = useState('mantenimiento');
  const [habitaciones, setHabitaciones] = useState([]);
  const [tecnicos, setTecnicos] = useState([]);
  const [incidencias, setIncidencias] = useState([]);
  const [bitacora, setBitacora] = useState([]);
  const [objetos, setObjetos] = useState([]);

  const [modalIncidencia, setModalIncidencia] = useState(null);
  const [modalBitacora, setModalBitacora] = useState(null);
  const [modalObjeto, setModalObjeto] = useState(null);

  const cargar = async () => {
    try {
      const [habs, tecs, incs, bits, objs] = await Promise.all([
        api.obtener('/habitaciones'),
        api.obtener('/usuarios/tecnicos'),
        api.obtener('/mantenimiento'),
        api.obtener('/bitacora'),
        api.obtener('/objetos-perdidos')
      ]);
      setHabitaciones(habs);
      setTecnicos(tecs);
      setIncidencias(incs);
      setBitacora(bits);
      setObjetos(objs);
    } catch (err) {
      error(err.message);
    }
  };

  useEffect(() => {
    cargar();
  }, []);

  const crearIncidencia = async (e) => {
    e.preventDefault();
    try {
      await api.enviar('/mantenimiento', {
        habitacionId: Number(modalIncidencia.habitacionId),
        usuarioAsignadoId: modalIncidencia.usuarioAsignadoId ? Number(modalIncidencia.usuarioAsignadoId) : null,
        descripcion: modalIncidencia.descripcion,
        prioridad: modalIncidencia.prioridad,
        bloqueaHabitacion: modalIncidencia.bloqueaHabitacion
      });
      exito('Incidencia reportada.');
      setModalIncidencia(null);
      cargar();
    } catch (err) {
      error(err.message);
    }
  };

  const cambiarIncidencia = async (id, cuerpo) => {
    try {
      await api.parcial(`/mantenimiento/${id}`, cuerpo);
      exito('Incidencia actualizada.');
      cargar();
    } catch (err) {
      error(err.message);
    }
  };

  const crearBitacora = async (e) => {
    e.preventDefault();
    try {
      await api.enviar('/bitacora', {
        habitacionId: modalBitacora.habitacionId ? Number(modalBitacora.habitacionId) : null,
        mensaje: modalBitacora.mensaje,
        esPendiente: modalBitacora.esPendiente
      });
      exito('Aviso guardado en bitácora.');
      setModalBitacora(null);
      cargar();
    } catch (err) {
      error(err.message);
    }
  };

  const resolverBitacora = async (id) => {
    try {
      await api.parcial(`/bitacora/${id}/resolver`, {});
      exito('Pendiente marcado como resuelto.');
      cargar();
    } catch (err) {
      error(err.message);
    }
  };

  const crearObjeto = async (e) => {
    e.preventDefault();
    try {
      await api.enviar('/objetos-perdidos', {
        habitacionId: modalObjeto.habitacionId ? Number(modalObjeto.habitacionId) : null,
        huespedId: null,
        descripcion: modalObjeto.descripcion,
        lugarHallazgo: modalObjeto.lugarHallazgo
      });
      exito('Objeto perdido registrado.');
      setModalObjeto(null);
      cargar();
    } catch (err) {
      error(err.message);
    }
  };

  const cambiarEstadoObjeto = async (id, estado) => {
    try {
      await api.parcial(`/objetos-perdidos/${id}/estado`, { estado });
      exito('Estado del objeto actualizado.');
      cargar();
    } catch (err) {
      error(err.message);
    }
  };

  return (
    <div>
      <div className="barra-pestanas">
        <button type="button" className={`pestana ${pestana === 'mantenimiento' ? 'activa' : ''}`} onClick={() => setPestana('mantenimiento')}>
          <Wrench size={14} style={{ marginRight: 6 }} /> Incidencias de Mantenimiento
        </button>
        <button type="button" className={`pestana ${pestana === 'bitacora' ? 'activa' : ''}`} onClick={() => setPestana('bitacora')}>
          <ClipboardList size={14} style={{ marginRight: 6 }} /> Bitácora entre Turnos
        </button>
        <button type="button" className={`pestana ${pestana === 'objetos' ? 'activa' : ''}`} onClick={() => setPestana('objetos')}>
          <PackageSearch size={14} style={{ marginRight: 6 }} /> Objetos Perdidos
        </button>
      </div>

      {pestana === 'mantenimiento' && (
        <div className="tarjeta">
          <div className="tarjeta-encabezado">
            <h3 className="tarjeta-titulo">Reportes de Averías y Mantenimiento</h3>
            <button
              type="button"
              className="boton boton-primario"
              onClick={() => setModalIncidencia({
                habitacionId: habitaciones[0]?.habitacionId || '',
                usuarioAsignadoId: '',
                descripcion: '',
                prioridad: 'MEDIA',
                bloqueaHabitacion: false
              })}
            >
              <Plus size={15} /> Reportar Avería
            </button>
          </div>
          <div className="contenedor-tabla">
            <table className="tabla-datos">
              <thead>
                <tr>
                  <th>Hab.</th>
                  <th>Descripción</th>
                  <th>Prioridad</th>
                  <th>Bloquea</th>
                  <th>Técnico</th>
                  <th>Estado</th>
                  <th>Fecha</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {incidencias.map((inc) => (
                  <tr key={inc.incidenciaId}>
                    <td><strong>Hab. {inc.habitacionNumero}</strong></td>
                    <td>
                      {inc.descripcion}
                      <div style={{ fontSize: 11, color: 'var(--texto-tenue)' }}>Reportó: {inc.reporta}</div>
                    </td>
                    <td><InsigniaEstado valor={inc.prioridad} /></td>
                    <td>{inc.bloqueaHabitacion ? <span className="insignia insignia-peligro">SÍ</span> : 'No'}</td>
                    <td>
                      {puedeResolverIncidencia && inc.estado !== 'RESUELTA' ? (
                        <select
                          className="campo-seleccion"
                          style={{ padding: '4px 6px', fontSize: 12 }}
                          value={inc.usuarioAsignadoId || ''}
                          onChange={(e) => cambiarIncidencia(inc.incidenciaId, { usuarioAsignadoId: Number(e.target.value) })}
                        >
                          <option value="">Sin asignar</option>
                          {tecnicos.map((t) => <option key={t.usuarioId} value={t.usuarioId}>{t.nombre}</option>)}
                        </select>
                      ) : (inc.asignado || '-')}
                    </td>
                    <td><InsigniaEstado valor={inc.estado} /></td>
                    <td>{formatearFechaHora(inc.fechaReporte)}</td>
                    <td>
                      {puedeResolverIncidencia && inc.estado !== 'RESUELTA' && (
                        <div style={{ display: 'flex', gap: 5 }}>
                          {inc.estado === 'ABIERTA' && (
                            <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => cambiarIncidencia(inc.incidenciaId, { estado: 'EN_PROCESO' })}>
                              Atender
                            </button>
                          )}
                          <button type="button" className="boton boton-exito boton-pequeno" onClick={() => cambiarIncidencia(inc.incidenciaId, { estado: 'RESUELTA' })}>
                            Resolver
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

      {pestana === 'bitacora' && (
        <div className="tarjeta">
          <div className="tarjeta-encabezado">
            <h3 className="tarjeta-titulo">Bitácora y Relevos entre Turnos</h3>
            <button
              type="button"
              className="boton boton-primario"
              onClick={() => setModalBitacora({ habitacionId: '', mensaje: '', esPendiente: true })}
            >
              <Plus size={15} /> Nuevo Aviso
            </button>
          </div>
          <div className="contenedor-tabla">
            <table className="tabla-datos">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Usuario</th>
                  <th>Habitación</th>
                  <th>Mensaje</th>
                  <th>Estado</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {bitacora.map((b) => (
                  <tr key={b.bitacoraId}>
                    <td>{formatearFechaHora(b.fechaRegistro)}</td>
                    <td>{b.usuario}</td>
                    <td>{b.habitacionNumero ? `Hab. ${b.habitacionNumero}` : 'General'}</td>
                    <td>{b.mensaje}</td>
                    <td>
                      {b.resuelto ? (
                        <span className="insignia insignia-exito">RESUELTO</span>
                      ) : (
                        <span className="insignia insignia-advertencia">PENDIENTE</span>
                      )}
                    </td>
                    <td>
                      {!b.resuelto && (
                        <button type="button" className="boton boton-exito boton-pequeno" onClick={() => resolverBitacora(b.bitacoraId)}>
                          <Check size={13} /> Resolver
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {pestana === 'objetos' && (
        <div className="tarjeta">
          <div className="tarjeta-encabezado">
            <h3 className="tarjeta-titulo">Registro de Objetos Perdidos</h3>
            <button
              type="button"
              className="boton boton-primario"
              onClick={() => setModalObjeto({ habitacionId: '', descripcion: '', lugarHallazgo: '' })}
            >
              <Plus size={15} /> Registrar Hallazgo
            </button>
          </div>
          <div className="contenedor-tabla">
            <table className="tabla-datos">
              <thead>
                <tr>
                  <th>Hallazgo</th>
                  <th>Descripción</th>
                  <th>Lugar / Hab.</th>
                  <th>Reportó</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {objetos.map((o) => (
                  <tr key={o.objetoId}>
                    <td>{formatearFechaHora(o.fechaHallazgo)}</td>
                    <td><strong>{o.descripcion}</strong></td>
                    <td>{o.habitacionNumero ? `Hab. ${o.habitacionNumero}` : ''} {o.lugarHallazgo || ''}</td>
                    <td>{o.usuarioRegistro}</td>
                    <td><InsigniaEstado valor={o.estado} /></td>
                    <td>
                      {puedeGestionarObjetos && o.estado === 'EN_CUSTODIA' && (
                        <div style={{ display: 'flex', gap: 5 }}>
                          <button type="button" className="boton boton-exito boton-pequeno" onClick={() => cambiarEstadoObjeto(o.objetoId, 'DEVUELTO')}>
                            Devuelto
                          </button>
                          <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => cambiarEstadoObjeto(o.objetoId, 'DESCARTADO')}>
                            Descartar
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

      <ModalBase abierto={!!modalIncidencia} titulo="Reportar Incidencia de Mantenimiento" alCerrar={() => setModalIncidencia(null)}>
        {modalIncidencia && (
          <form onSubmit={crearIncidencia}>
            <div className="fila-formulario">
              <div className="campo-grupo">
                <label className="campo-etiqueta">Habitación</label>
                <select className="campo-seleccion" value={modalIncidencia.habitacionId} onChange={(e) => setModalIncidencia({ ...modalIncidencia, habitacionId: e.target.value })}>
                  {habitaciones.map((h) => <option key={h.habitacionId} value={h.habitacionId}>Hab. {h.numero}</option>)}
                </select>
              </div>
              <div className="campo-grupo">
                <label className="campo-etiqueta">Prioridad</label>
                <select className="campo-seleccion" value={modalIncidencia.prioridad} onChange={(e) => setModalIncidencia({ ...modalIncidencia, prioridad: e.target.value })}>
                  <option value="BAJA">BAJA</option>
                  <option value="MEDIA">MEDIA</option>
                  <option value="ALTA">ALTA</option>
                  <option value="URGENTE">URGENTE</option>
                </select>
              </div>
            </div>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Asignar a Técnico (Opcional)</label>
              <select className="campo-seleccion" value={modalIncidencia.usuarioAsignadoId} onChange={(e) => setModalIncidencia({ ...modalIncidencia, usuarioAsignadoId: e.target.value })}>
                <option value="">Sin asignar</option>
                {tecnicos.map((t) => <option key={t.usuarioId} value={t.usuarioId}>{t.nombre}</option>)}
              </select>
            </div>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Descripción del Problema</label>
              <textarea className="campo-area" rows={3} value={modalIncidencia.descripcion} onChange={(e) => setModalIncidencia({ ...modalIncidencia, descripcion: e.target.value })} required />
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 14, fontSize: 13 }}>
              <input type="checkbox" checked={modalIncidencia.bloqueaHabitacion} onChange={(e) => setModalIncidencia({ ...modalIncidencia, bloqueaHabitacion: e.target.checked })} />
              Bloquear habitación en el rack hasta resolver la avería
            </label>
            <button type="submit" className="boton boton-primario">Registrar Incidencia</button>
          </form>
        )}
      </ModalBase>

      <ModalBase abierto={!!modalBitacora} titulo="Nuevo Aviso en Bitácora" alCerrar={() => setModalBitacora(null)}>
        {modalBitacora && (
          <form onSubmit={crearBitacora}>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Habitación Vinculada (Opcional)</label>
              <select className="campo-seleccion" value={modalBitacora.habitacionId} onChange={(e) => setModalBitacora({ ...modalBitacora, habitacionId: e.target.value })}>
                <option value="">Aviso General</option>
                {habitaciones.map((h) => <option key={h.habitacionId} value={h.habitacionId}>Hab. {h.numero}</option>)}
              </select>
            </div>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Mensaje para el siguiente turno</label>
              <textarea className="campo-area" rows={3} value={modalBitacora.mensaje} onChange={(e) => setModalBitacora({ ...modalBitacora, mensaje: e.target.value })} required />
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 14, fontSize: 13 }}>
              <input type="checkbox" checked={modalBitacora.esPendiente} onChange={(e) => setModalBitacora({ ...modalBitacora, esPendiente: e.target.checked })} />
              Marcar como pendiente por resolver
            </label>
            <button type="submit" className="boton boton-primario">Publicar en Bitácora</button>
          </form>
        )}
      </ModalBase>

      <ModalBase abierto={!!modalObjeto} titulo="Registrar Objeto Perdido" alCerrar={() => setModalObjeto(null)}>
        {modalObjeto && (
          <form onSubmit={crearObjeto}>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Habitación (Opcional)</label>
              <select className="campo-seleccion" value={modalObjeto.habitacionId} onChange={(e) => setModalObjeto({ ...modalObjeto, habitacionId: e.target.value })}>
                <option value="">Área común / Recepción</option>
                {habitaciones.map((h) => <option key={h.habitacionId} value={h.habitacionId}>Hab. {h.numero}</option>)}
              </select>
            </div>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Lugar exacto del hallazgo</label>
              <input className="campo-entrada" value={modalObjeto.lugarHallazgo} onChange={(e) => setModalObjeto({ ...modalObjeto, lugarHallazgo: e.target.value })} />
            </div>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Descripción del objeto</label>
              <textarea className="campo-area" rows={3} value={modalObjeto.descripcion} onChange={(e) => setModalObjeto({ ...modalObjeto, descripcion: e.target.value })} required />
            </div>
            <button type="submit" className="boton boton-primario">Registrar Hallazgo</button>
          </form>
        )}
      </ModalBase>
    </div>
  );
}
