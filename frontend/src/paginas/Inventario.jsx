import React, { useEffect, useState } from 'react';
import { Plus, Edit2, ArrowUpDown } from 'lucide-react';
import { api } from '../servicios/clienteApi';
import { usarAutenticacion } from '../contextos/ContextoAutenticacion';
import { usarNotificaciones } from '../contextos/ContextoNotificaciones';
import ModalBase from '../componentes/ModalBase';
import InsigniaEstado from '../componentes/InsigniaEstado';
import { formatearFechaHora, formatearMoneda } from '../utilidades/formato';

export default function Inventario() {
  const { usuario } = usarAutenticacion();
  const { exito, error } = usarNotificaciones();
  const esAdmin = usuario?.rol === 'ADMINISTRADOR';
  const esHousekeeping = usuario?.rol === 'HOUSEKEEPING';

  const [pestana, setPestana] = useState('productos');
  const [productos, setProductos] = useState([]);
  const [kardex, setKardex] = useState([]);
  const [soloStockBajo, setSoloStockBajo] = useState(false);

  const [modalProducto, setModalProducto] = useState(null);
  const [modalMovimiento, setModalMovimiento] = useState(null);

  const cargar = async () => {
    try {
      const [p, k] = await Promise.all([
        api.obtener(`/productos${soloStockBajo ? '?soloStockBajo=true' : ''}`),
        api.obtener('/inventario/kardex')
      ]);
      setProductos(p);
      setKardex(k);
    } catch (err) {
      error(err.message);
    }
  };

  useEffect(() => {
    cargar();
  }, [soloStockBajo]);

  const guardarProducto = async (e) => {
    e.preventDefault();
    try {
      if (modalProducto.productoId) {
        await api.actualizar(`/productos/${modalProducto.productoId}`, modalProducto);
        exito('Producto actualizado.');
      } else {
        await api.enviar('/productos', modalProducto);
        exito('Producto registrado.');
      }
      setModalProducto(null);
      cargar();
    } catch (err) {
      error(err.message);
    }
  };

  const guardarMovimiento = async (e) => {
    e.preventDefault();
    try {
      await api.enviar('/inventario/movimientos', {
        productoId: Number(modalMovimiento.productoId),
        tipoMovimiento: modalMovimiento.tipoMovimiento,
        cantidad: Number(modalMovimiento.cantidad),
        motivo: modalMovimiento.motivo
      });
      exito('Movimiento registrado en el Kardex.');
      setModalMovimiento(null);
      cargar();
    } catch (err) {
      error(err.message);
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
        <div className="barra-pestanas" style={{ marginBottom: 0 }}>
          <button type="button" className={`pestana ${pestana === 'productos' ? 'activa' : ''}`} onClick={() => setPestana('productos')}>
            Productos e Insumos
          </button>
          <button type="button" className={`pestana ${pestana === 'kardex' ? 'activa' : ''}`} onClick={() => setPestana('kardex')}>
            Kardex de Movimientos
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="boton boton-acento"
            onClick={() => setModalMovimiento({
              productoId: productos[0]?.productoId || '',
              tipoMovimiento: esHousekeeping ? 'USO_INTERNO' : 'COMPRA',
              cantidad: 1,
              motivo: ''
            })}
          >
            <ArrowUpDown size={15} /> Registrar Movimiento
          </button>
          {esAdmin && (
            <button
              type="button"
              className="boton boton-primario"
              onClick={() => setModalProducto({
                categoria: 'Bebidas',
                codigoBarras: '',
                nombre: '',
                costoCompra: 0,
                precioVenta: 0,
                stockActual: 0,
                stockMinimo: 5,
                esVendible: true,
                activo: true
              })}
            >
              <Plus size={15} /> Nuevo Producto
            </button>
          )}
        </div>
      </div>

      {pestana === 'productos' && (
        <div className="tarjeta">
          <div className="barra-filtros">
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600 }}>
              <input type="checkbox" checked={soloStockBajo} onChange={(e) => setSoloStockBajo(e.target.checked)} />
              Mostrar solo productos con alerta de stock mínimo
            </label>
          </div>

          <div className="contenedor-tabla">
            <table className="tabla-datos">
              <thead>
                <tr>
                  <th>Categoría</th>
                  <th>Producto / Insumo</th>
                  <th>Código Barras</th>
                  <th>Tipo</th>
                  <th>Costo</th>
                  <th>P. Venta</th>
                  <th>Stock</th>
                  <th>Mínimo</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {productos.map((p) => (
                  <tr key={p.productoId}>
                    <td>{p.categoria}</td>
                    <td><strong>{p.nombre}</strong></td>
                    <td>{p.codigoBarras || '-'}</td>
                    <td>
                      <span className={`insignia ${p.esVendible ? 'insignia-info' : 'insignia-neutro'}`}>
                        {p.esVendible ? 'Vendible POS' : 'Insumo Interno'}
                      </span>
                    </td>
                    <td className="numeros-tabulares">{formatearMoneda(p.costoCompra)}</td>
                    <td className="numeros-tabulares"><strong>{formatearMoneda(p.precioVenta)}</strong></td>
                    <td>
                      <span className={`insignia ${p.stockActual <= p.stockMinimo ? 'insignia-peligro' : 'insignia-exito'}`}>
                        {p.stockActual}
                      </span>
                    </td>
                    <td>{p.stockMinimo}</td>
                    <td>
                      {esAdmin && (
                        <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => setModalProducto({ ...p })}>
                          <Edit2 size={13} />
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

      {pestana === 'kardex' && (
        <div className="tarjeta">
          <div className="contenedor-tabla">
            <table className="tabla-datos">
              <thead>
                <tr>
                  <th>Fecha / Hora</th>
                  <th>Producto</th>
                  <th>Movimiento</th>
                  <th>Cant.</th>
                  <th>Stock Ant.</th>
                  <th>Stock Nuevo</th>
                  <th>Motivo</th>
                  <th>Responsable</th>
                </tr>
              </thead>
              <tbody>
                {kardex.map((k) => (
                  <tr key={k.movimientoId}>
                    <td>{formatearFechaHora(k.fechaMovimiento)}</td>
                    <td><strong>{k.productoNombre}</strong></td>
                    <td><InsigniaEstado valor={k.tipoMovimiento} /></td>
                    <td className="numeros-tabulares" style={{ fontWeight: 700, color: k.cantidad > 0 ? 'var(--exito)' : 'var(--peligro)' }}>
                      {k.cantidad > 0 ? `+${k.cantidad}` : k.cantidad}
                    </td>
                    <td className="numeros-tabulares">{k.stockAnterior}</td>
                    <td className="numeros-tabulares"><strong>{k.stockNuevo}</strong></td>
                    <td>{k.motivo || '-'}</td>
                    <td>{k.usuario}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ModalBase abierto={!!modalProducto} titulo={modalProducto?.productoId ? 'Editar Producto' : 'Nuevo Producto / Insumo'} alCerrar={() => setModalProducto(null)}>
        {modalProducto && (
          <form onSubmit={guardarProducto}>
            <div className="fila-formulario">
              <div className="campo-grupo">
                <label className="campo-etiqueta">Categoría</label>
                <input className="campo-entrada" value={modalProducto.categoria} onChange={(e) => setModalProducto({ ...modalProducto, categoria: e.target.value })} required />
              </div>
              <div className="campo-grupo">
                <label className="campo-etiqueta">Código de Barras</label>
                <input className="campo-entrada" value={modalProducto.codigoBarras || ''} onChange={(e) => setModalProducto({ ...modalProducto, codigoBarras: e.target.value })} />
              </div>
            </div>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Nombre</label>
              <input className="campo-entrada" value={modalProducto.nombre} onChange={(e) => setModalProducto({ ...modalProducto, nombre: e.target.value })} required />
            </div>
            <div className="fila-formulario">
              <div className="campo-grupo">
                <label className="campo-etiqueta">Costo Compra</label>
                <input type="number" step="0.01" min="0" className="campo-entrada" value={modalProducto.costoCompra} onChange={(e) => setModalProducto({ ...modalProducto, costoCompra: Number(e.target.value) })} required />
              </div>
              <div className="campo-grupo">
                <label className="campo-etiqueta">Precio Venta</label>
                <input type="number" step="0.01" min="0" className="campo-entrada" value={modalProducto.precioVenta} onChange={(e) => setModalProducto({ ...modalProducto, precioVenta: Number(e.target.value) })} required />
              </div>
            </div>
            <div className="fila-formulario">
              {!modalProducto.productoId && (
                <div className="campo-grupo">
                  <label className="campo-etiqueta">Stock Inicial</label>
                  <input type="number" min="0" className="campo-entrada" value={modalProducto.stockActual} onChange={(e) => setModalProducto({ ...modalProducto, stockActual: Number(e.target.value) })} required />
                </div>
              )}
              <div className="campo-grupo">
                <label className="campo-etiqueta">Stock Mínimo Alerta</label>
                <input type="number" min="0" className="campo-entrada" value={modalProducto.stockMinimo} onChange={(e) => setModalProducto({ ...modalProducto, stockMinimo: Number(e.target.value) })} required />
              </div>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 14, fontSize: 13 }}>
              <input type="checkbox" checked={modalProducto.esVendible} onChange={(e) => setModalProducto({ ...modalProducto, esVendible: e.target.checked })} />
              Es vendible en Punto de Venta / Minibar (desmarcar para insumos internos)
            </label>
            <button type="submit" className="boton boton-primario">Guardar Producto</button>
          </form>
        )}
      </ModalBase>

      <ModalBase abierto={!!modalMovimiento} titulo="Registrar Movimiento de Inventario" alCerrar={() => setModalMovimiento(null)}>
        {modalMovimiento && (
          <form onSubmit={guardarMovimiento}>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Producto / Insumo</label>
              <select className="campo-seleccion" value={modalMovimiento.productoId} onChange={(e) => setModalMovimiento({ ...modalMovimiento, productoId: e.target.value })}>
                {productos.map((p) => (
                  <option key={p.productoId} value={p.productoId}>
                    {p.nombre} (Stock actual: {p.stockActual})
                  </option>
                ))}
              </select>
            </div>
            <div className="fila-formulario">
              <div className="campo-grupo">
                <label className="campo-etiqueta">Tipo de Movimiento</label>
                <select className="campo-seleccion" value={modalMovimiento.tipoMovimiento} onChange={(e) => setModalMovimiento({ ...modalMovimiento, tipoMovimiento: e.target.value })}>
                  {!esHousekeeping && <option value="COMPRA">COMPRA (+)</option>}
                  <option value="USO_INTERNO">USO INTERNO (-)</option>
                  {!esHousekeeping && <option value="MERMA">MERMA (-)</option>}
                  {!esHousekeeping && <option value="CORTESIA">CORTESÍA (-)</option>}
                  {!esHousekeeping && <option value="AJUSTE">AJUSTE (+/-)</option>}
                </select>
              </div>
              <div className="campo-grupo">
                <label className="campo-etiqueta">Cantidad</label>
                <input
                  type="number"
                  className="campo-entrada"
                  value={modalMovimiento.cantidad}
                  onChange={(e) => setModalMovimiento({ ...modalMovimiento, cantidad: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="campo-grupo">
              <label className="campo-etiqueta">Motivo / Documento Referencia</label>
              <input className="campo-entrada" value={modalMovimiento.motivo} onChange={(e) => setModalMovimiento({ ...modalMovimiento, motivo: e.target.value })} required />
            </div>
            <button type="submit" className="boton boton-primario">Registrar en Kardex</button>
          </form>
        )}
      </ModalBase>
    </div>
  );
}
