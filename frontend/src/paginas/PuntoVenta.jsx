import React, { useEffect, useState } from 'react';
import { ShoppingBag, Trash2, CheckCircle2, ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '../servicios/clienteApi';
import { usarNotificaciones } from '../contextos/ContextoNotificaciones';
import ComprobanteImprimible from '../componentes/ComprobanteImprimible';
import { formatearMoneda } from '../utilidades/formato';
import './PuntoVenta.css';

export default function PuntoVenta() {
  const { exito, error } = usarNotificaciones();

  const [productos, setProductos] = useState([]);
  const [foliosAbiertos, setFoliosAbiertos] = useState([]);
  const [buscar, setBuscar] = useState('');
  const [categoria, setCategoria] = useState('');
  const [pagina, setPagina] = useState(1);
  const [carrito, setCarrito] = useState([]);

  const [destino, setDestino] = useState('VENTA_DIRECTA'); // VENTA_DIRECTA | CARGO_HABITACION
  const [folioIdHabitacion, setFolioIdHabitacion] = useState('');
  const [tipoCargo, setTipoCargo] = useState('PRODUCTO_POS');
  const [metodoPago, setMetodoPago] = useState('EFECTIVO');
  const [moneda, setMoneda] = useState('PEN');
  const [tipoCambio, setTipoCambio] = useState(1);
  const [configTc, setConfigTc] = useState({ usd: 3.75, eur: 4.05 });
  const [numeroReferencia, setNumeroReferencia] = useState('');
  const [tipoComprobante, setTipoComprobante] = useState('TICKET');
  const [documentoCliente, setDocumentoCliente] = useState('00000000');
  const [nombreCliente, setNombreCliente] = useState('CLIENTE VARIOS');
  const [dineroRecibido, setDineroRecibido] = useState('');
  const [comprobanteEmitido, setComprobanteEmitido] = useState(null);

  const cargar = async () => {
    try {
      const [prods, folios, cfg] = await Promise.all([
        api.obtener('/productos?soloVendibles=true&ordenarPorVentas=true'),
        api.obtener('/folios?estado=ABIERTO'),
        api.obtener('/configuracion').catch(() => null)
      ]);
      setProductos(prods);
      const foliosHab = folios.filter((f) => f.tipoFolio !== 'VENTA_DIRECTA');
      setFoliosAbiertos(foliosHab);
      if (foliosHab.length > 0 && !folioIdHabitacion) {
        setFolioIdHabitacion(String(foliosHab[0].folioId));
      }
      if (cfg) {
        setConfigTc({
          usd: Number(cfg.tipoCambioUsd) > 0 ? Number(cfg.tipoCambioUsd) : 3.75,
          eur: Number(cfg.tipoCambioEur) > 0 ? Number(cfg.tipoCambioEur) : 4.05
        });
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
  const mostrarIgv = destino === 'VENTA_DIRECTA' && (tipoComprobante === 'BOLETA' || tipoComprobante === 'FACTURA');
  const subtotalCarrito = mostrarIgv ? Number((totalCarrito / 1.18).toFixed(2)) : totalCarrito;
  const igvCarrito = mostrarIgv ? Number((totalCarrito - subtotalCarrito).toFixed(2)) : 0;

  const tcEfectivo = moneda === 'PEN' ? 1 : (Number(tipoCambio) > 0 ? Number(tipoCambio) : 1);
  const totalEnMonedaPago = moneda === 'PEN' ? totalCarrito : Number((totalCarrito / tcEfectivo).toFixed(2));
  const tieneDineroRecibido = dineroRecibido !== '' && !Number.isNaN(Number(dineroRecibido));
  const recibidoNumerico = tieneDineroRecibido ? Number(dineroRecibido) : 0;
  const recibidoEnSoles = Number((recibidoNumerico * tcEfectivo).toFixed(2));
  const diferenciaSoles = Number((recibidoEnSoles - totalCarrito).toFixed(2));

  const seleccionarTipoComprobante = (nuevoTipo) => {
    setTipoComprobante(nuevoTipo);
    if (nuevoTipo === 'FACTURA') {
      if (documentoCliente === '00000000') setDocumentoCliente('');
      if (nombreCliente === 'CLIENTE VARIOS') setNombreCliente('');
    } else if (nuevoTipo === 'TICKET') {
      if (!documentoCliente.trim()) setDocumentoCliente('00000000');
      if (!nombreCliente.trim()) setNombreCliente('CLIENTE VARIOS');
    } else if (nuevoTipo === 'BOLETA') {
      if (documentoCliente === '00000000') setDocumentoCliente('');
      if (nombreCliente === 'CLIENTE VARIOS') setNombreCliente('');
    }
  };

  const procesarVenta = async (e) => {
    e.preventDefault();
    if (carrito.length === 0) {
      error('Agregue productos al carrito.');
      return;
    }

    if (destino === 'VENTA_DIRECTA' && metodoPago === 'EFECTIVO' && tieneDineroRecibido && diferenciaSoles < -0.01) {
      error(`El monto recibido es insuficiente. Faltan ${formatearMoneda(Math.abs(diferenciaSoles))}.`);
      return;
    }

    if (destino === 'VENTA_DIRECTA' && tipoComprobante === 'FACTURA') {
      if (!/^\d{11}$/.test(documentoCliente.trim())) {
        error('Para emitir Factura, ingrese un RUC válido de 11 dígitos.');
        return;
      }
      if (!nombreCliente.trim()) {
        error('Para emitir Factura, ingrese la Razón Social del cliente.');
        return;
      }
    }

    try {
      const docFinal = documentoCliente.trim() || '00000000';
      const nombreFinal = nombreCliente.trim() || 'CLIENTE VARIOS';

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
        documentoCliente: docFinal,
        nombreCliente: nombreFinal
      };

      const res = await api.enviar('/inventario/pos/venta', payload);
      exito(destino === 'CARGO_HABITACION'
        ? `Cargado a la Cuenta #${res.folioId} correctamente.`
        : `Venta directa registrada por ${formatearMoneda(res.totalCargos)}.`);

      if (res.comprobante) {
        const esNotaVenta = res.comprobante.tipoComprobante === 'TICKET';
        const subtotalCalc = esNotaVenta
          ? res.comprobante.total
          : Number((res.comprobante.total / 1.18).toFixed(2));
        setComprobanteEmitido({
          ...res.comprobante,
          folioId: res.folioId,
          documentoCliente: docFinal,
          nombreCliente: nombreFinal,
          subtotal: subtotalCalc,
          impuesto: Number((res.comprobante.total - subtotalCalc).toFixed(2)),
          estado: 'EMITIDO',
          fechaEmision: new Date().toISOString(),
          items: res.comprobante.items || carrito.map((i) => ({
            descripcion: i.nombre,
            cantidad: i.cantidad,
            subtotal: Number((i.cantidad * i.precioVenta - (i.descuento || 0)).toFixed(2))
          }))
        });
      }

      setCarrito([]);
      setNumeroReferencia('');
      setDineroRecibido('');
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

  const PRODUCTOS_POR_PAGINA = 15; // 3 filas x 5 columnas
  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / PRODUCTOS_POR_PAGINA));
  const paginaSegura = Math.min(pagina, totalPaginas);
  const inicioPagina = (paginaSegura - 1) * PRODUCTOS_POR_PAGINA;
  const visibles = filtrados.slice(inicioPagina, inicioPagina + PRODUCTOS_POR_PAGINA);

  return (
    <div className="pos-disposicion">
      <div className="pos-catalogo-columna">
        <div className="tarjeta" style={{ marginBottom: 14 }}>
          <div className="barra-filtros" style={{ marginBottom: 0 }}>
            <input
              className="campo-entrada"
              style={{ flex: '1 1 220px' }}
              placeholder="Buscar producto o escanear código de barras..."
              value={buscar}
              onChange={(e) => {
                setBuscar(e.target.value);
                setPagina(1);
              }}
            />
            <select
              className="campo-seleccion"
              style={{ width: 180 }}
              value={categoria}
              onChange={(e) => {
                setCategoria(e.target.value);
                setPagina(1);
              }}
            >
              <option value="">Todas las categorías</option>
              {categorias.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>

        <div className="pos-grilla-productos">
          {visibles.map((p) => (
            <button
              key={p.productoId}
              type="button"
              className="pos-tarjeta-producto"
              disabled={p.stockActual <= 0}
              onClick={() => agregarAlCarrito(p)}
            >
              {p.fotoUrl && (
                <img src={p.fotoUrl} alt={p.nombre} className="pos-foto-producto" />
              )}
              <span style={{ fontSize: 11, color: 'var(--texto-tenue)', fontWeight: 700 }}>{p.categoria}</span>
              <span style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--texto-principal)' }}>{p.nombre}</span>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: 6 }}>
                <strong style={{ color: 'var(--texto-principal)', fontSize: 15 }} className="numeros-tabulares">
                  {formatearMoneda(p.precioVenta)}
                </strong>
                <span className={`insignia ${p.stockActual <= p.stockMinimo ? 'insignia-peligro' : 'insignia-exito'}`}>
                  Stock: {p.stockActual}
                </span>
              </div>
            </button>
          ))}
        </div>

        {filtrados.length === 0 ? (
          <div className="tarjeta pos-paginacion-vacia">
            No se encontraron productos con ese filtro.
          </div>
        ) : (
          <div className="pos-paginacion">
            <button
              type="button"
              className="boton boton-secundario boton-pequeno"
              disabled={paginaSegura <= 1}
              onClick={() => setPagina((prev) => Math.max(1, prev - 1))}
            >
              <ChevronLeft size={14} /> Anterior
            </button>
            <span className="pos-paginacion-info numeros-tabulares">
              Página {paginaSegura} de {totalPaginas} · {inicioPagina + 1}–{Math.min(inicioPagina + PRODUCTOS_POR_PAGINA, filtrados.length)} de {filtrados.length}
            </span>
            <button
              type="button"
              className="boton boton-secundario boton-pequeno"
              disabled={paginaSegura >= totalPaginas}
              onClick={() => setPagina((prev) => Math.min(totalPaginas, prev + 1))}
            >
              Siguiente <ChevronRight size={14} />
            </button>
          </div>
        )}
      </div>

      <form className="tarjeta pos-carrito" onSubmit={procesarVenta}>
        <div className="tarjeta-encabezado" style={{ flexShrink: 0, marginBottom: 10 }}>
          <h3 className="tarjeta-titulo" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <ShoppingBag size={17} /> Detalle de Venta
          </h3>
          <select
            className="campo-seleccion pos-select-operacion"
            aria-label="Tipo de Operación"
            value={destino}
            onChange={(e) => setDestino(e.target.value)}
          >
            <option value="VENTA_DIRECTA">Venta Directa</option>
            <option value="CARGO_HABITACION">Cargar a Habitación</option>
          </select>
        </div>

        <div className="pos-cabecera-carrito">
          {destino === 'CARGO_HABITACION' ? (
            <div className="pos-fila-compacta habitacion">
              <select
                className="campo-seleccion"
                aria-label="Cuenta o habitación ocupada"
                value={folioIdHabitacion}
                onChange={(e) => setFolioIdHabitacion(e.target.value)}
                required
              >
                <option value="">Cuenta o habitación...</option>
                {foliosAbiertos.map((f) => (
                  <option key={f.folioId} value={f.folioId}>
                    #{f.folioId} · {f.habitacionNumero ? `Hab. ${f.habitacionNumero}` : f.codigoReserva} · {f.huesped}
                  </option>
                ))}
              </select>
              <select
                className="campo-seleccion"
                aria-label="Origen del consumo"
                value={tipoCargo}
                onChange={(e) => setTipoCargo(e.target.value)}
              >
                <option value="PRODUCTO_POS">Tienda (POS)</option>
                <option value="MINIBAR">Minibar</option>
              </select>
            </div>
          ) : (
            <>
              <div className="pos-segmento tres primario" role="group" aria-label="Tipo de Comprobante">
                {[
                  { valor: 'TICKET', etiqueta: 'Nota de Venta' },
                  { valor: 'BOLETA', etiqueta: 'Boleta' },
                  { valor: 'FACTURA', etiqueta: 'Factura' }
                ].map((op) => (
                  <button
                    key={op.valor}
                    type="button"
                    className={`pos-segmento-btn ${tipoComprobante === op.valor ? 'activo' : ''}`}
                    onClick={() => seleccionarTipoComprobante(op.valor)}
                  >
                    {op.etiqueta}
                  </button>
                ))}
              </div>

              <div className="pos-fila-compacta cliente">
                <input
                  className="campo-entrada"
                  aria-label={tipoComprobante === 'FACTURA' ? 'RUC Cliente' : 'DNI / Documento Cliente'}
                  placeholder={tipoComprobante === 'FACTURA' ? 'RUC (11 dígitos)' : 'DNI / Doc. (opcional)'}
                  value={documentoCliente}
                  onChange={(e) => setDocumentoCliente(e.target.value)}
                />
                <input
                  className="campo-entrada"
                  aria-label={tipoComprobante === 'FACTURA' ? 'Razón Social' : 'Nombre Cliente'}
                  placeholder={tipoComprobante === 'FACTURA' ? 'Razón Social' : 'Nombre / CLIENTE VARIOS'}
                  value={nombreCliente}
                  onChange={(e) => setNombreCliente(e.target.value)}
                />
              </div>

              <div className="pos-fila-compacta pago">
                <select
                  className="campo-seleccion"
                  aria-label="Método de Pago"
                  value={metodoPago}
                  onChange={(e) => {
                    setMetodoPago(e.target.value);
                    setDineroRecibido('');
                  }}
                >
                  <option value="EFECTIVO">Efectivo</option>
                  <option value="TARJETA_POS">Tarjeta POS</option>
                  <option value="YAPE_PLIN">Yape / Plin</option>
                  <option value="TRANSFERENCIA">Transferencia</option>
                </select>

                <select
                  className="campo-seleccion"
                  aria-label="Moneda"
                  value={moneda}
                  onChange={(e) => {
                    const nuevaMon = e.target.value;
                    setMoneda(nuevaMon);
                    setTipoCambio(nuevaMon === 'PEN' ? 1 : nuevaMon === 'EUR' ? configTc.eur : configTc.usd);
                    setDineroRecibido('');
                  }}
                >
                  <option value="PEN">PEN (S/)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                </select>

                {moneda !== 'PEN' && (
                  <label className="pos-campo-prefijo" title="Configurado por el Administrador en Usuarios y Registro → Configuración">
                    <span>T.C.</span>
                    <input
                      type="number"
                      step="0.0001"
                      value={tipoCambio}
                      readOnly
                    />
                  </label>
                )}

                {metodoPago !== 'EFECTIVO' && (
                  <input
                    className="campo-entrada"
                    aria-label="Número de operación"
                    placeholder="N° Operación"
                    value={numeroReferencia}
                    onChange={(e) => setNumeroReferencia(e.target.value)}
                  />
                )}
              </div>
            </>
          )}
        </div>

        <div className="pos-lista-carrito">
          {carrito.length === 0 ? (
            <div className="pos-carrito-vacio">
              <ShoppingBag size={30} style={{ opacity: 0.35 }} />
              <p style={{ margin: 0 }}>Seleccione productos de la tienda o minibar para agregarlos a la venta.</p>
            </div>
          ) : (
            carrito.map((item) => (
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
            ))
          )}
        </div>

        <div className="pos-pie-carrito">
          <div className="pos-resumen-totales numeros-tabulares">
            {mostrarIgv && (
              <>
                <div className="pos-fila-subtotal">
                  <span>Op. Gravada (Subtotal)</span>
                  <span>{formatearMoneda(subtotalCarrito)}</span>
                </div>
                <div className="pos-fila-subtotal">
                  <span>IGV (18%)</span>
                  <span>{formatearMoneda(igvCarrito)}</span>
                </div>
              </>
            )}
            <div className="pos-fila-total">
              <span>Total</span>
              <span>{formatearMoneda(totalCarrito)}</span>
            </div>
          </div>

          {destino === 'VENTA_DIRECTA' && metodoPago === 'EFECTIVO' && (
            <div className="pos-bloque-vuelto numeros-tabulares">
              <div className="pos-caja-vuelto">
                <label className="pos-campo-prefijo">
                  <span>{moneda === 'USD' ? 'Recibido $' : 'Recibido S/'}</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder={totalEnMonedaPago > 0 ? totalEnMonedaPago.toFixed(2) : '0.00'}
                    value={dineroRecibido}
                    onChange={(e) => setDineroRecibido(e.target.value)}
                  />
                </label>

                <div className="pos-vuelto-resultado">
                  {tieneDineroRecibido ? (
                    diferenciaSoles >= 0 ? (
                      <span className="pos-vuelto-ok">
                        Vuelto: <strong>{formatearMoneda(diferenciaSoles)}</strong>
                      </span>
                    ) : (
                      <span className="pos-vuelto-falta">
                        Falta: <strong>{formatearMoneda(Math.abs(diferenciaSoles))}</strong>
                      </span>
                    )
                  ) : moneda === 'USD' && totalCarrito > 0 ? (
                    <span>
                      Total USD: <strong>{formatearMoneda(totalEnMonedaPago, 'USD')}</strong>
                    </span>
                  ) : (
                    <span>
                      Vuelto: <strong>{formatearMoneda(0)}</strong>
                    </span>
                  )}
                </div>
              </div>

              {moneda === 'USD' && tieneDineroRecibido && (
                <div className="pos-vuelto-equivalencia">
                  {formatearMoneda(recibidoNumerico, 'USD')} × {tcEfectivo} = {formatearMoneda(recibidoEnSoles)}
                  {totalCarrito > 0 ? ` (Total: ${formatearMoneda(totalEnMonedaPago, 'USD')})` : ''}
                </div>
              )}
            </div>
          )}

          <button type="submit" className="boton boton-primario" style={{ width: '100%' }}>
            <CheckCircle2 size={16} />
            {destino === 'CARGO_HABITACION' ? 'Cargar a Habitación' : 'Cobrar y Emitir'}
          </button>
        </div>
      </form>

      <ComprobanteImprimible comprobante={comprobanteEmitido} alCerrar={() => setComprobanteEmitido(null)} />
    </div>
  );
}
