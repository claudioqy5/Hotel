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
import logoHotel from '../recursos/logonavegador.jpg';
import './BarraLateral.css';

const GRUPOS_MENU = [
  {
    titulo: 'Operación Diaria',
    items: [
      { ruta: '/', etiqueta: 'Resumen del Día', icono: LayoutDashboard },
      { ruta: '/rack', etiqueta: 'Calendario y Reservas', icono: CalendarRange },
      { ruta: '/habitaciones', etiqueta: 'Habitaciones y Precios', icono: BedDouble },
      { ruta: '/huespedes', etiqueta: 'Clientes', icono: Users }
    ]
  },
  {
    titulo: 'Comercial y Caja',
    items: [
      { ruta: '/punto-venta', etiqueta: 'Ventas (Tienda)', icono: ShoppingBag },
      { ruta: '/inventario', etiqueta: 'Productos y Almacén', icono: Boxes },
      { ruta: '/folios', etiqueta: 'Cuentas y Cobros', icono: Receipt },
      { ruta: '/caja', etiqueta: 'Caja y Turnos', icono: Wallet }
    ]
  },
  {
    titulo: 'Control y Reportes',
    items: [
      { ruta: '/operacion', etiqueta: 'Fallas y Notas', icono: Wrench },
      { ruta: '/reportes', etiqueta: 'Reportes y Ganancias', icono: BarChart3 },
      { ruta: '/seguridad', etiqueta: 'Usuarios y Registro', icono: ShieldCheck }
    ]
  }
];

export default function BarraLateral({ abiertaMovil, alCerrarMovil }) {
  const { usuario, cerrarSesion } = usarAutenticacion();
  const rol = usuario?.rol || '';

  return (
    <aside className={`barra-lateral ${abiertaMovil ? 'abierta-movil' : ''}`}>
      <div className="barra-marca">
        <img
          src={logoHotel}
          alt="Logo Gran Hotel Imperial"
          className="barra-logo barra-logo-imagen"
        />
        <div>
          <div className="barra-titulo">Gran Hotel Imperial</div>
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
          <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--texto-principal)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {usuario?.nombres} {usuario?.apellidos}
          </div>
          <div style={{ fontSize: 11, color: 'var(--texto-tenue)' }}>
            {usuario?.rol === 'HOUSEKEEPING' ? 'LIMPIEZA' : usuario?.rol}
          </div>
        </div>
        <button
          type="button"
          onClick={cerrarSesion}
          className="boton boton-secundario boton-pequeno"
          title="Cerrar sesión"
        >
          <LogOut size={15} />
        </button>
      </div>
    </aside>
  );
}
