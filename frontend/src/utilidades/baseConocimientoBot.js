function normalizarTexto(texto) {
  return String(texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const TEMAS = [
  {
    id: 'caja',
    titulo: 'Caja y Turnos',
    ruta: '/caja',
    roles: ['ADMINISTRADOR', 'RECEPCIONISTA'],
    palabras: [
      'caja', 'turno', 'turnos', 'apertura', 'abrir caja', 'cerrar caja', 'cierre',
      'cuadre', 'arqueo', 'sencillo', 'dinero inicial', 'efectivo', 'caja chica',
      'egreso', 'diferencia', 'sobrante', 'faltante', 'entregar', 'cajero', 'cajera',
      'rendir cuentas', 'sin turno'
    ],
    respuesta:
      '**Caja y Turnos** controla el efectivo de cada turno y permite rendir cuentas al administrador:\n' +
      '1. **Abrir turno:** cada cajero debe abrir su **propio turno** indicando el dinero inicial (sencillo). Sin turno propio abierto no puede registrar cobros ni movimientos de caja chica.\n' +
      '2. **Durante el turno:** registra automáticamente pagos en efectivo, tarjeta, Yape/Plin y transferencia, además de ingresos/egresos de **caja chica**.\n' +
      '3. **Cerrar turno (Cuadre de caja):** al presionar **Cerrar Turno**, muestra cuánto efectivo se debe entregar al administrador (`Inicial + Ingresos efectivo − Egresos caja chica`), el desglose por forma de pago y la **diferencia** contra el dinero contado.\n' +
      '4. **Historial:** el **ADMINISTRADOR** puede ver todos los turnos de todos los cajeros, abrir **Ver cuadre** y cerrar cualquier turno que haya quedado abierto.'
  },
  {
    id: 'resumen',
    titulo: 'Resumen del Día',
    ruta: '/',
    roles: ['ADMINISTRADOR', 'RECEPCIONISTA', 'HOUSEKEEPING', 'MANTENIMIENTO'],
    palabras: [
      'resumen', 'inicio', 'principal', 'panel', 'dashboard', 'cards', 'tarjetas',
      'dinero entrante', 'bodega', 'porcentaje', 'ocupacion', 'grafico', 'afluencia',
      'vencidas', 'llegadas', 'salidas', 'filtro de fecha', 'stock bajo', 'agotarse'
    ],
    respuesta:
      '**Resumen del Día** muestra la vista general del hotel para la fecha seleccionada en el filtro superior:\n' +
      '• **5 tarjetas principales:** Disponibles, Ocupadas, % de Ocupación, Dinero Entrante Habitación y Dinero Entrante Bodega (ventas directas de tienda).\n' +
      '• **Gráfico 24h (Ingresos vs Salidas vs Vencidas):** permite ver los horarios de mayor movimiento y listar las llegadas, salidas o estadías vencidas.\n' +
      '• **Alertas rápidas:** Productos por agotarse, fallas por arreglar y notas entre turnos.'
  },
  {
    id: 'calendario',
    titulo: 'Calendario y Reservas',
    ruta: '/rack',
    roles: ['ADMINISTRADOR', 'RECEPCIONISTA'],
    palabras: [
      'calendario', 'reserva', 'reservas', 'rack', 'nueva reserva', 'ingreso directo',
      'walk in', 'sin reserva', 'check in', 'checkin', 'check out', 'checkout',
      'cambiar habitacion', 'llaves', 'cochera', 'acompanante', 'resumen mensual',
      'listado de reservas', 'bloques', 'azul', 'rojo', 'amarillo', 'conflicto'
    ],
    respuesta:
      '**Calendario y Reservas** gestiona todo el ciclo de estadías:\n' +
      '• **Nueva Reserva / Ingreso Directo (sin reserva):** primero eliges el tipo de habitación, luego la habitación disponible. El sistema calcula el precio automáticamente combinando tarifas (`24h`, `12h`, `4h`, etc.).\n' +
      '• **Colores en el calendario:** azul (`HOSPEDADO`), ámbar (`CONFIRMADA`), gris (`PENDIENTE`), verde agua (`Tolerancia`) y **rojo** (todos los días excedidos después del vencimiento).\n' +
      '• **Al abrir una reserva:** puedes registrar ingreso, ver la cuenta al lado derecho (`Ver cuenta`), entregar llaves/cochera, agregar acompañantes, cambiar de habitación o registrar la salida.'
  },
  {
    id: 'contador_tiempo_extra',
    titulo: 'Contador en vivo, tolerancia y tiempo extra',
    ruta: '/rack',
    roles: ['ADMINISTRADOR', 'RECEPCIONISTA'],
    palabras: [
      'contador', 'cronometro', 'reloj', 'en vivo', 'cuenta regresiva', 'tiempo restante',
      'tiempo extra', 'excedido', 'excedida', 'vencido', 'vencida', 'tolerancia',
      'minutos de gracia', 'early', 'late', 'cobro automatico', 'cargar a cuenta'
    ],
    respuesta:
      'Así funciona el control de tiempo en **Calendario y Reservas**:\n' +
      '• **Contador en vivo (`HH:MM:SS`):** muestra cuánto tiempo le queda a cada huésped `HOSPEDADO`, tanto en su bloque azul como en la columna izquierda de la habitación.\n' +
      '• **Tolerancia:** al llegar a la hora de salida, el sistema da un plazo de gracia (por defecto `15 min`, configurable por el **ADMINISTRADOR** en *Usuarios y Registro → Configuración*) mostrando `Tol. MM:SS` sin marcarla vencida ni cobrar extra.\n' +
      '• **Tiempo extra automático:** si supera la tolerancia, el calendario pinta de rojo los días excedidos y calcula el monto exacto con las tarifas de esa habitación. Puedes cargarlo con **"Cargar a cuenta"** o se calcula automáticamente al intentar **"Registrar Salida"**.'
  },
  {
    id: 'salida_observacion',
    titulo: 'Registrar salida y observaciones del huésped',
    ruta: '/rack',
    roles: ['ADMINISTRADOR', 'RECEPCIONISTA'],
    palabras: [
      'registrar salida', 'salida', 'comentario', 'observacion', 'observaciones',
      'advertencia', 'mal comportamiento', 'roto', 'dano', 'daño', 'buena', 'mala',
      'nota huesped', 'proxima vez', 'referencia', 'desocupar'
    ],
    respuesta:
      'Al presionar **"Registrar Salida"** en una reserva `HOSPEDADO`:\n' +
      '• Primero verifica que no haya tiempo extra pendiente ni saldo por cobrar (`S/ 0.00`).\n' +
      '• Se abre un modal donde puedes dejar una **observación opcional** sobre el huésped: **Buena**, **Mala / Advertencia** (daños, deuda, mal comportamiento) o **Nota general**.\n' +
      '• Esa nota se guarda en el perfil del cliente y aparecerá como alerta de color en sus **próximas reservas**, en el detalle de estadía y en **Clientes**.'
  },
  {
    id: 'habitaciones',
    titulo: 'Habitaciones y Precios',
    ruta: '/habitaciones',
    roles: ['ADMINISTRADOR', 'RECEPCIONISTA', 'HOUSEKEEPING', 'MANTENIMIENTO'],
    palabras: [
      'habitacion', 'habitaciones', 'limpieza', 'sucia', 'limpia', 'en limpieza',
      'bloqueada', 'disponible', 'switch', 'estado operativo', 'tarifa', 'tarifas',
      'precio', 'precios', 'tipo de habitacion', 'tipos y tarifas', 'lista de habitaciones',
      'piso', 'mantenimiento habitacion'
    ],
    respuesta:
      '**Habitaciones y Precios** reúne todo lo de habitaciones en 4 pestañas:\n' +
      '• **Control en Tiempo Real:** muestra cada habitación, el huésped actual (nombre, entrada y salida si está ocupada), el selector de **Limpieza** y el **switch superior `Disp. / Bloq.`** para habilitar o bloquear habitaciones libres.\n' +
      '• **Lista de Habitaciones:** tabla con **Editar**, **Desactivar / Activar** y **Eliminar** (solo visible para **ADMINISTRADOR** y bloqueado si la habitación está ocupada).\n' +
      '• **Tipos y Tarifas:** permite configurar los tipos de habitación y sus tarifas por horas (`4h`, `12h`, `24h`) o por noche.\n' +
      '• **Historial de Habitaciones:** detalle completo de todas las habitaciones usadas por rango de fechas, con exportación CSV.'
  },
  {
    id: 'clientes',
    titulo: 'Clientes (Huéspedes)',
    ruta: '/huespedes',
    roles: ['ADMINISTRADOR', 'RECEPCIONISTA'],
    palabras: [
      'cliente', 'clientes', 'huesped', 'huespedes', 'dni', 'pasaporte', 'ce',
      'nacionalidad', 'registrar huesped', 'directorio', 'editar cliente',
      'desactivar cliente', 'eliminar cliente'
    ],
    respuesta:
      '**Clientes** reúne todo lo relacionado a huéspedes en 2 pestañas:\n' +
      '• **Directorio de Clientes:** búsqueda por DNI, pasaporte, CE, nombres o apellidos; **Registrar**, **Editar**, **Desactivar / Activar**, **Eliminar** y gestión de observaciones (**Buena**, **Advertencia** o **Nota**).\n' +
      '• **Clientes Alojados:** historial de huéspedes alojados por rango de fechas, filtro Nacionales/Extranjeros y exportación CSV.'
  },
  {
    id: 'pos',
    titulo: 'Ventas (Tienda / Bodega)',
    ruta: '/punto-venta',
    roles: ['ADMINISTRADOR', 'RECEPCIONISTA'],
    palabras: [
      'pos', 'venta', 'ventas', 'tienda', 'bodega', 'carrito', 'venta directa',
      'cargar a habitacion', 'minibar', 'codigo de barras', 'vuelto', 'igv',
      'dolares', 'euros', 'usd', 'eur', 'pen', 'paginacion', 'mas vendidos',
      'siguiente', 'anterior', 'boleta', 'factura', 'nota de venta'
    ],
    respuesta:
      '**Ventas (Tienda)** sirve para vender productos de bodega/minibar:\n' +
      '• Muestra **3 filas (15 productos por página)** ordenados por los **más vendidos primero**, con búsqueda por nombre o código de barras y botones **Anterior / Siguiente**.\n' +
      '• En la parte superior derecha eliges **Venta Directa** (cobra al instante y emite `Nota de Venta`, `Boleta` o `Factura` con IGV) o **Cargar a Habitación** (agrega el consumo a la cuenta abierta del huésped).\n' +
      '• Calcula el **vuelto en soles** aunque paguen en **USD ($)** o **EUR (€)**, usando automáticamente el tipo de cambio configurado por el **ADMINISTRADOR**.'
  },
  {
    id: 'inventario',
    titulo: 'Productos y Almacén',
    ruta: '/inventario',
    roles: ['ADMINISTRADOR', 'RECEPCIONISTA', 'HOUSEKEEPING'],
    palabras: [
      'producto', 'productos', 'almacen', 'inventario', 'stock', 'kardex',
      'entradas y salidas', 'compra', 'merma', 'cortesia', 'uso interno',
      'foto', 'imagen producto', 'stock minimo', 'nuevo producto'
    ],
    respuesta:
      '**Productos y Almacén** controla el catálogo y el stock:\n' +
      '• **Productos y Artículos:** permite crear, editar (incluyendo foto), desactivar o eliminar productos, distinguir si son **Para Venta** o **Uso del Hotel**, y filtrar por stock mínimo.\n' +
      '• **Entradas y Salidas:** registra compras, pérdidas/dañados, regalos, uso interno o ajustes con historial completo.'
  },
  {
    id: 'cuentas',
    titulo: 'Cuentas y Cobros (Folios)',
    ruta: '/folios',
    roles: ['ADMINISTRADOR', 'RECEPCIONISTA'],
    palabras: [
      'cuenta', 'cuentas', 'cobro', 'cobros', 'folio', 'folios', 'pago', 'adelanto',
      'saldo', 'saldo pendiente', 'comprobante', 'emitir comprobante', 'cerrar cuenta',
      'anular', 'agregar cargo', 'descuento', 'nota de credito', 'imprimir'
    ],
    respuesta:
      '**Cuentas y Cobros** concentra los cargos, pagos y comprobantes de cada estadía o venta directa:\n' +
      '• **Registrar Pago:** agrega un adelanto o pago total en `PEN`, `USD` o `EUR` y reduce el saldo pendiente.\n' +
      '• **Emitir Comprobante:** genera `Nota de Venta`, `Boleta`, `Factura` o `Nota de Crédito` vinculada a los cargos elegidos. Incluye la casilla **"Cobrar ahora y descontar del saldo pendiente"** para cobrar y emitir en un solo paso.\n' +
      '• **¿Por qué no sale "Cerrar Cuenta"?** Mientras el huésped siga `HOSPEDADO`, la cuenta se mantiene abierta para ventas de último minuto y se cierra automáticamente al **Registrar Salida**.'
  },
  {
    id: 'configuracion',
    titulo: 'Configuración (Tolerancia y Tipo de Cambio)',
    ruta: '/seguridad',
    roles: ['ADMINISTRADOR'],
    palabras: [
      'configuracion', 'configurar', 'tipo de cambio', 'cambiar dolares', 'cambiar euros',
      'donde cambio', 'donde se cambia', 'donde se configura', 'editar tolerancia',
      'dolar', 'euro', 'tc', 't c', 'ajustes'
    ],
    respuesta:
      'La **Configuración General del Hotel** es exclusiva del **ADMINISTRADOR**:\n' +
      '• Ve a **Usuarios y Registro → pestaña `Configuración`**.\n' +
      '• Ahí puedes editar y guardar en la base de datos:\n' +
      '  - **Tolerancia de salida (minutos)**\n' +
      '  - **Tipo de cambio USD (S/)**\n' +
      '  - **Tipo de cambio EUR (S/)**\n' +
      '• Esos valores se jalan automáticamente en **Calendario y Reservas**, **Ventas (Tienda)** y **Cuentas y Cobros** en modo solo lectura.'
  },
  {
    id: 'operacion',
    titulo: 'Fallas, Notas y Objetos',
    ruta: '/operacion',
    roles: ['ADMINISTRADOR', 'RECEPCIONISTA', 'HOUSEKEEPING', 'MANTENIMIENTO'],
    palabras: [
      'falla', 'fallas', 'incidencia', 'mantenimiento', 'averia', 'reparacion',
      'nota', 'notas', 'bitacora', 'entre turnos', 'objeto', 'objetos', 'perdido',
      'perdidos', 'custodia', 'guardado', 'devuelto'
    ],
    respuesta:
      '**Fallas, Notas y Objetos** organiza la operación diaria del equipo:\n' +
      '• **Fallas por arreglar (Mantenimiento):** reporta averías con prioridad (`MEDIA`, `ALTA`, `URGENTE`) y opción de bloquear la habitación.\n' +
      '• **Notas entre turnos (Bitácora):** deja mensajes pendientes para el siguiente turno de recepción.\n' +
      '• **Objetos perdidos:** registra pertenencias olvidadas (`GUARDADO`, `DEVUELTO`, `DESCARTADO`).'
  },
  {
    id: 'reportes',
    titulo: 'Reportes y Ganancias',
    ruta: '/reportes',
    roles: ['ADMINISTRADOR', 'RECEPCIONISTA'],
    palabras: [
      'reporte', 'reportes', 'ganancia', 'ganancias', 'financiero', 'ingresos',
      'metricas', 'libro huespedes', 'historial habitaciones', 'csv', 'exportar',
      'todos los cajeros', 'cierres de caja'
    ],
    respuesta:
      '**Reportes y Ganancias** reúne los informes financieros y de rendimiento por rango de fechas:\n' +
      '• **Dinero y Cierres de Caja:** ingresos por rubro (hospedaje, tienda, otros), desglose por forma de pago y la tabla **Cierres de Caja por Turno** de todos los cajeros.\n' +
      '• **Ocupación y Reservas:** porcentaje de ocupación, tarifa promedio, cancelaciones y reservas por canal.\n' +
      '• **Productos y Ganancias:** productos más vendidos, ganancia estimada, pérdidas y uso interno.\n' +
      '*(Nota: **Clientes Alojados** está ahora en **Clientes**, y **Historial de Habitaciones** está ahora en **Habitaciones y Precios**.)*'
  },
  {
    id: 'seguridad',
    titulo: 'Usuarios, Roles y Auditoría',
    ruta: '/seguridad',
    roles: ['ADMINISTRADOR'],
    palabras: [
      'usuario', 'usuarios', 'rol', 'roles', 'permisos', 'clave', 'contrasena',
      'auditoria', 'historial de cambios', 'seguridad', 'administrador',
      'recepcionista', 'limpieza', 'housekeeping'
    ],
    respuesta:
      '**Usuarios y Registro** (solo **ADMINISTRADOR**) tiene 3 pestañas:\n' +
      '• **Usuarios y Roles:** crea, edita, activa/desactiva cuentas y restablece contraseñas. Los roles son **ADMINISTRADOR**, **RECEPCIONISTA**, **LIMPIEZA** y **MANTENIMIENTO**.\n' +
      '• **Historial de Cambios (Auditoría):** registra anulaciones, cambios de estado y acciones sensibles.\n' +
      '• **Configuración:** tolerancia de salida y tipos de cambio USD/EUR.'
  }
];

export const PREGUNTAS_SUGERIDAS = [
  '¿Para qué sirve Caja y Turnos?',
  '¿Cómo funciona el tiempo extra y tolerancia?',
  '¿Dónde cambio el tipo de cambio?',
  '¿Por qué no sale Cerrar Cuenta?',
  '¿Cómo guardo una observación del huésped?'
];

export function responderPreguntaBot(pregunta) {
  const consulta = normalizarTexto(pregunta);
  if (!consulta) {
    return {
      texto: 'Escríbeme tu duda sobre cualquier parte del sistema y te guío paso a paso.',
      tema: null
    };
  }

  if (/^(hola|buenas|buen dia|buenos dias|buenas tardes|buenas noches|hey|ayuda)$/.test(consulta)) {
    return {
      texto:
        '¡Hola! Soy el asistente del sistema. Puedo explicarte cómo funciona cualquier sección: **Caja y Turnos**, **Calendario y Reservas**, **Tiempo extra y tolerancia**, **Ventas (Tienda)**, **Cuentas y Cobros**, **Clientes**, **Habitaciones**, **Configuración** y **Reportes**.\n\n¿Qué te gustaría saber?',
      tema: null
    };
  }

  if (/^(gracias|muchas gracias|ok|listo|genial|perfecto|entendido)$/.test(consulta)) {
    return {
      texto: '¡Con gusto! Si te surge otra duda sobre el sistema, pregúntame aquí.',
      tema: null
    };
  }

  const tokensConsulta = consulta.split(' ').filter((w) => w.length >= 2);
  let mejorTema = null;
  let mejorPuntaje = 0;

  for (const tema of TEMAS) {
    let puntaje = 0;

    const tituloNorm = normalizarTexto(tema.titulo);
    if (consulta.includes(tituloNorm) || tituloNorm.includes(consulta)) {
      puntaje += 8;
    }

    for (const kw of tema.palabras) {
      const kwNorm = normalizarTexto(kw);
      if (consulta.includes(kwNorm)) {
        puntaje += kwNorm.includes(' ') ? 5 : 3;
      } else {
        for (const tok of tokensConsulta) {
          if (tok.length >= 4 && (kwNorm === tok || kwNorm.includes(tok))) {
            puntaje += 1;
          }
        }
      }
    }

    if (puntaje > mejorPuntaje) {
      mejorPuntaje = puntaje;
      mejorTema = tema;
    }
  }

  if (mejorTema && mejorPuntaje >= 2) {
    return {
      texto: mejorTema.respuesta,
      tema: mejorTema
    };
  }

  return {
    texto:
      'No encontré una coincidencia exacta para esa pregunta. Puedo ayudarte con:\n' +
      '• **Caja y Turnos** (apertura, cierre y cuadre)\n' +
      '• **Calendario y Reservas** (tiempo extra, tolerancia, salidas y observaciones)\n' +
      '• **Ventas (Tienda)** y **Productos y Almacén**\n' +
      '• **Cuentas y Cobros** (pagos, comprobantes y cerrar cuenta)\n' +
      '• **Habitaciones**, **Clientes**, **Reportes** y **Configuración**',
    tema: null
  };
}
