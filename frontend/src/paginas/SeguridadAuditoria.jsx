import React, { useEffect, useState } from 'react';
import { Plus, Edit2, KeyRound } from 'lucide-react';
import { api } from '../servicios/clienteApi';
import { usarNotificaciones } from '../contextos/ContextoNotificaciones';
import InsigniaEstado from '../componentes/InsigniaEstado';
import ModalBase from '../componentes/ModalBase';
import { formatearFechaHora } from '../utilidades/formato';
import './SeguridadAuditoria.css';

export default function SeguridadAuditoria() {
  const { exito, error } = usarNotificaciones();

  const [pestana, setPestana] = useState('usuarios');
  const [usuarios, setUsuarios] = useState([]);
  const [logs, setLogs] = useState([]);
  const [filtroAccion, setFiltroAccion] = useState('');
  const [filtroTabla, setFiltroTabla] = useState('');

  const [modalUsuario, setModalUsuario] = useState(null);
  const [modalClave, setModalClave] = useState(null);
  const [config, setConfig] = useState({
    toleranciaMinutos: 15,
    tipoCambioUsd: 3.75,
    tipoCambioEur: 4.05,
    fechaActualizacion: null
  });
  const [guardandoConfig, setGuardandoConfig] = useState(false);

  const cargar = async () => {
    try {
      const [u, l, cfg] = await Promise.all([
        api.obtener('/usuarios'),
        api.obtener(`/auditoria?accion=${encodeURIComponent(filtroAccion)}&tabla=${encodeURIComponent(filtroTabla)}`),
        api.obtener('/configuracion').catch(() => null)
      ]);
      setUsuarios(u);
      setLogs(l);
      if (cfg) setConfig(cfg);
    } catch (err) {
      error(err.message);
    }
  };

  const guardarConfiguracion = async (e) => {
    e.preventDefault();
    setGuardandoConfig(true);
    try {
      const actualizado = await api.actualizar('/configuracion', {
        toleranciaMinutos: Number(config.toleranciaMinutos),
        tipoCambioUsd: Number(config.tipoCambioUsd),
        tipoCambioEur: Number(config.tipoCambioEur)
      });
      setConfig(actualizado);
      exito('Configuración del hotel guardada.');
    } catch (err) {
      error(err.message);
    } finally {
      setGuardandoConfig(false);
    }
  };

  useEffect(() => {
    cargar();
  }, [filtroAccion, filtroTabla]);

  const guardarUsuario = async (e) => {
    e.preventDefault();
    try {
      if (modalUsuario.usuarioId) {
        await api.actualizar(`/usuarios/${modalUsuario.usuarioId}`, modalUsuario);
        exito('Usuario actualizado.');
      } else {
        await api.enviar('/usuarios', modalUsuario);
        exito('Usuario creado.');
      }
      setModalUsuario(null);
      cargar();
    } catch (err) {
      error(err.message);
    }
  };

  const cambiarContrasena = async (e) => {
    e.preventDefault();
    try {
      await api.parcial(`/usuarios/${modalClave.usuarioId}/contrasena`, {
        nuevaContrasena: modalClave.nuevaContrasena
      });
      exito('Contraseña restablecida.');
      setModalClave(null);
    } catch (err) {
      error(err.message);
    }
  };

  return (
    <div>
      <div className="barra-pestanas">
        <button type="button" className={`pestana ${pestana === 'usuarios' ? 'activa' : ''}`} onClick={() => setPestana('usuarios')}>
          Usuarios y Roles
        </button>
        <button type="button" className={`pestana ${pestana === 'auditoria' ? 'activa' : ''}`} onClick={() => setPestana('auditoria')}>
          Historial de Cambios (Auditoría)
        </button>
        <button type="button" className={`pestana ${pestana === 'configuracion' ? 'activa' : ''}`} onClick={() => setPestana('configuracion')}>
          Configuración
        </button>
      </div>

      {pestana === 'usuarios' && (
        <div className="tarjeta">
          <div className="tarjeta-encabezado">
            <h3 className="tarjeta-titulo">Cuentas de Acceso al Sistema</h3>
            <button
              type="button"
              className="boton boton-primario"
              onClick={() => setModalUsuario({
                nombres: '',
                apellidos: '',
                username: '',
                contrasena: '',
                email: '',
                rol: 'RECEPCIONISTA',
                activo: true
              })}
            >
              <Plus size={15} /> Nuevo Usuario
            </button>
          </div>

          <div className="contenedor-tabla">
            <table className="tabla-datos">
              <thead>
                <tr>
                  <th>Usuario</th>
                  <th>Nombre Completo</th>
                  <th>Email</th>
                  <th>Rol</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {usuarios.map((u) => (
                  <tr key={u.usuarioId}>
                    <td><strong>{u.username}</strong></td>
                    <td>{u.nombres} {u.apellidos}</td>
                    <td>{u.email || '-'}</td>
                    <td><InsigniaEstado valor={u.rol === 'MANTENIMIENTO' ? 'MANTENIMIENTO_ROL' : u.rol} /></td>
                    <td>
                      <span className={`insignia ${u.activo ? 'insignia-exito' : 'insignia-peligro'}`}>
                        {u.activo ? 'ACTIVO' : 'INACTIVO'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => setModalUsuario({ ...u })}>
                          <Edit2 size={13} />
                        </button>
                        <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => setModalClave({ usuarioId: u.usuarioId, username: u.username, nuevaContrasena: '' })}>
                          <KeyRound size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {pestana === 'auditoria' && (
        <div className="tarjeta">
          <div className="barra-filtros">
            <select className="campo-seleccion" style={{ width: 170 }} value={filtroAccion} onChange={(e) => setFiltroAccion(e.target.value)}>
              <option value="">Todas las acciones</option>
              <option value="INSERT">Creación</option>
              <option value="UPDATE">Modificación</option>
              <option value="DELETE">Eliminación</option>
              <option value="ANULACION">Anulación</option>
              <option value="DESCUENTO">Descuento</option>
              <option value="AJUSTE">Ajuste de Stock</option>
              <option value="MERMA">Merma</option>
              <option value="CORTESIA">Cortesía</option>
            </select>
            <select className="campo-seleccion" style={{ width: 190 }} value={filtroTabla} onChange={(e) => setFiltroTabla(e.target.value)}>
              <option value="">Todas las secciones</option>
              <option value="Pagos">Pagos</option>
              <option value="Comprobantes">Comprobantes</option>
              <option value="FolioCargos">Cargos en Cuentas</option>
              <option value="KardexInventario">Movimientos de Stock</option>
              <option value="ReservaHabitaciones">Habitaciones en Reserva</option>
              <option value="Tarifas">Tarifas</option>
              <option value="Habitaciones">Habitaciones</option>
              <option value="TiposHabitacion">Tipos de Habitación</option>
              <option value="Productos">Productos</option>
              <option value="Usuarios">Usuarios</option>
            </select>
          </div>

          <div className="contenedor-tabla">
            <table className="tabla-datos">
              <thead>
                <tr>
                  <th>Fecha / Hora</th>
                  <th>Usuario</th>
                  <th>Sección</th>
                  <th>Registro</th>
                  <th>Acción</th>
                  <th>Detalle</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.logId}>
                    <td>{formatearFechaHora(log.fechaHora)}</td>
                    <td>{log.usuario}</td>
                    <td><strong>{log.tablaAfectada}</strong></td>
                    <td>#{log.registroId}</td>
                    <td><InsigniaEstado valor={log.accion} /></td>
                    <td>{log.detalle}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {pestana === 'configuracion' && (
        <div className="tarjeta" style={{ maxWidth: 640 }}>
          <div className="tarjeta-encabezado">
            <h3 className="tarjeta-titulo">Configuración General del Hotel</h3>
            {config.fechaActualizacion && (
              <span style={{ fontSize: 12, color: 'var(--texto-tenue)' }}>
                Última actualización: {formatearFechaHora(config.fechaActualizacion)}
              </span>
            )}
          </div>
          <p style={{ fontSize: 13, color: 'var(--texto-secundario)', marginTop: 0, marginBottom: 18 }}>
            Solo el administrador puede modificar estos valores. Se aplican automáticamente en <strong>Calendario y Reservas</strong>, <strong>Ventas (Tienda)</strong> y <strong>Cuentas y Cobros</strong>.
          </p>
          <form onSubmit={guardarConfiguracion}>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Tolerancia de salida (minutos)</label>
              <input
                type="number"
                min="0"
                max="180"
                className="campo-entrada"
                value={config.toleranciaMinutos}
                onChange={(e) => setConfig({ ...config, toleranciaMinutos: e.target.value })}
                required
              />
              <div style={{ fontSize: 11.5, color: 'var(--texto-tenue)', marginTop: 4 }}>
                Plazo después de la hora de salida para desocupar la habitación sin marcarla como vencida ni cobrar tiempo extra.
              </div>
            </div>

            <div className="fila-formulario">
              <div className="campo-grupo">
                <label className="campo-etiqueta">Tipo de cambio USD (S/)</label>
                <input
                  type="number"
                  step="0.0001"
                  min="0.01"
                  className="campo-entrada"
                  value={config.tipoCambioUsd}
                  onChange={(e) => setConfig({ ...config, tipoCambioUsd: e.target.value })}
                  required
                />
              </div>
              <div className="campo-grupo">
                <label className="campo-etiqueta">Tipo de cambio EUR (S/)</label>
                <input
                  type="number"
                  step="0.0001"
                  min="0.01"
                  className="campo-entrada"
                  value={config.tipoCambioEur}
                  onChange={(e) => setConfig({ ...config, tipoCambioEur: e.target.value })}
                  required
                />
              </div>
            </div>

            <button type="submit" className="boton boton-primario" disabled={guardandoConfig}>
              {guardandoConfig ? 'Guardando...' : 'Guardar Configuración'}
            </button>
          </form>
        </div>
      )}

      <ModalBase abierto={!!modalUsuario} titulo={modalUsuario?.usuarioId ? 'Editar Usuario' : 'Crear Usuario'} alCerrar={() => setModalUsuario(null)}>
        {modalUsuario && (
          <form onSubmit={guardarUsuario}>
            <div className="fila-formulario">
              <div className="campo-grupo">
                <label className="campo-etiqueta">Nombres</label>
                <input className="campo-entrada" value={modalUsuario.nombres} onChange={(e) => setModalUsuario({ ...modalUsuario, nombres: e.target.value })} required />
              </div>
              <div className="campo-grupo">
                <label className="campo-etiqueta">Apellidos</label>
                <input className="campo-entrada" value={modalUsuario.apellidos} onChange={(e) => setModalUsuario({ ...modalUsuario, apellidos: e.target.value })} required />
              </div>
            </div>
            {!modalUsuario.usuarioId && (
              <div className="fila-formulario">
                <div className="campo-grupo">
                  <label className="campo-etiqueta">Usuario</label>
                  <input className="campo-entrada" value={modalUsuario.username} onChange={(e) => setModalUsuario({ ...modalUsuario, username: e.target.value })} required />
                </div>
                <div className="campo-grupo">
                  <label className="campo-etiqueta">Contraseña</label>
                  <input type="password" minLength={6} className="campo-entrada" value={modalUsuario.contrasena} onChange={(e) => setModalUsuario({ ...modalUsuario, contrasena: e.target.value })} required />
                </div>
              </div>
            )}
            <div className="fila-formulario">
              <div className="campo-grupo">
                <label className="campo-etiqueta">Email</label>
                <input type="email" className="campo-entrada" value={modalUsuario.email || ''} onChange={(e) => setModalUsuario({ ...modalUsuario, email: e.target.value })} />
              </div>
              <div className="campo-grupo">
                <label className="campo-etiqueta">Rol</label>
                <select className="campo-seleccion" value={modalUsuario.rol} onChange={(e) => setModalUsuario({ ...modalUsuario, rol: e.target.value })}>
                  <option value="ADMINISTRADOR">ADMINISTRADOR</option>
                  <option value="RECEPCIONISTA">RECEPCIONISTA</option>
                  <option value="HOUSEKEEPING">LIMPIEZA</option>
                  <option value="MANTENIMIENTO">MANTENIMIENTO</option>
                </select>
              </div>
            </div>
            {modalUsuario.usuarioId && (
              <label style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 14, fontSize: 13 }}>
                <input type="checkbox" checked={modalUsuario.activo} onChange={(e) => setModalUsuario({ ...modalUsuario, activo: e.target.checked })} />
                Cuenta Activa
              </label>
            )}
            <button type="submit" className="boton boton-primario">Guardar Usuario</button>
          </form>
        )}
      </ModalBase>

      <ModalBase abierto={!!modalClave} titulo={`Cambiar Contraseña (${modalClave?.username})`} alCerrar={() => setModalClave(null)}>
        {modalClave && (
          <form onSubmit={cambiarContrasena}>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Nueva Contraseña (mínimo 6 caracteres)</label>
              <input type="password" minLength={6} className="campo-entrada" value={modalClave.nuevaContrasena} onChange={(e) => setModalClave({ ...modalClave, nuevaContrasena: e.target.value })} required />
            </div>
            <button type="submit" className="boton boton-primario">Actualizar Contraseña</button>
          </form>
        )}
      </ModalBase>
    </div>
  );
}
