import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import { usarAutenticacion } from '../contextos/ContextoAutenticacion';
import { usarNotificaciones } from '../contextos/ContextoNotificaciones';
import fondoLogin from '../recursos/fondologin.jpeg';
import logoHotel from '../recursos/logonavegador.jpg';
import './InicioSesion.css';

export default function InicioSesion() {
  const [username, setUsername] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [cargando, setCargando] = useState(false);
  const { iniciarSesion } = usarAutenticacion();
  const { error } = usarNotificaciones();
  const navegar = useNavigate();

  const manejarEnvio = async (e) => {
    e.preventDefault();
    setCargando(true);
    try {
      await iniciarSesion(username, contrasena);
      navegar('/');
    } catch (err) {
      error(err.message);
    } finally {
      setCargando(false);
    }
  };

  const rellenarAcceso = (u, p) => {
    setUsername(u);
    setContrasena(p);
  };

  return (
    <div className="pantalla-login">
      <div
        className="pantalla-login-imagen"
        style={{ backgroundImage: `url(${fondoLogin})` }}
        aria-hidden="true"
      />
      <div className="pantalla-login-velo" aria-hidden="true" />

      <div className="tarjeta-login">
        <div className="login-cabecera">
          <img src={logoHotel} alt="Gran Hotel Imperial" className="login-emblema-imagen" />
          <h2 style={{ margin: '0 0 4px', color: 'var(--texto-principal)' }}>Gran Hotel Imperial</h2>
          <p style={{ margin: 0, color: 'var(--texto-secundario)', fontSize: 13 }}>
            Sistema Integral de Gestión Hotelera
          </p>
        </div>

        <form onSubmit={manejarEnvio}>
          <div className="campo-grupo">
            <label className="campo-etiqueta">Usuario</label>
            <input
              type="text"
              className="campo-entrada"
              placeholder="Ingrese su usuario"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div className="campo-grupo">
            <label className="campo-etiqueta">Contraseña</label>
            <input
              type="password"
              className="campo-entrada"
              placeholder="••••••••"
              value={contrasena}
              onChange={(e) => setContrasena(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            className="boton boton-primario"
            style={{ width: '100%', padding: '10px 14px', marginTop: 6 }}
            disabled={cargando}
          >
            <LogIn size={16} />
            {cargando ? 'Ingresando...' : 'Iniciar Sesión'}
          </button>
        </form>

        <div style={{ marginTop: 22, paddingTop: 16, borderTop: '1px solid var(--borde-suave)' }}>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--texto-tenue)', marginBottom: 8 }}>
            Accesos rápidos por rol:
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => rellenarAcceso('admin', 'Admin123!')}>
              Administrador
            </button>
            <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => rellenarAcceso('recepcion', 'Recepcion123!')}>
              Recepcionista
            </button>
            <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => rellenarAcceso('limpieza', 'Limpieza123!')}>
              Limpieza
            </button>
            <button type="button" className="boton boton-secundario boton-pequeno" onClick={() => rellenarAcceso('mantenimiento', 'Mantenimiento123!')}>
              Mantenimiento
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
