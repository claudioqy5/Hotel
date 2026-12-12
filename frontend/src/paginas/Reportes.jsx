import React, { useEffect, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { api } from '../servicios/clienteApi';
import { usarNotificaciones } from '../contextos/ContextoNotificaciones';
import TarjetaMetrica from '../componentes/TarjetaMetrica';
import InsigniaEstado from '../componentes/InsigniaEstado';
import {
  exportarCsv,
  fechaInputHoy,
  formatearFechaHora,
  formatearMoneda
} from '../utilidades/formato';

export default function Reportes() {
  const { error } = usarNotificaciones();

  const [pestana, setPestana] = useState('financiero');
  const [inicio, setInicio] = useState(fechaInputHoy(-30));
  const [fin, setFin] = useState(fechaInputHoy(0));
  const [origenHuesped, setOrigenHuesped] = useState('TODOS');

  const [financiero, setFinanciero] = useState(null);
  const [metricas, setMetricas] = useState(null);
  const [inventario, setInventario] = useState(null);
  const [libro, setLibro] = useState([]);

  const cargar = async () => {
    try {
      const [finData, metData, invData, libData] = await Promise.all([
        api.obtener(`/reportes/financiero?inicio=${inicio}&fin=${fin}`),
        api.obtener(`/reportes/metricas-hoteleras?inicio=${inicio}&fin=${fin}`),
        api.obtener(`/reportes/inventario?inicio=${inicio}&fin=${fin}`),
        api.obtener(`/reportes/libro-huespedes?inicio=${inicio}&fin=${fin}&origen=${origenHuesped}`)
      ]);
      setFinanciero(finData);
      setMetricas(metData);
      setInventario(invData);
      setLibro(libData);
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
    <div>
      <div className="tarjeta" style={{ marginBottom: 16 }}>
        <div className="barra-filtros" style={{ marginBottom: 0 }}>
          <div className="campo-grupo" style={{ marginBottom: 0 }}>
            <label className="campo-etiqueta">Desde</label>
            <input type="date" className="campo-entrada" value={inicio} onChange={(e) => setInicio(e.target.value)} />
          </div>
          <div className="campo-grupo" style={{ marginBottom: 0 }}>
            <label className="campo-etiqueta">Hasta</label>
            <input type="date" className="campo-entrada" value={fin} onChange={(e) => setFin(e.target.value)} />
          </div>
          <button type="button" className="boton boton-primario" onClick={cargar}>
            <RefreshCw size={15} /> Actualizar Reportes
          </button>
        </div>
      </div>

      <div className="barra-pestanas">
        <button type="button" className={`pestana ${pestana === 'financiero' ? 'activa' : ''}`} onClick={() => setPestana('financiero')}>
          Financiero y Cierres de Caja
        </button>
        <button type="button" className={`pestana ${pestana === 'metricas' ? 'activa' : ''}`} onClick={() => setPestana('metricas')}>
          Métricas Hoteleras (ADR / RevPAR)
        </button>
        <button type="button" className={`pestana ${pestana === 'inventario' ? 'activa' : ''}`} onClick={() => setPestana('inventario')}>
          Inventario y Rentabilidad
        </button>
        <button type="button" className={`pestana ${pestana === 'huespedes' ? 'activa' : ''}`} onClick={() => setPestana('huespedes')}>
          Libro de Huéspedes
        </button>
      </div>

      {pestana === 'financiero' && financiero && (
        <div>
          <div className="grilla-metricas">
            <TarjetaMetrica etiqueta="Hospedaje" valor={formatearMoneda(financiero.ingresosPorRubro.hospedaje)} />
            <TarjetaMetrica etiqueta="Tienda POS / Minibar" valor={formatearMoneda(financiero.ingresosPorRubro.tiendaPos)} />
            <TarjetaMetrica etiqueta="Otros Cargos" valor={formatearMoneda(financiero.ingresosPorRubro.otros)} />
            <TarjetaMetrica etiqueta="Total Recaudado Pagos" valor={formatearMoneda(financiero.totalRecaudadoPagos)} colorFondo="#dcfce7" />
          </div>

          <div className="grilla-2">
            <div className="tarjeta">
              <h3 className="tarjeta-titulo" style={{ marginBottom: 12 }}>Desglose por Método de Pago</h3>
              <div className="contenedor-tabla">
                <table className="tabla-datos">
                  <thead>
                    <tr>
                      <th>Método</th>
                      <th>Operaciones</th>
                      <th>Total Base</th>
                    </tr>
                  </thead>
                  <tbody>
                    {financiero.desgloseMetodoPago.map((m) => (
                      <tr key={m.metodoPago}>
                        <td><strong>{m.metodoPago}</strong></td>
                        <td>{m.cantidad}</td>
                        <td className="numeros-tabulares"><strong>{formatearMoneda(m.totalMonedaBase)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="tarjeta">
              <h3 className="tarjeta-titulo" style={{ marginBottom: 12 }}>Cierres de Caja por Turno</h3>
              <div className="contenedor-tabla">
                <table className="tabla-datos">
                  <thead>
                    <tr>
                      <th>Turno</th>
                      <th>Usuario</th>
                      <th>Esperado</th>
                      <th>Real</th>
                      <th>Diferencia</th>
                    </tr>
                  </thead>
                  <tbody>
                    {financiero.cierresCaja.map((c) => (
                      <tr key={c.turnoCajaId}>
                        <td>#{c.turnoCajaId}</td>
                        <td>{c.usuario}</td>
                        <td className="numeros-tabulares">{formatearMoneda(c.montoFinalEsperado)}</td>
                        <td className="numeros-tabulares">{c.montoFinalReal !== null ? formatearMoneda(c.montoFinalReal) : '-'}</td>
                        <td className="numeros-tabulares" style={{ fontWeight: 700, color: (c.diferencia || 0) < 0 ? 'var(--peligro)' : 'var(--exito)' }}>
                          {c.diferencia !== null ? formatearMoneda(c.diferencia) : c.estado}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {pestana === 'metricas' && metricas && (
        <div>
          <div className="grilla-metricas">
            <TarjetaMetrica etiqueta="% Ocupación" valor={`${metricas.porcentajeOcupacion}%`} detalle={`${metricas.nochesVendidas} de ${metricas.nochesDisponibles} noches disp.`} />
            <TarjetaMetrica etiqueta="ADR (Tarifa Promedio Diaria)" valor={formatearMoneda(metricas.adr)} />
            <TarjetaMetrica etiqueta="RevPAR" valor={formatearMoneda(metricas.revPar)} detalle={`${metricas.habitacionesActivas} habitaciones activas`} />
            <TarjetaMetrica etiqueta="Ingresos Hospedaje" valor={formatearMoneda(metricas.ingresosHospedaje)} />
          </div>

          <div className="tarjeta">
            <h3 className="tarjeta-titulo" style={{ marginBottom: 12 }}>Reservas por Canal de Origen</h3>
            <div className="contenedor-tabla">
              <table className="tabla-datos">
                <thead>
                  <tr>
                    <th>Canal</th>
                    <th>Cantidad de Reservas</th>
                  </tr>
                </thead>
                <tbody>
                  {metricas.reservasPorCanal.map((c) => (
                    <tr key={c.canal}>
                      <td><strong>{c.canal}</strong></td>
                      <td>{c.cantidad}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {pestana === 'inventario' && inventario && (
        <div className="grilla-2">
          <div className="tarjeta">
            <h3 className="tarjeta-titulo" style={{ marginBottom: 12 }}>Productos Más Vendidos y Rentabilidad</h3>
            <div className="contenedor-tabla">
              <table className="tabla-datos">
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Cant.</th>
                    <th>Ingreso</th>
                    <th>Costo</th>
                    <th>Utilidad</th>
                  </tr>
                </thead>
                <tbody>
                  {inventario.masVendidosYRentabilidad.map((p) => (
                    <tr key={p.productoId}>
                      <td><strong>{p.nombre}</strong></td>
                      <td>{p.cantidadVendida}</td>
                      <td className="numeros-tabulares">{formatearMoneda(p.ingresoTotal)}</td>
                      <td className="numeros-tabulares">{formatearMoneda(p.costoTotal)}</td>
                      <td className="numeros-tabulares" style={{ color: 'var(--exito)', fontWeight: 700 }}>{formatearMoneda(p.rentabilidad)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div style={{ display: 'grid', gap: 16 }}>
            <div className="tarjeta">
              <h3 className="tarjeta-titulo" style={{ marginBottom: 10 }}>Alertas de Stock Bajo</h3>
              <div className="contenedor-tabla">
                <table className="tabla-datos">
                  <thead>
                    <tr>
                      <th>Producto</th>
                      <th>Actual</th>
                      <th>Mínimo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inventario.alertasStockBajo.map((p) => (
                      <tr key={p.productoId}>
                        <td><strong>{p.nombre}</strong></td>
                        <td><span className="insignia insignia-peligro">{p.stockActual}</span></td>
                        <td>{p.stockMinimo}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="tarjeta">
              <h3 className="tarjeta-titulo" style={{ marginBottom: 10 }}>Mermas y Cortesías</h3>
              <div className="contenedor-tabla">
                <table className="tabla-datos">
                  <thead>
                    <tr>
                      <th>Producto</th>
                      <th>Tipo</th>
                      <th>Cant.</th>
                      <th>Costo Est.</th>
                      <th>Motivo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inventario.mermasYCortesias.map((m) => (
                      <tr key={m.movimientoId}>
                        <td>{m.producto}</td>
                        <td><InsigniaEstado valor={m.tipoMovimiento} /></td>
                        <td>{m.cantidad}</td>
                        <td className="numeros-tabulares">{formatearMoneda(m.costoEstimado)}</td>
                        <td>{m.motivo || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {pestana === 'huespedes' && (
        <div className="tarjeta">
          <div className="tarjeta-encabezado">
            <h3 className="tarjeta-titulo">Libro de Huéspedes Alojados</h3>
            <div style={{ display: 'flex', gap: 8 }}>
              <select className="campo-seleccion" style={{ width: 170 }} value={origenHuesped} onChange={(e) => setOrigenHuesped(e.target.value)}>
                <option value="TODOS">Todos</option>
                <option value="NACIONALES">Nacionales</option>
                <option value="EXTRANJEROS">Extranjeros</option>
              </select>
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
                {libro.map((row, idx) => (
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
      )}
    </div>
  );
}
