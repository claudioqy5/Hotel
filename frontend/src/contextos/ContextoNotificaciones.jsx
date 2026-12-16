import React, { createContext, useCallback, useContext, useState } from 'react';
import './ContextoNotificaciones.css';

const ContextoNotificaciones = createContext(null);

export function ProveedorNotificaciones({ children }) {
  const [lista, setLista] = useState([]);

  const notificar = useCallback((mensaje, tipo = 'info') => {
    const id = Date.now() + Math.random();
    setLista((prev) => [...prev, { id, mensaje, tipo }]);
    setTimeout(() => {
      setLista((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const exito = useCallback((msg) => notificar(msg, 'exito'), [notificar]);
  const error = useCallback((msg) => notificar(msg, 'error'), [notificar]);
  const info = useCallback((msg) => notificar(msg, 'info'), [notificar]);

  return (
    <ContextoNotificaciones.Provider value={{ exito, error, info }}>
      {children}
      <div className="contenedor-notificaciones">
        {lista.map((n) => (
          <div key={n.id} className={`notificacion ${n.tipo}`}>
            <span>{n.mensaje}</span>
            <button
              type="button"
              onClick={() => setLista((prev) => prev.filter((x) => x.id !== n.id))}
              style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', fontWeight: 700 }}
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ContextoNotificaciones.Provider>
  );
}

export function usarNotificaciones() {
  return useContext(ContextoNotificaciones);
}
