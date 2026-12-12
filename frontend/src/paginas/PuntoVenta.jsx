import React, { useEffect, useState } from 'react';
import { ShoppingBag, Trash2, CheckCircle2 } from 'lucide-react';
import { api } from '../servicios/clienteApi';
import { usarNotificaciones } from '../contextos/ContextoNotificaciones';
import ComprobanteImprimible from '../componentes/ComprobanteImprimible';
import { formatearMoneda } from '../utilidades/formato';
import '../estilos/pos.css';

export default function PuntoVenta() {
  const { exito, error } = usarNotificaciones();

  const [productos, setProductos] = useState([]);
  const [foliosAbiertos, setFoliosAbiertos] = useState([]);
  const [buscar, setBuscar] = useState('');
  const [categoria, setCategoria] = useState('');
  const [carrito, setCarrito] = useState([]);

  const [destino, setDestino] = useState('VENTA_DIRECTA'); // VENTA_DIRECTA | CARGO_HABITACION
  const [folioIdHabitacion, setFolioIdHabitacion] = useState('');
  const [tipoCargo, setTipoCargo] = useState('PRODUCTO_POS');
  const [metodoPago, setMetodoPago] = useState('EFECTIVO');
  const [moneda, setMoneda] = useState('PEN');
  const [tipoCambio, setTipoCambio] = useState(1);
  const [numeroReferencia, setNumeroReferencia] = useState('');
  const [tipoComprobante, setTipoComprobante] = useState('TICKET');
  const [documentoCliente, setDocumentoCliente] = useState('00000000');
  const [nombreCliente, setNombreCliente] = useState('CLIENTE VARIOS');
  const [comprobanteEmitido, setComprobanteEmitido] = useState(null);

  const cargar = async () => {
    try {
      const [prods, folios] = await Promise.all([
        api.obtener('/productos?soloVendibles=true'),
        api.obtener('/folios?estado=ABIERTO')
      ]);
      setProductos(prods);
      const foliosHab = folios.filter((f) => f.tipoFolio !== 'VENTA_DIRECTA');
      setFoliosAbiertos(foliosHab);
      if (foliosHab.length > 0 && !folioIdHabitacion) {
        setFolioIdHabitacion(String(foliosHab[0].folioId));
      }
    } catch (err) {
      error(err.message);
    }
  };

  useEffect(() => {
    cargar();
  }, []);

  const agregarAlCarrito = (producto) => {
    setCarrito((prev) => {
      const existe = prev.find((i) => i.productoId === producto.productoId);
      if (existe) {
        if (existe.cantidad + 1 > producto.stockActual) {
          error(`Stock máximo disponible: ${producto.stockActual}`);
          return prev;
        }
        return prev.map((i) =>
          i.productoId === producto.productoId ? { ...i, cantidad: i.cantidad + 1 } : i
        );
      }
      return [...prev, { ...producto, cantidad: 1, descuento: 0 }];
    });
  };

  const cambiarCantidad = (productoId, nuevaCant) => {
    if (nuevaCant <= 0) {
      setCarrito((prev) => prev.filter((i) => i.productoId !== productoId));
      return;
    }
    const prod = productos.find((p) => p.productoId === productoId);
    if (prod && nuevaCant > prod.stockActual) {
      error(`Stock disponible: ${prod.stockActual}`);
      return;
    }
    setCarrito((prev) => prev.map((i) => (i.productoId === productoId ? { ...i, cantidad: nuevaCant } : i)));
  };

  const totalCarrito = carrito.reduce((acc, i) => acc + (i.cantidad * i.precioVenta - (i.descuento || 0)), 0);

  const procesarVenta = async (e) => {
    e.preventDefault();
    if (carrito.length === 0) {
      error('Agregue productos al carrito.');
      return;
    }

    try {
      const payload = {
        folioIdHabitacion: destino === 'CARGO_HABITACION' ? Number(folioIdHabitacion) : null,
        huespedId: null,
        tipoCargo: destino === 'CARGO_HABITACION' ? tipoCargo : 'PRODUCTO_POS',
        items: carrito.map((i) => ({
          productoId: i.productoId,
          cantidad: i.cantidad,
          descuento: Number(i.descuento || 0)
        })),
        cobrarInmediato: destino === 'VENTA_DIRECTA',
        metodoPago: destino === 'VENTA_DIRECTA' ? metodoPago : null,
        moneda: destino === 'VENTA_DIRECTA' ? moneda : null,
        tipoCambio: destino === 'VENTA_DIRECTA' ? Number(tipoCambio) : null,
        numeroReferencia: numeroReferencia || null,
        tipoComprobante: destino === 'VENTA_DIRECTA' && tipoComprobante ? tipoComprobante : null,
        documentoCliente,
        nombreCliente
      };

      const res = await api.enviar('/inventario/pos/venta', payload);
      exito(destino === 'CARGO_HABITACION'
        ? `Cargado al Folio #${res.folioId} correctamente.`
        : `Venta directa registrada por ${formatearMoneda(res.totalCargos)}.`);

      if (res.comprobante) {
        setComprobanteEmitido({
          ...res.comprobante,
          folioId: res.folioId,
          documentoCliente,
          nombreCliente,
          subtotal: Number((res.comprobante.total / 1.18).toFixed(2)),
          impuesto: Number((res.comprobante.total - res.comprobante.total / 1.18).toFixed(2)),
          estado: 'EMITIDO',
          fechaEmision: new Date().toISOString()
        });
      }

      setCarrito([]);
      setNumeroReferencia('');
      cargar();
    } catch (err) {
      error(err.message);
    }
  };

  const categorias = [...new Set(productos.map((p) => p.categoria))];
  const filtrados = productos.filter((p) => {
    if (categoria && p.categoria !== categoria) return false;
    if (buscar) {
      const t = buscar.toLowerCase();
      return p.nombre.toLowerCase().includes(t) || (p.codigoBarras || '').toLowerCase().includes(t);
    }
    return true;
  });

  return (
    <div className="pos-disposicion">
      <div>
        <div className="tarjeta" style={{ marginBottom: 14 }}>
          <div className="barra-filtros" style={{ marginBottom: 0 }}>
            <input
              className="campo-entrada"
              style={{ flex: '1 1 220px' }}
              placeholder="Buscar producto o escanear código de barras..."
              value={buscar}
              onChange={(e) => setBuscar(e.target.value)}
            />
            <select className="campo-seleccion" style={{ width: 180 }} value={categoria} onChange={(e) => setCategoria(e.target.value)}>
              <option value="">Todas las categorías</option>
              {categorias.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>

        <div className="pos-grilla-productos">
          {filtrados.map((p) => (
            <button
              key={p.productoId}
              type="button"
              className="pos-tarjeta-producto"
              disabled={p.stockActual <= 0}
              onClick={() => agregarAlCarrito(p)}
            >
              <span style={{ fontSize: 11, color: 'var(--texto-tenue)', fontWeight: 700 }}>{p.categoria}</span>
              <span style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--texto-principal)' }}>{p.nombre}</span>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: 6 }}>
                <strong style={{ color: 'var(--color-primario)', fontSize: 15 }} className="numeros-tabulares">
                  {formatearMoneda(p.precioVenta)}
                </strong>
                <span className={`insignia ${p.stockActual <= p.stockMinimo ? 'insignia-peligro' : 'insignia-exito'}`}>
                  Stock: {p.stockActual}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="tarjeta pos-carrito">
        <div className="tarjeta-encabezado">
          <h3 className="tarjeta-titulo" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <ShoppingBag size={17} /> Detalle de Venta
          </h3>
          {carrito.length > 0 && (
            <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => setCarrito([])}>
              Limpiar
            </button>
          )}
        </div>

        {carrito.length === 0 ? (
          <p style={{ color: 'var(--texto-tenue)', margin: '12px 0' }}>Seleccione productos de la tienda o minibar.</p>
        ) : (
          <div style={{ marginBottom: 14 }}>
            {carrito.map((item) => (
              <div key={item.productoId} className="pos-item-carrito">
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{item.nombre}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--texto-tenue)' }}>
                    {formatearMoneda(item.precioVenta)} c/u
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="number"
                    min="1"
                    className="campo-entrada"
                    style={{ width: 58, padding: '4px 6px' }}
                    value={item.cantidad}
                    onChange={(e) => cambiarCantidad(item.productoId, Number(e.target.value))}
                  />
                  <strong style={{ width: 68, textAlign: 'right' }} className="numeros-tabulares">
                    {formatearMoneda(item.cantidad * item.precioVenta)}
                  </strong>
                  <button
                    type="button"
                    className="boton boton-secundario boton-pequeno"
                    onClick={() => cambiarCantidad(item.productoId, 0)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 17, fontWeight: 800, padding: '10px 0', borderTop: '2px solid var(--borde-suave)', marginBottom: 14 }} className="numeros-tabulares">
          <span>Total</span>
          <span>{formatearMoneda(totalCarrito)}</span>
        </div>

        <form onSubmit={procesarVenta}>
          <div className="campo-grupo">
            <label className="campo-etiqueta">Tipo de Operación</label>
            <select className="campo-seleccion" value={destino} onChange={(e) => setDestino(e.target.value)}>
              <option value="VENTA_DIRECTA">Venta Directa (Contado)</option>
              <option value="CARGO_HABITACION">Cargar a Cuenta de Habitación</option>
            </select>
          </div>

          {destino === 'CARGO_HABITACION' ? (
            <>
              <div className="campo-grupo">
                <label className="campo-etiqueta">Folio / Habitación Ocupada</label>
                <select className="campo-seleccion" value={folioIdHabitacion} onChange={(e) => setFolioIdHabitacion(e.target.value)} required>
                  <option value="">Seleccione folio...</option>
                  {foliosAbiertos.map((f) => (
                    <option key={f.folioId} value={f.folioId}>
                      Folio #{f.folioId} · {f.habitacionNumero ? `Hab. ${f.habitacionNumero}` : f.codigoReserva} · {f.huesped}
                    </option>
                  ))}
                </select>
              </div>
              <div className="campo-grupo">
                <label className="campo-etiqueta">Origen del Consumo</label>
                <select className="campo-seleccion" value={tipoCargo} onChange={(e) => setTipoCargo(e.target.value)}>
                  <option value="PRODUCTO_POS">Tienda Recepción (POS)</option>
                  <option value="MINIBAR">Minibar de Habitación</option>
                </select>
              </div>
            </>
          ) : (
            <>
              <div className="fila-formulario">
                <div className="campo-grupo">
                  <label className="campo-etiqueta">Método de Pago</label>
                  <select className="campo-seleccion" value={metodoPago} onChange={(e) => setMetodoPago(e.target.value)}>
                    <option value="EFECTIVO">EFECTIVO</option>
                    <option value="TARJETA_POS">TARJETA POS</option>
                    <option value="YAPE_PLIN">YAPE / PLIN</option>
                    <option value="TRANSFERENCIA">TRANSFERENCIA</option>
                  </select>
                </div>
                <div className="campo-grupo">
                  <label className="campo-etiqueta">Moneda</label>
                  <select
                    className="campo-seleccion"
                    value={moneda}
                    onChange={(e) => {
                      setMoneda(e.target.value);
                      setTipoCambio(e.target.value === 'PEN' ? 1 : 3.75);
                    }}
                  >
                    <option value="PEN">PEN (S/)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
              </div>

              {moneda !== 'PEN' && (
                <div className="campo-grupo">
                  <label className="campo-etiqueta">Tipo de Cambio</label>
                  <input type="number" step="0.0001" className="campo-entrada" value={tipoCambio} onChange={(e) => setTipoCambio(e.target.value)} />
                </div>
              )}

              {metodoPago !== 'EFECTIVO' && (
                <div className="campo-grupo">
                  <label className="campo-etiqueta">N° Operación / Referencia</label>
                  <input className="campo-entrada" value={numeroReferencia} onChange={(e) => setNumeroReferencia(e.target.value)} />
                </div>
              )}

              <div className="fila-formulario">
                <div className="campo-grupo">
                  <label className="campo-etiqueta">Comprobante</label>
                  <select className="campo-seleccion" value={tipoComprobante} onChange={(e) => setTipoComprobante(e.target.value)}>
                    <option value="TICKET">TICKET</option>
                    <option value="BOLETA">BOLETA</option>
                    <option value="FACTURA">FACTURA</option>
                    <option value="">Sin comprobante</option>
                  </select>
                </div>
                <div className="campo-grupo">
                  <label className="campo-etiqueta">Doc. Cliente</label>
                  <input className="campo-entrada" value={documentoCliente} onChange={(e) => setDocumentoCliente(e.target.value)} />
                </div>
              </div>
              <div className="campo-grupo">
                <label className="campo-etiqueta">Nombre / Razón Social</label>
                <input className="campo-entrada" value={nombreCliente} onChange={(e) => setNombreCliente(e.target.value)} />
              </div>
            </>
          )}

          <button type="submit" className="boton boton-primario" style={{ width: '100%' }}>
            <CheckCircle2 size={16} />
            {destino === 'CARGO_HABITACION' ? 'Cargar a Habitación' : 'Cobrar y Emitir'}
          </button>
        </form>
      </div>

      <ComprobanteImprimible comprobante={comprobanteEmitido} alCerrar={() => setComprobanteEmitido(null)} />
    </div>
  );
}
