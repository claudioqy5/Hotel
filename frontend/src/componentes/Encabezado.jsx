import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, Wallet } from 'lucide-react';
import { api } from '../servicios/clienteApi';
import { usarAutenticacion } from '../contextos/ContextoAutenticacion';
import './Encabezado.css';

export default function Encabezado({ titulo, alAlternarMenu }) {
  const { usuario } = usarAutenticacion();
  const [turnoActivo, setTurnoActivo] = useState(null);
  const puedeVerCaja = usuario?.rol === 'ADMINISTRADOR' || usuario?.rol === 'RECEPCIONISTA';

  useEffect(() => {
    if (!puedeVerCaja) return;
    let cancelado = false;
    api.obtener('/caja/turno-activo')
      .then((res) => {
        if (!cancelado) setTurnoActivo(res?.hayTurnoActivo ? res.detalle.turno : null);
      })
      .catch(() => {});
    return () => {
      cancelado = true;
    };
  }, [puedeVerCaja, titulo]);

  return (
    <header className="encabezado-superior">
      <div className="encabezado-izquierda">
        <button
          type="button"
          className="boton-menu-movil"
          onClick={alAlternarMenu}
          aria-label="Abrir menú"
        >
          <Menu size={20} />
        </button>
        <h1 className="encabezado-titulo">{titulo}</h1>
      </div>

      <div id="encabezado-centro" className="encabezado-centro" />

      <div className="encabezado-derecha">
        {puedeVerCaja && (
          <Link
            to="/caja"
            className={`pildora-caja ${turnoActivo ? 'abierta' : 'cerrada'}`}
          >
            <Wallet size={14} />
            <span>
              {turnoActivo
                ? `Caja Turno #${turnoActivo.turnoCajaId} Abierta`
                : 'Sin turno de caja abierto'}
            </span>
          </Link>
        )}
        <div id="encabezado-acciones" className="encabezado-acciones" />
      </div>
    </header>
  );
}
