import React, { useEffect, useState } from 'react';
import { Plus, Search, Edit2, Power, Trash2 } from 'lucide-react';
import { api } from '../servicios/clienteApi';
import { usarNotificaciones } from '../contextos/ContextoNotificaciones';
import ModalBase from '../componentes/ModalBase';
import SelectorNacionalidad from '../componentes/SelectorNacionalidad';
import ClientesAlojadosPanel from '../componentes/ClientesAlojadosPanel';
import { formatearFecha } from '../utilidades/formato';
import './Huespedes.css';

const VACIO = {
  tipoDocumento: 'DNI',
  numeroDocumento: '',
  nombres: '',
  apellidos: '',
  nacionalidad: '',
  fechaNacimiento: '',
  telefono: '',
  email: '',
  tipoObservacion: '',
  observacion: ''
};

export default function Huespedes() {
  const [huespedes, setHuespedes] = useState([]);
  const [buscar, setBuscar] = useState('');
  const [modal, setModal] = useState(null);
  const [pestana, setPestana] = useState('directorio');
  const { exito, error } = usarNotificaciones();

  const cargar = async (termino = '') => {
    try {
      const datos = await api.obtener(`/huespedes?buscar=${encodeURIComponent(termino)}`);
      setHuespedes(datos);
    } catch (err) {
      error(err.message);
    }
  };

  useEffect(() => {
    cargar();
  }, []);

  const guardar = async (e) => {
    e.preventDefault();
    try {
      const cuerpo = { ...modal, fechaNacimiento: modal.fechaNacimiento || null };
      if (modal.huespedId) {
        await api.actualizar(`/huespedes/${modal.huespedId}`, cuerpo);
        exito('Datos del huésped actualizados.');
      } else {
        await api.enviar('/huespedes', cuerpo);
        exito('Huésped registrado correctamente.');
      }
      setModal(null);
      cargar(buscar);
    } catch (err) {
      error(err.message);
    }
  };

  const cambiarEstado = async (huesped) => {
    const accion = huesped.activo ? 'desactivar' : 'activar';
    if (!window.confirm(`¿Deseas ${accion} a ${huesped.nombres} ${huesped.apellidos}?`)) return;
    try {
      await api.parcial(`/huespedes/${huesped.huespedId}/estado`, {});
      exito(huesped.activo ? 'Huésped desactivado.' : 'Huésped activado.');
      cargar(buscar);
    } catch (err) {
      error(err.message);
    }
  };

  const eliminar = async (huesped) => {
    if (!window.confirm(`¿Eliminar a ${huesped.nombres} ${huesped.apellidos}? Si tiene reservas o estadías, puedes desactivarlo.`)) return;
    try {
      await api.eliminar(`/huespedes/${huesped.huespedId}`);
      exito('Huésped eliminado correctamente.');
      cargar(buscar);
    } catch (err) {
      error(err.message);
    }
  };

  return (
    <div>
      <div className="barra-pestanas">
        <button
          type="button"
          className={`pestana ${pestana === 'directorio' ? 'activa' : ''}`}
          onClick={() => setPestana('directorio')}
        >
          Directorio de Clientes ({huespedes.length})
        </button>
        <button
          type="button"
          className={`pestana ${pestana === 'alojados' ? 'activa' : ''}`}
          onClick={() => setPestana('alojados')}
        >
          Clientes Alojados
        </button>
      </div>

      {pestana === 'alojados' ? (
        <ClientesAlojadosPanel />
      ) : (
      <div className="tarjeta">
      <div className="tarjeta-encabezado">
        <h3 className="tarjeta-titulo">Directorio de Huéspedes</h3>
        <button type="button" className="boton boton-primario" onClick={() => setModal({ ...VACIO })}>
          <Plus size={15} /> Nuevo Huésped
        </button>
      </div>

      <form
        className="barra-filtros"
        onSubmit={(e) => {
          e.preventDefault();
          cargar(buscar);
        }}
      >
        <div className="campo-grupo" style={{ marginBottom: 0, flex: '1 1 260px', maxWidth: 380 }}>
          <input
            className="campo-entrada"
            placeholder="Buscar por DNI, pasaporte, nombres o apellidos..."
            value={buscar}
            onChange={(e) => setBuscar(e.target.value)}
          />
        </div>
        <button type="submit" className="boton boton-secundario">
          <Search size={15} /> Buscar
        </button>
      </form>

      <div className="contenedor-tabla">
        <table className="tabla-datos">
          <thead>
            <tr>
              <th>Documento</th>
              <th>Nombres y Apellidos</th>
              <th>Nacionalidad</th>
              <th>Teléfono</th>
              <th>Email</th>
              <th>Registro</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {huespedes.map((h) => (
              <tr key={h.huespedId} style={h.activo === false ? { opacity: 0.6 } : undefined}>
                <td><strong>{h.tipoDocumento}</strong> {h.numeroDocumento}</td>
                <td>
                  <div>{h.nombres} {h.apellidos}</div>
                  {h.observacion && (
                    <span
                      className={`insignia ${h.tipoObservacion === 'MALA' ? 'insignia-peligro' : h.tipoObservacion === 'BUENA' ? 'insignia-exito' : 'insignia-advertencia'}`}
                      style={{ marginTop: 3 }}
                      title={h.observacion}
                    >
                      {h.tipoObservacion === 'MALA' ? 'Advertencia' : h.tipoObservacion === 'BUENA' ? 'Buena' : 'Nota'}
                    </span>
                  )}
                </td>
                <td>{h.nacionalidad || '-'}</td>
                <td>{h.telefono || '-'}</td>
                <td>{h.email || '-'}</td>
                <td>{formatearFecha(h.fechaRegistro)}</td>
                <td>
                  <span className={`insignia ${h.activo === false ? 'insignia-peligro' : 'insignia-exito'}`}>
                    {h.activo === false ? 'INACTIVO' : 'ACTIVO'}
                  </span>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="boton boton-secundario boton-pequeno"
                      title="Editar huésped"
                      onClick={() => setModal({
                        ...h,
                        fechaNacimiento: h.fechaNacimiento ? h.fechaNacimiento.slice(0, 10) : ''
                      })}
                    >
                      <Edit2 size={13} />
                    </button>
                    <button
                      type="button"
                      className="boton boton-secundario boton-pequeno"
                      title={h.activo === false ? 'Activar huésped' : 'Desactivar huésped'}
                      onClick={() => cambiarEstado(h)}
                    >
                      <Power size={13} />
                    </button>
                    <button
                      type="button"
                      className="boton boton-secundario boton-pequeno"
                      title="Eliminar huésped"
                      onClick={() => eliminar(h)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ModalBase abierto={!!modal} titulo={modal?.huespedId ? 'Editar Huésped' : 'Registrar Huésped'} alCerrar={() => setModal(null)}>
        {modal && (
          <form onSubmit={guardar}>
            <div className="fila-formulario">
              <div className="campo-grupo">
                <label className="campo-etiqueta">Tipo Documento</label>
                <select className="campo-seleccion" value={modal.tipoDocumento} onChange={(e) => setModal({ ...modal, tipoDocumento: e.target.value })}>
                  <option value="DNI">DNI</option>
                  <option value="PASAPORTE">PASAPORTE</option>
                  <option value="CE">CE</option>
                </select>
              </div>
              <div className="campo-grupo">
                <label className="campo-etiqueta">Número Documento</label>
                <input className="campo-entrada" value={modal.numeroDocumento} onChange={(e) => setModal({ ...modal, numeroDocumento: e.target.value })} required />
              </div>
            </div>

            <div className="fila-formulario">
              <div className="campo-grupo">
                <label className="campo-etiqueta">Nombres</label>
                <input className="campo-entrada" value={modal.nombres} onChange={(e) => setModal({ ...modal, nombres: e.target.value })} required />
              </div>
              <div className="campo-grupo">
                <label className="campo-etiqueta">Apellidos</label>
                <input className="campo-entrada" value={modal.apellidos} onChange={(e) => setModal({ ...modal, apellidos: e.target.value })} required />
              </div>
            </div>

            <div className="fila-formulario">
              <div className="campo-grupo">
                <label className="campo-etiqueta">Nacionalidad</label>
                <SelectorNacionalidad
                  valor={modal.nacionalidad || ''}
                  alCambiar={(nacionalidad) => setModal({ ...modal, nacionalidad })}
                />
              </div>
              <div className="campo-grupo">
                <label className="campo-etiqueta">Fecha de Nacimiento</label>
                <input type="date" className="campo-entrada" value={modal.fechaNacimiento || ''} onChange={(e) => setModal({ ...modal, fechaNacimiento: e.target.value })} />
              </div>
            </div>

            <div className="fila-formulario">
              <div className="campo-grupo">
                <label className="campo-etiqueta">Teléfono</label>
                <input className="campo-entrada" value={modal.telefono || ''} onChange={(e) => setModal({ ...modal, telefono: e.target.value })} />
              </div>
              <div className="campo-grupo">
                <label className="campo-etiqueta">Email</label>
                <input type="email" className="campo-entrada" value={modal.email || ''} onChange={(e) => setModal({ ...modal, email: e.target.value })} />
              </div>
            </div>

            <div className="campo-grupo">
              <label className="campo-etiqueta">Tipo de observación</label>
              <select
                className="campo-seleccion"
                value={modal.tipoObservacion || ''}
                onChange={(e) => setModal({ ...modal, tipoObservacion: e.target.value })}
              >
                <option value="">Sin observación</option>
                <option value="BUENA">Buena</option>
                <option value="MALA">Mala / Advertencia</option>
                <option value="NEUTRAL">Nota general</option>
              </select>
            </div>

            <div className="campo-grupo">
              <label className="campo-etiqueta">Observación del huésped</label>
              <textarea
                className="campo-entrada"
                rows={2}
                maxLength={500}
                placeholder="Notas buenas o advertencias visibles al hospedarlo nuevamente..."
                value={modal.observacion || ''}
                onChange={(e) => setModal({ ...modal, observacion: e.target.value })}
              />
            </div>

            <button type="submit" className="boton boton-primario">Guardar Huésped</button>
          </form>
        )}
      </ModalBase>
      </div>
      )}
    </div>
  );
}
