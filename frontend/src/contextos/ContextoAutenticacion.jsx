import React, { createContext, useContext, useState } from 'react';
import { api } from '../servicios/clienteApi';

const ContextoAutenticacion = createContext(null);

export function ProveedorAutenticacion({ children }) {
  const [usuario, setUsuario] = useState(() => {
    const guardado = localStorage.getItem('hotel_usuario');
    try {
      return guardado ? JSON.parse(guardado) : null;
    } catch {
      return null;
    }
  });

  const iniciarSesion = async (username, contrasena) => {
    const respuesta = await api.enviar('/autenticacion/ingresar', { username, contrasena });
    localStorage.setItem('hotel_token', respuesta.token);
    localStorage.setItem('hotel_usuario', JSON.stringify(respuesta.usuario));
    setUsuario(respuesta.usuario);
    return respuesta.usuario;
  };

  const cerrarSesion = () => {
    localStorage.removeItem('hotel_token');
    localStorage.removeItem('hotel_usuario');
    setUsuario(null);
  };

  return (
    <ContextoAutenticacion.Provider value={{ usuario, iniciarSesion, cerrarSesion }}>
      {children}
    </ContextoAutenticacion.Provider>
  );
}

export function usarAutenticacion() {
  return useContext(ContextoAutenticacion);
}
