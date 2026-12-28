import React, { useEffect, useState } from 'react';
import { Plus, Edit2, ArrowUpDown, Image as ImageIcon, Upload, X, Trash2, Power } from 'lucide-react';
import { api } from '../servicios/clienteApi';
import { usarAutenticacion } from '../contextos/ContextoAutenticacion';
import { usarNotificaciones } from '../contextos/ContextoNotificaciones';
import ModalBase from '../componentes/ModalBase';
import InsigniaEstado from '../componentes/InsigniaEstado';
import { convertirImagenADataUrl, formatearFechaHora, formatearMoneda } from '../utilidades/formato';
import './Inventario.css';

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

  const manejarFotoProducto = async (e) => {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;
    try {
      const dataUrl = await convertirImagenADataUrl(archivo);
      setModalProducto((prev) => ({ ...prev, fotoUrl: dataUrl }));
    } catch (err) {
      error(err.message);
    }
  };

  const alternarEstadoProducto = async (producto) => {
    const nuevoEstado = !producto.activo;
    try {
      await api.parcial(`/productos/${producto.productoId}/estado`, { activo: nuevoEstado });
      exito(nuevoEstado ? 'Producto activado.' : 'Producto desactivado.');
      cargar();
    } catch (err) {
      error(err.message);
    }
  };

  const eliminarProducto = async (producto) => {
    if (!window.confirm(`¿Eliminar el producto "${producto.nombre}"? Si ya tuvo movimientos, puedes desactivarlo.`)) return;
    try {
      await api.eliminar(`/productos/${producto.productoId}`);
      exito('Producto eliminado.');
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
      exito('Movimiento de inventario registrado.');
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
            Productos y Artículos
          </button>
          <button type="button" className={`pestana ${pestana === 'kardex' ? 'activa' : ''}`} onClick={() => setPestana('kardex')}>
            Entradas y Salidas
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
                fotoUrl: '',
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
                  <th>Estado</th>
                  <th>{esAdmin ? 'Acciones' : ''}</th>
                </tr>
              </thead>
              <tbody>
                {productos.map((p) => (
                  <tr key={p.productoId} style={{ opacity: p.activo ? 1 : 0.58 }}>
                    <td>{p.categoria}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        {p.fotoUrl ? (
                          <img
                            src={p.fotoUrl}
                            alt={p.nombre}
                            style={{ width: 36, height: 36, borderRadius: 6, objectFit: 'contain', background: '#ffffff', border: '1px solid var(--borde-suave)', flexShrink: 0 }}
                          />
                        ) : (
                          <div style={{ width: 36, height: 36, borderRadius: 6, background: 'var(--fondo-sutil)', border: '1px solid var(--borde-suave)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--texto-tenue)', flexShrink: 0 }}>
                            <ImageIcon size={15} />
                          </div>
                        )}
                        <strong>{p.nombre}</strong>
                      </div>
                    </td>
                    <td>{p.codigoBarras || '-'}</td>
                    <td>
                      <span className={`insignia ${p.esVendible ? 'insignia-info' : 'insignia-neutro'}`}>
                        {p.esVendible ? 'Para Venta' : 'Uso del Hotel'}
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
                      <span className={`insignia ${p.activo ? 'insignia-exito' : 'insignia-neutro'}`}>
                        {p.activo ? 'ACTIVO' : 'INACTIVO'}
                      </span>
                    </td>
                    <td>
                      {esAdmin && (
                        <div style={{ display: 'flex', gap: 5 }}>
                          <button
                            type="button"
                            className="boton boton-secundario boton-pequeno"
                            title="Editar producto"
                            onClick={() => setModalProducto({ ...p })}
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            type="button"
                            className={`boton boton-pequeno ${p.activo ? 'boton-secundario' : 'boton-exito'}`}
                            title={p.activo ? 'Desactivar producto' : 'Activar producto'}
                            onClick={() => alternarEstadoProducto(p)}
                          >
                            <Power size={13} />
                          </button>
                          <button
                            type="button"
                            className="boton boton-secundario boton-pequeno"
                            title="Eliminar producto"
                            onClick={() => eliminarProducto(p)}
                          >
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
            <div className="campo-grupo">
              <label className="campo-etiqueta">Foto del Producto (Opcional)</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                {modalProducto.fotoUrl ? (
                  <img
                    src={modalProducto.fotoUrl}
                    alt="Vista previa"
                    style={{ width: 64, height: 64, borderRadius: 8, objectFit: 'contain', background: '#ffffff', border: '1px solid var(--borde-medio)', flexShrink: 0 }}
                  />
                ) : (
                  <div style={{ width: 64, height: 64, borderRadius: 8, background: 'var(--fondo-sutil)', border: '1px dashed var(--borde-medio)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--texto-tenue)', flexShrink: 0 }}>
                    <ImageIcon size={22} />
                  </div>
                )}
                <div style={{ flex: 1, minWidth: 180, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <label className="boton boton-secundario boton-pequeno" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <Upload size={13} /> Subir imagen
                      <input type="file" accept="image/*" style={{ display: 'none' }} onChange={manejarFotoProducto} />
                    </label>
                    {modalProducto.fotoUrl && (
                      <button
                        type="button"
                        className="boton boton-secundario boton-pequeno"
                        onClick={() => setModalProducto({ ...modalProducto, fotoUrl: '' })}
                      >
                        <X size={13} /> Quitar
                      </button>
                    )}
                    {modalProducto.fotoUrl?.startsWith('data:') && (
                      <span style={{ fontSize: 11.5, color: 'var(--exito)', fontWeight: 600 }}>
                        Imagen lista para guardar
                      </span>
                    )}
                  </div>
                  <input
                    className="campo-entrada"
                    style={{ padding: '6px 9px', fontSize: 12.5 }}
                    placeholder="O pegar URL de imagen (https://...)"
                    value={modalProducto.fotoUrl?.startsWith('data:') ? '' : (modalProducto.fotoUrl || '')}
                    onChange={(e) => setModalProducto({ ...modalProducto, fotoUrl: e.target.value })}
                  />
                </div>
              </div>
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
            {modalProducto.productoId && (
              <label style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 14, fontSize: 13 }}>
                <input type="checkbox" checked={modalProducto.activo} onChange={(e) => setModalProducto({ ...modalProducto, activo: e.target.checked })} />
                Producto activo en catálogo
              </label>
            )}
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
                {productos.filter((p) => p.activo).map((p) => (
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
              <label className="campo-etiqueta">Motivo o número de boleta</label>
              <input className="campo-entrada" value={modalMovimiento.motivo} onChange={(e) => setModalMovimiento({ ...modalMovimiento, motivo: e.target.value })} required />
            </div>
            <button type="submit" className="boton boton-primario">Guardar Movimiento</button>
          </form>
        )}
      </ModalBase>
    </div>
  );
}
