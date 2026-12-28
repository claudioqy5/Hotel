import React, { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ProveedorAutenticacion, usarAutenticacion } from './contextos/ContextoAutenticacion';
import { ProveedorNotificaciones } from './contextos/ContextoNotificaciones';
import BarraLateral from './componentes/BarraLateral';
import Encabezado from './componentes/Encabezado';
import RutaProtegida from './componentes/RutaProtegida';
import BotAyuda from './componentes/BotAyuda';

import InicioSesion from './paginas/InicioSesion';
import PanelPrincipal from './paginas/PanelPrincipal';
import RackHotelero from './paginas/RackHotelero';
import Habitaciones from './paginas/Habitaciones';
import Huespedes from './paginas/Huespedes';
import PuntoVenta from './paginas/PuntoVenta';
import Inventario from './paginas/Inventario';
import FoliosFacturacion from './paginas/FoliosFacturacion';
import CajaTurnos from './paginas/CajaTurnos';
import OperacionInterna from './paginas/OperacionInterna';
import Reportes from './paginas/Reportes';
import SeguridadAuditoria from './paginas/SeguridadAuditoria';

const TITULOS_RUTAS = {
  '/': 'Resumen del Día',
  '/rack': 'Calendario y Reservas',
  '/habitaciones': 'Habitaciones y Precios',
  '/huespedes': 'Clientes',
  '/punto-venta': 'Ventas (Tienda)',
  '/inventario': 'Productos y Almacén',
  '/folios': 'Cuentas y Cobros',
  '/caja': 'Caja y Turnos',
  '/operacion': 'Fallas, Notas y Objetos',
  '/reportes': 'Reportes y Ganancias',
  '/seguridad': 'Usuarios y Registro'
};

function DisenoConBarra({ children }) {
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false);
  const ubicacion = useLocation();
  const titulo = TITULOS_RUTAS[ubicacion.pathname] || 'HotelPMS';

  return (
    <div className="diseno-principal">
      <BarraLateral
        abiertaMovil={menuMovilAbierto}
        alCerrarMovil={() => setMenuMovilAbierto(false)}
      />
      <div className="contenedor-contenido">
        <Encabezado
          titulo={titulo}
          alAlternarMenu={() => setMenuMovilAbierto((v) => !v)}
        />
        <main className="area-pagina">{children}</main>
      </div>
      <BotAyuda />
    </div>
  );
}

function EnrutadorPrincipal() {
  const { usuario } = usarAutenticacion();

  return (
    <Routes>
      <Route
        path="/ingresar"
        element={usuario ? <Navigate to="/" replace /> : <InicioSesion />}
      />

      <Route
        path="/*"
        element={(
          <RutaProtegida>
            <DisenoConBarra>
              <Routes>
                <Route path="/" element={<PanelPrincipal />} />
                <Route path="/rack" element={<RackHotelero />} />
                <Route path="/habitaciones" element={<Habitaciones />} />
                <Route path="/huespedes" element={<Huespedes />} />
                <Route path="/punto-venta" element={<PuntoVenta />} />
                <Route path="/inventario" element={<Inventario />} />
                <Route path="/folios" element={<FoliosFacturacion />} />
                <Route path="/caja" element={<CajaTurnos />} />
                <Route path="/operacion" element={<OperacionInterna />} />
                <Route path="/reportes" element={<Reportes />} />
                <Route path="/seguridad" element={<SeguridadAuditoria />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </DisenoConBarra>
          </RutaProtegida>
        )}
      />
    </Routes>
  );
}

export default function Aplicacion() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ProveedorNotificaciones>
        <ProveedorAutenticacion>
          <EnrutadorPrincipal />
        </ProveedorAutenticacion>
      </ProveedorNotificaciones>
    </BrowserRouter>
  );
}
