import React, { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { api } from '../servicios/clienteApi';
import ModalBase from './ModalBase';

const CLAVE_STORAGE = 'hotel_nacionalidades_extra';

function leerExtras() {
  try {
    const raw = localStorage.getItem(CLAVE_STORAGE);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string' && x.trim()) : [];
  } catch {
    return [];
  }
}

export default function SelectorNacionalidad({ valor, alCambiar }) {
  const [desdeBd, setDesdeBd] = useState([]);
  const [extras, setExtras] = useState(leerExtras);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [nueva, setNueva] = useState('');

  useEffect(() => {
    let activo = true;
    api.obtener('/huespedes/nacionalidades')
      .then((lista) => {
        if (activo && Array.isArray(lista)) {
          setDesdeBd(lista);
        }
      })
      .catch(() => {
        // Ignorar si falla la carga inicial
      });
    return () => {
      activo = false;
    };
  }, []);

  const opciones = useMemo(() => {
    const lista = [];
    for (const item of [...desdeBd, ...extras, valor]) {
      const limpio = (item || '').trim();
      if (limpio && !lista.some((n) => n.toLowerCase() === limpio.toLowerCase())) {
        lista.push(limpio);
      }
    }
    return lista.sort((a, b) => a.localeCompare(b, 'es'));
  }, [desdeBd, extras, valor]);

  function guardarNueva() {
    const limpio = nueva.trim();
    if (!limpio) return;

    const existente = opciones.find((n) => n.toLowerCase() === limpio.toLowerCase());
    if (existente) {
      alCambiar(existente);
      setNueva('');
      setModalAbierto(false);
      return;
    }

    const actualizados = [...extras, limpio];
    setExtras(actualizados);
    try {
      localStorage.setItem(CLAVE_STORAGE, JSON.stringify(actualizados));
    } catch {
      // Ignorar errores de almacenamiento local
    }
    alCambiar(limpio);
    setNueva('');
    setModalAbierto(false);
  }

  return (
    <>
      <div style={{ display: 'flex', gap: 6 }}>
        <select
          className="campo-seleccion"
          value={valor || ''}
          onChange={(e) => alCambiar(e.target.value)}
        >
          <option value="">Seleccione nacionalidad...</option>
          {opciones.map((nac) => (
            <option key={nac} value={nac}>
              {nac}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="boton boton-secundario boton-pequeno"
          title="Agregar nacionalidad"
          aria-label="Agregar nacionalidad"
          onClick={() => setModalAbierto(true)}
        >
          <Plus size={14} />
        </button>
      </div>

      <ModalBase
        abierto={modalAbierto}
        titulo="Agregar Nacionalidad"
        alCerrar={() => {
          setModalAbierto(false);
          setNueva('');
        }}
      >
        <div
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.stopPropagation();
              guardarNueva();
            }
          }}
        >
          <div className="campo-grupo">
            <label className="campo-etiqueta">Nacionalidad</label>
            <input
              className="campo-entrada"
              placeholder="Ingrese nueva nacionalidad..."
              value={nueva}
              onChange={(e) => setNueva(e.target.value)}
              autoFocus
            />
          </div>
          <button
            type="button"
            className="boton boton-primario"
            onClick={guardarNueva}
            disabled={!nueva.trim()}
          >
            Guardar y Seleccionar
          </button>
        </div>
      </ModalBase>
    </>
  );
}
