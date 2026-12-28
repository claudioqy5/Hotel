import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { RefreshCw } from 'lucide-react';
import { api } from '../servicios/clienteApi';
import { usarNotificaciones } from '../contextos/ContextoNotificaciones';
import TarjetaMetrica from '../componentes/TarjetaMetrica';
import InsigniaEstado from '../componentes/InsigniaEstado';
import { fechaInputHoy, formatearFechaHora, formatearMoneda } from '../utilidades/formato';
import './Reportes.css';

export default function Reportes() {
  const { error } = usarNotificaciones();

  const [pestana, setPestana] = useState('financiero');
  const [inicio, setInicio] = useState(fechaInputHoy(-30));
  const [fin, setFin] = useState(fechaInputHoy(0));
  const [contenedorEncabezado, setContenedorEncabezado] = useState(null);

  useEffect(() => {
    setContenedorEncabezado(document.getElementById('encabezado-acciones'));
  }, []);

  const [financiero, setFinanciero] = useState(null);
  const [metricas, setMetricas] = useState(null);
  const [inventario, setInventario] = useState(null);

  const cargar = async () => {
    try {
      const resultados = await Promise.allSettled([
        api.obtener(`/reportes/financiero?inicio=${inicio}&fin=${fin}`),
        api.obtener(`/reportes/metricas-hoteleras?inicio=${inicio}&fin=${fin}`),
        api.obtener(`/reportes/inventario?inicio=${inicio}&fin=${fin}`)
      ]);

      const [finRes, metRes, invRes] = resultados;
      if (finRes.status === 'fulfilled') setFinanciero(finRes.value);
      if (metRes.status === 'fulfilled') setMetricas(metRes.value);
      if (invRes.status === 'fulfilled') setInventario(invRes.value);

      const fallido = resultados.find((r) => r.status === 'rejected');
      if (fallido) {
        error(fallido.reason?.message || 'No se pudo cargar parte de los reportes.');
      }
    } catch (err) {
      error(err.message);
    }
  };

  useEffect(() => {
    cargar();
  }, [inicio, fin]);

  const filtroFechasEncabezado = (
    <div className="filtro-fechas-encabezado">
      <label className="filtro-fechas-campo">
        <span className="filtro-fechas-etiqueta">Desde</span>
        <input
          type="date"
          className="campo-entrada filtro-fechas-input"
          value={inicio}
          onChange={(e) => setInicio(e.target.value)}
        />
      </label>
      <label className="filtro-fechas-campo">
        <span className="filtro-fechas-etiqueta">Hasta</span>
        <input
          type="date"
          className="campo-entrada filtro-fechas-input"
          value={fin}
          onChange={(e) => setFin(e.target.value)}
        />
      </label>
      <button type="button" className="boton boton-primario boton-pequeno" onClick={cargar}>
        <RefreshCw size={14} /> Actualizar
      </button>
    </div>
  );

  return (
    <div>
      {contenedorEncabezado && createPortal(filtroFechasEncabezado, contenedorEncabezado)}

      <div className="barra-pestanas">
        <button type="button" className={`pestana ${pestana === 'financiero' ? 'activa' : ''}`} onClick={() => setPestana('financiero')}>
          Dinero y Cierres de Caja
        </button>
        <button type="button" className={`pestana ${pestana === 'metricas' ? 'activa' : ''}`} onClick={() => setPestana('metricas')}>
          Ocupación y Reservas
        </button>
        <button type="button" className={`pestana ${pestana === 'inventario' ? 'activa' : ''}`} onClick={() => setPestana('inventario')}>
          Productos y Ganancias
        </button>
      </div>

      {pestana === 'financiero' && financiero && (
        <div>
          <div className="grilla-metricas">
            <TarjetaMetrica etiqueta="Alquiler de Habitaciones" valor={formatearMoneda(financiero.ingresosPorRubro.hospedaje)} />
            <TarjetaMetrica etiqueta="Ventas Tienda / Minibar" valor={formatearMoneda(financiero.ingresosPorRubro.tiendaPos)} />
            <TarjetaMetrica etiqueta="Otros Cargos" valor={formatearMoneda(financiero.ingresosPorRubro.otros)} />
            <TarjetaMetrica etiqueta="Total Cobrado" valor={formatearMoneda(financiero.totalRecaudadoPagos)} colorFondo="#dcfce7" colorIcono="#15803d" />
          </div>

          <div className="grilla-2" style={{ alignItems: 'start' }}>
            <div className="tarjeta">
              <h3 className="tarjeta-titulo" style={{ marginBottom: 12 }}>Cobros por Forma de Pago</h3>
              <div className="contenedor-tabla">
                <table className="tabla-datos">
                  <thead>
                    <tr>
                      <th>Forma de pago</th>
                      <th>Cant.</th>
                      <th>Total (S/)</th>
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
                      <th>Inicial</th>
                      <th>Esperado</th>
                      <th>Real</th>
                      <th>Diferencia</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {financiero.cierresCaja.map((c) => (
                      <tr key={c.turnoCajaId}>
                        <td>#{c.turnoCajaId}</td>
                        <td>{c.usuario}</td>
                        <td className="numeros-tabulares">{formatearMoneda(c.montoInicial)}</td>
                        <td className="numeros-tabulares">{formatearMoneda(c.montoFinalEsperado)}</td>
                        <td className="numeros-tabulares">{c.montoFinalReal !== null ? formatearMoneda(c.montoFinalReal) : '-'}</td>
                        <td className="numeros-tabulares" style={{ fontWeight: 700, color: (c.diferencia || 0) < 0 ? 'var(--peligro)' : 'var(--exito)' }}>
                          {c.diferencia !== null ? formatearMoneda(c.diferencia) : '-'}
                        </td>
                        <td><InsigniaEstado valor={c.estado} /></td>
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
            <TarjetaMetrica etiqueta="% de Habitaciones Ocupadas" valor={`${metricas.porcentajeOcupacion}%`} detalle={`${metricas.nochesVendidas} / ${metricas.nochesDisponibles} noches`} />
            <TarjetaMetrica etiqueta="Precio Promedio por Noche" valor={formatearMoneda(metricas.tarifaPromedioNoche)} />
            <TarjetaMetrica etiqueta="Cancelaciones" valor={metricas.cancelaciones} />
            <TarjetaMetrica etiqueta="No se presentaron" valor={metricas.noShows} />
          </div>

          <div className="tarjeta">
            <h3 className="tarjeta-titulo" style={{ marginBottom: 12 }}>Reservas por Canal</h3>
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
            <h3 className="tarjeta-titulo" style={{ marginBottom: 12 }}>Productos Más Vendidos y Ganancia</h3>
            <div className="contenedor-tabla">
              <table className="tabla-datos">
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Cant.</th>
                    <th>Venta</th>
                    <th>Ganancia</th>
                  </tr>
                </thead>
                <tbody>
                  {inventario.productosMasVendidos.map((p) => (
                    <tr key={p.productoId}>
                      <td>
                        <strong>{p.nombre}</strong>
                        <div style={{ fontSize: 11, color: 'var(--texto-tenue)' }}>{p.categoria}</div>
                      </td>
                      <td>{p.cantidadVendida}</td>
                      <td className="numeros-tabulares">{formatearMoneda(p.ingresos)}</td>
                      <td className="numeros-tabulares" style={{ color: 'var(--exito)', fontWeight: 700 }}>{formatearMoneda(p.margenEstimado)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="tarjeta">
            <h3 className="tarjeta-titulo" style={{ marginBottom: 12 }}>Pérdidas, Regalos y Uso Interno</h3>
            <div className="contenedor-tabla">
              <table className="tabla-datos">
                <thead>
                  <tr>
                    <th>Tipo</th>
                    <th>Producto</th>
                    <th>Cant.</th>
                    <th>Fecha</th>
                  </tr>
                </thead>
                <tbody>
                  {inventario.consumosYMermas.length === 0 ? (
                    <tr><td colSpan={4} style={{ color: 'var(--texto-tenue)', textAlign: 'center' }}>Sin registros en este rango</td></tr>
                  ) : inventario.consumosYMermas.map((m, i) => (
                    <tr key={i}>
                      <td><InsigniaEstado valor={m.tipoMovimiento} /></td>
                      <td>{m.producto}</td>
                      <td>{m.cantidad}</td>
                      <td>{formatearFechaHora(m.fechaMovimiento)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
