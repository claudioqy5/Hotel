/**
 * Descompone un rango de fechas en bloques de tarifas de mayor a menor duración
 * y completa las horas restantes con la tarifa más cercana que las cubra.
 */
export function calcularDesgloseTarifas(entradaIso, salidaIso, tarifasTipo = []) {
  if (!entradaIso || !salidaIso) {
    return { totalHoras: 0, totalPrecio: 0, desglose: [] };
  }

  const ini = new Date(entradaIso);
  const fin = new Date(salidaIso);
  const diffMs = fin.getTime() - ini.getTime();
  if (Number.isNaN(diffMs) || diffMs <= 0) {
    return { totalHoras: 0, totalPrecio: 0, desglose: [] };
  }

  const totalHoras = Math.max(1, Math.ceil((diffHorasSinRuido(diffMs))));
  const activas = (tarifasTipo || []).filter((t) => t.activo !== false);

  const mapaHoras = new Map();
  for (const t of activas) {
    if (t.modalidad === 'HORAS' && Number(t.cantidadHoras) > 0) {
      const h = Number(t.cantidadHoras);
      const previa = mapaHoras.get(h);
      if (!previa || Number(t.precio) < Number(previa.precio)) {
        mapaHoras.set(h, { tarifa: t, horas: h, precio: Number(t.precio), etiqueta: `${h} horas` });
      }
    }
  }

  if (!mapaHoras.has(24)) {
    const tarifaNoche = activas
      .filter((t) => t.modalidad === 'NOCHE')
      .sort((a, b) => Number(a.precio) - Number(b.precio))[0];
    if (tarifaNoche) {
      mapaHoras.set(24, {
        tarifa: tarifaNoche,
        horas: 24,
        precio: Number(tarifaNoche.precio),
        etiqueta: 'Por Noche (24h)'
      });
    }
  }

  const bloques = Array.from(mapaHoras.values());
  if (bloques.length === 0) {
    return { totalHoras, totalPrecio: 0, desglose: [] };
  }

  const ordenadosDesc = [...bloques].sort((a, b) => b.horas - a.horas);
  const ordenadosAsc = [...bloques].sort((a, b) => a.horas - b.horas);
  const conteos = new Map();

  let restante = totalHoras;
  for (const b of ordenadosDesc) {
    const cant = Math.floor(restante / b.horas);
    if (cant > 0) {
      conteos.set(b.horas, { ...b, cantidad: cant });
      restante -= cant * b.horas;
    }
  }

  if (restante > 0) {
    const cobertura = ordenadosAsc.find((b) => b.horas >= restante) || ordenadosDesc[0];
    const existente = conteos.get(cobertura.horas);
    if (existente) {
      conteos.set(cobertura.horas, { ...existente, cantidad: existente.cantidad + 1 });
    } else {
      conteos.set(cobertura.horas, { ...cobertura, cantidad: 1 });
    }
  }

  const desglose = Array.from(conteos.values())
    .sort((a, b) => b.horas - a.horas)
    .map((x) => ({
      ...x,
      subtotal: Number((x.precio * x.cantidad).toFixed(2))
    }));

  const totalPrecio = Number(desglose.reduce((acc, d) => acc + d.subtotal, 0).toFixed(2));
  return { totalHoras, totalPrecio, desglose };
}

function diffHorasSinRuido(diffMs) {
  return (diffMs - 1) / 3600000;
}
