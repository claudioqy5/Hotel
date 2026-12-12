import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { usarAutenticacion } from '../contextos/ContextoAutenticacion';
import { tieneAcceso } from '../utilidades/formato';

export default function RutaProtegida({ children }) {
  const { usuario } = usarAutenticacion();
  const ubicacion = useLocation();

  if (!usuario) {
    return <Navigate to="/ingresar" replace />;
  }

  if (!tieneAcceso(usuario.rol, ubicacion.pathname)) {
    return <Navigate to="/" replace />;
  }

  return children;
}
