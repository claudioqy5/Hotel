import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BedDouble,
  LogIn,
  LogOut,
  Sparkles,
  AlertTriangle,
  PackageOpen,
  ClipboardList
} from 'lucide-react';
import { api } from '../servicios/clienteApi';
import { usarNotificaciones } from '../contextos/ContextoNotificaciones';
import TarjetaMetrica from '../componentes/TarjetaMetrica';
import InsigniaEstado from '../componentes/InsigniaEstado';
import { formatearFechaHora } from '../utilidades/formato';

export default function PanelPrincipal() {
  const [panel, setPanel] = useState(null);
  const [cargando, setCargando] = useState(true);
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
    return <div className="tarjeta">Cargando panel operativo del día...</div>;
  }

  const hab = panel.resumenHabitaciones;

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

      <div className="grilla-2" style={{ marginBottom: 18 }}>
        <div className="tarjeta">
          <div className="tarjeta-encabezado">
            <h3 className="tarjeta-titulo">Llegadas Esperadas Hoy</h3>
            <Link to="/rack" className="boton boton-secundario boton-pequeno">Ir al Rack</Link>
          </div>
          {panel.llegadasEsperadas.length === 0 ? (
            <p style={{ color: 'var(--texto-tenue)', margin: 0 }}>No hay llegadas programadas para hoy.</p>
          ) : (
            <div className="contenedor-tabla">
              <table className="tabla-datos">
                <thead>
                  <tr>
                    <th>Código</th>
                    <th>Huésped</th>
                    <th>Hab.</th>
                    <th>Canal</th>
                  </tr>
                </thead>
                <tbody>
                  {panel.llegadasEsperadas.map((r) => (
                    <tr key={r.reservaId}>
                      <td><strong>{r.codigoReserva}</strong></td>
                      <td>{r.huesped}</td>
                      <td>{r.habitaciones.join(', ')}</td>
                      <td><InsigniaEstado valor={r.canal} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="tarjeta">
          <div className="tarjeta-encabezado">
            <h3 className="tarjeta-titulo">Salidas Pendientes Hoy</h3>
            <Link to="/rack" className="boton boton-secundario boton-pequeno">Gestionar</Link>
          </div>
          {panel.salidasPendientes.length === 0 ? (
            <p style={{ color: 'var(--texto-tenue)', margin: 0 }}>Sin salidas pendientes para hoy.</p>
          ) : (
            <div className="contenedor-tabla">
              <table className="tabla-datos">
                <thead>
                  <tr>
                    <th>Código</th>
                    <th>Huésped</th>
                    <th>Hab.</th>
                    <th>Salida Prog.</th>
                  </tr>
                </thead>
                <tbody>
                  {panel.salidasPendientes.map((r) => (
                    <tr key={r.reservaId}>
                      <td><strong>{r.codigoReserva}</strong></td>
                      <td>{r.huesped}</td>
                      <td>{r.habitaciones.join(', ')}</td>
                      <td>{formatearFechaHora(r.fechaSalidaProgramada)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="grilla-3">
        <div className="tarjeta">
          <div className="tarjeta-encabezado">
            <h3 className="tarjeta-titulo" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <PackageOpen size={17} /> Alertas Stock Bajo
            </h3>
            <Link to="/inventario" className="boton boton-secundario boton-pequeno">Ver</Link>
          </div>
          {panel.productosStockBajo.length === 0 ? (
            <p style={{ color: 'var(--texto-tenue)', margin: 0 }}>Todo el inventario sobre el mínimo.</p>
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
              <AlertTriangle size={17} /> Incidencias Abiertas
            </h3>
            <Link to="/operacion" className="boton boton-secundario boton-pequeno">Ver</Link>
          </div>
          {panel.incidenciasAbiertas.length === 0 ? (
            <p style={{ color: 'var(--texto-tenue)', margin: 0 }}>No hay averías abiertas.</p>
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
              <ClipboardList size={17} /> Pendientes Bitácora
            </h3>
            <Link to="/operacion" className="boton boton-secundario boton-pequeno">Ver</Link>
          </div>
          {panel.pendientesBitacora.length === 0 ? (
            <p style={{ color: 'var(--texto-tenue)', margin: 0 }}>Sin avisos pendientes entre turnos.</p>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              {panel.pendientesBitacora.map((b) => (
                <div key={b.bitacoraId} style={{ padding: 8, background: 'var(--acento-suave)', borderRadius: 6 }}>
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
