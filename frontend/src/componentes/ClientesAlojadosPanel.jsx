import React, { useEffect, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { api } from '../servicios/clienteApi';
import { usarNotificaciones } from '../contextos/ContextoNotificaciones';
import InsigniaEstado from './InsigniaEstado';
import { exportarCsv, fechaInputHoy, formatearFechaHora } from '../utilidades/formato';

export default function ClientesAlojadosPanel() {
  const { error } = usarNotificaciones();
  const [inicio, setInicio] = useState(fechaInputHoy(-30));
  const [fin, setFin] = useState(fechaInputHoy(0));
  const [origenHuesped, setOrigenHuesped] = useState('TODOS');
  const [libro, setLibro] = useState([]);

  const cargar = async () => {
    try {
      const datos = await api.obtener(
        `/reportes/libro-huespedes?inicio=${inicio}&fin=${fin}&origen=${origenHuesped}`
      );
      setLibro(datos);
    } catch (err) {
      error(err.message);
    }
  };

  useEffect(() => {
    cargar();
  }, [inicio, fin, origenHuesped]);

  const descargarLibroCsv = () => {
    exportarCsv(
      `libro-huespedes-${inicio}-a-${fin}.csv`,
      [
        { clave: 'reservaCodigo', etiqueta: 'Código Reserva' },
        { clave: 'rolEstadia', etiqueta: 'Rol' },
        { clave: 'habitaciones', etiqueta: 'Habitaciones' },
        { clave: 'tipoDocumento', etiqueta: 'Tipo Doc.' },
        { clave: 'numeroDocumento', etiqueta: 'Nro. Documento' },
        { clave: 'nombreCompleto', etiqueta: 'Huésped' },
        { clave: 'nacionalidad', etiqueta: 'Nacionalidad' },
        { clave: 'fechaEntrada', etiqueta: 'Entrada' },
        { clave: 'fechaSalida', etiqueta: 'Salida' },
        { clave: 'estado', etiqueta: 'Estado' }
      ],
      libro
    );
  };

  return (
    <div className="tarjeta">
      <div className="tarjeta-encabezado">
        <h3 className="tarjeta-titulo">Clientes Alojados por Fecha</h3>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 600, color: 'var(--texto-secundario)' }}>
            Desde
            <input type="date" className="campo-entrada" style={{ width: 145 }} value={inicio} onChange={(e) => setInicio(e.target.value)} />
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 600, color: 'var(--texto-secundario)' }}>
            Hasta
            <input type="date" className="campo-entrada" style={{ width: 145 }} value={fin} onChange={(e) => setFin(e.target.value)} />
          </label>
          <select className="campo-seleccion" style={{ width: 150 }} value={origenHuesped} onChange={(e) => setOrigenHuesped(e.target.value)}>
            <option value="TODOS">Todos</option>
            <option value="NACIONALES">Nacionales</option>
            <option value="EXTRANJEROS">Extranjeros</option>
          </select>
          <button type="button" className="boton boton-secundario boton-pequeno" title="Actualizar" onClick={cargar}>
            <RefreshCw size={14} />
          </button>
          <button type="button" className="boton boton-acento" onClick={descargarLibroCsv}>
            <Download size={15} /> Exportar CSV
          </button>
        </div>
      </div>

      <div className="contenedor-tabla">
        <table className="tabla-datos">
          <thead>
            <tr>
              <th>Reserva</th>
              <th>Rol</th>
              <th>Hab.</th>
              <th>Documento</th>
              <th>Huésped</th>
              <th>Nacionalidad</th>
              <th>Entrada</th>
              <th>Salida</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {libro.length === 0 ? (
              <tr>
                <td colSpan={9} style={{ color: 'var(--texto-tenue)', textAlign: 'center' }}>
                  No hay clientes alojados en el rango seleccionado
                </td>
              </tr>
            ) : libro.map((row, idx) => (
              <tr key={idx}>
                <td><strong>{row.reservaCodigo}</strong></td>
                <td>{row.rolEstadia}</td>
                <td>{row.habitaciones}</td>
                <td>{row.tipoDocumento} {row.numeroDocumento}</td>
                <td>{row.nombreCompleto}</td>
                <td>{row.nacionalidad}</td>
                <td>{formatearFechaHora(row.fechaEntrada)}</td>
                <td>{formatearFechaHora(row.fechaSalida)}</td>
                <td><InsigniaEstado valor={row.estado} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
