import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarRange,
  BedDouble,
  Users,
  ShoppingBag,
  Boxes,
  Receipt,
  Wallet,
  Wrench,
  BarChart3,
  ShieldCheck,
  LogOut
} from 'lucide-react';
import { usarAutenticacion } from '../contextos/ContextoAutenticacion';
import { tieneAcceso } from '../utilidades/formato';

const GRUPOS_MENU = [
  {
    titulo: 'Operación Diaria',
    items: [
      { ruta: '/', etiqueta: 'Panel del Día', icono: LayoutDashboard },
      { ruta: '/rack', etiqueta: 'Rack y Reservas', icono: CalendarRange },
      { ruta: '/habitaciones', etiqueta: 'Habitaciones y Tarifas', icono: BedDouble },
      { ruta: '/huespedes', etiqueta: 'Huéspedes', icono: Users }
    ]
  },
  {
    titulo: 'Comercial y Caja',
    items: [
      { ruta: '/punto-venta', etiqueta: 'Punto de Venta (POS)', icono: ShoppingBag },
      { ruta: '/inventario', etiqueta: 'Inventario y Kardex', icono: Boxes },
      { ruta: '/folios', etiqueta: 'Folios y Facturación', icono: Receipt },
      { ruta: '/caja', etiqueta: 'Caja y Turnos', icono: Wallet }
    ]
  },
  {
    titulo: 'Control y Reportes',
    items: [
      { ruta: '/operacion', etiqueta: 'Operación Interna', icono: Wrench },
      { ruta: '/reportes', etiqueta: 'Reportes e Indicadores', icono: BarChart3 },
      { ruta: '/seguridad', etiqueta: 'Usuarios y Auditoría', icono: ShieldCheck }
    ]
  }
];

export default function BarraLateral({ abiertaMovil, alCerrarMovil }) {
  const { usuario, cerrarSesion } = usarAutenticacion();
  const rol = usuario?.rol || '';

  return (
    <aside className={`barra-lateral ${abiertaMovil ? 'abierta-movil' : ''}`}>
      <div className="barra-marca">
        <div className="barra-logo">HP</div>
        <div>
          <div className="barra-titulo">HotelPMS</div>
          <div className="barra-subtitulo">Gestión Hotelera</div>
        </div>
      </div>

      <nav className="barra-navegacion">
        {GRUPOS_MENU.map((grupo) => {
          const visibles = grupo.items.filter((item) => tieneAcceso(rol, item.ruta));
          if (visibles.length === 0) return null;

          return (
            <React.Fragment key={grupo.titulo}>
              <div className="barra-grupo">{grupo.titulo}</div>
              {visibles.map((item) => {
                const Icono = item.icono;
                return (
                  <NavLink
                    key={item.ruta}
                    to={item.ruta}
                    end={item.ruta === '/'}
                    onClick={alCerrarMovil}
                    className={({ isActive }) => `enlace-menu ${isActive ? 'activo' : ''}`}
                  >
                    <Icono size={17} />
                    <span>{item.etiqueta}</span>
                  </NavLink>
                );
              })}
            </React.Fragment>
          );
        })}
      </nav>

      <div className="barra-pie">
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 13, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {usuario?.nombres} {usuario?.apellidos}
          </div>
          <div style={{ fontSize: 11, color: '#94a3b8' }}>{usuario?.rol}</div>
        </div>
        <button
          type="button"
          onClick={cerrarSesion}
          className="boton boton-pequeno"
          style={{ background: 'rgba(255,255,255,0.1)', color: '#fff' }}
          title="Cerrar sesión"
        >
          <LogOut size={15} />
        </button>
      </div>
    </aside>
  );
}
