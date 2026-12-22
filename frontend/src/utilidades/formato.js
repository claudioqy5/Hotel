export function formatearMoneda(valor, moneda = 'PEN') {
  const numero = Number(valor || 0);
  const simbolo = moneda === 'USD' ? '$ ' : moneda === 'EUR' ? '€ ' : 'S/ ';
  return `${simbolo}${numero.toLocaleString('es-PE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

export function formatearFecha(fecha) {
  if (!fecha) return '-';
  const d = new Date(fecha);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

export function formatearHora(fecha) {
  if (!fecha) return '-';
  const d = new Date(fecha);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleTimeString('es-PE', {
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function formatearFechaHora(fecha) {
  if (!fecha) return '-';
  const d = new Date(fecha);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function fechaInputHoy(diasDesfase = 0) {
  const d = new Date();
  d.setDate(d.getDate() + diasDesfase);
  const anio = d.getFullYear();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

export function fechaHoraInputLocal(diasDesfase = 0, hora = 14) {
  const d = new Date();
  d.setDate(d.getDate() + diasDesfase);
  d.setHours(hora, 0, 0, 0);
  const anio = d.getFullYear();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${anio}-${mes}-${dia}T${hh}:${mm}`;
}

export function exportarCsv(nombreArchivo, columnas, filas) {
  const escapar = (val) => {
    const texto = val === null || val === undefined ? '' : String(val);
    return `"${texto.replace(/"/g, '""')}"`;
  };

  const cabecera = columnas.map((c) => escapar(c.etiqueta)).join(',');
  const cuerpo = filas.map((fila) =>
    columnas.map((c) => escapar(fila[c.clave])).join(',')
  );

  const contenido = '\uFEFF' + [cabecera, ...cuerpo].join('\r\n');
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(new Blob([contenido], { type: 'text/csv;charset=utf-8;' }));
  enlace.download = nombreArchivo;
  document.body.appendChild(enlace);
  enlace.click();
  document.body.removeChild(enlace);
}

export const ROLES_POR_RUTA = {
  '/': ['ADMINISTRADOR', 'RECEPCIONISTA', 'HOUSEKEEPING', 'MANTENIMIENTO'],
  '/rack': ['ADMINISTRADOR', 'RECEPCIONISTA'],
  '/habitaciones': ['ADMINISTRADOR', 'RECEPCIONISTA', 'HOUSEKEEPING', 'MANTENIMIENTO'],
  '/huespedes': ['ADMINISTRADOR', 'RECEPCIONISTA'],
  '/punto-venta': ['ADMINISTRADOR', 'RECEPCIONISTA'],
  '/inventario': ['ADMINISTRADOR', 'RECEPCIONISTA', 'HOUSEKEEPING'],
  '/folios': ['ADMINISTRADOR', 'RECEPCIONISTA'],
  '/caja': ['ADMINISTRADOR', 'RECEPCIONISTA'],
  '/operacion': ['ADMINISTRADOR', 'RECEPCIONISTA', 'HOUSEKEEPING', 'MANTENIMIENTO'],
  '/reportes': ['ADMINISTRADOR', 'RECEPCIONISTA'],
  '/seguridad': ['ADMINISTRADOR']
};

export function tieneAcceso(rol, ruta) {
  const permitidos = ROLES_POR_RUTA[ruta];
  if (!permitidos) return true;
  return permitidos.includes(rol);
}

export function etiquetaTipoCuenta(tipo) {
  const mapa = {
    INDIVIDUAL: 'Por Habitación',
    MAESTRO: 'Grupal Unificada',
    VENTA_DIRECTA: 'Venta Directa'
  };
  return mapa[tipo] || tipo;
}

export function convertirImagenADataUrl(archivo, maximoLado = 480, calidad = 0.82) {
  return new Promise((resolver, rechazar) => {
    if (!archivo || !archivo.type.startsWith('image/')) {
      rechazar(new Error('Seleccione un archivo de imagen válido (JPG, PNG o WebP).'));
      return;
    }
    if (archivo.size > 8 * 1024 * 1024) {
      rechazar(new Error('La imagen no debe superar los 8 MB.'));
      return;
    }

    const urlTemporal = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(urlTemporal);
      const escala = Math.min(1, maximoLado / Math.max(img.width, img.height));
      const ancho = Math.max(1, Math.round(img.width * escala));
      const alto = Math.max(1, Math.round(img.height * escala));

      const lienzo = document.createElement('canvas');
      lienzo.width = ancho;
      lienzo.height = alto;
      const ctx = lienzo.getContext('2d');
      ctx.drawImage(img, 0, 0, ancho, alto);

      const webp = lienzo.toDataURL('image/webp', calidad);
      if (webp.startsWith('data:image/webp')) {
        resolver(webp);
      } else {
        resolver(lienzo.toDataURL('image/jpeg', calidad));
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(urlTemporal);
      rechazar(new Error('No se pudo procesar la imagen seleccionada.'));
    };
    img.src = urlTemporal;
  });
}
