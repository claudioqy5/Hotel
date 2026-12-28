const URL_BASE_CONFIG = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const BASE_API = `${URL_BASE_CONFIG}/api`;

export async function peticionApi(ruta, opciones = {}) {
  const token = localStorage.getItem('hotel_token');
  const cabeceras = {
    'Content-Type': 'application/json',
    ...(opciones.headers || {})
  };

  if (token) {
    cabeceras.Authorization = `Bearer ${token}`;
  }

  const respuesta = await fetch(`${BASE_API}${ruta}`, {
    ...opciones,
    headers: cabeceras
  });

  if (respuesta.status === 401) {
    localStorage.removeItem('hotel_token');
    localStorage.removeItem('hotel_usuario');
    if (window.location.pathname !== '/ingresar') {
      window.location.href = '/ingresar';
    }
    throw new Error('Sesión expirada o credenciales inválidas.');
  }

  if (respuesta.status === 403) {
    throw new Error('No tiene permisos suficientes para realizar esta acción.');
  }

  const texto = await respuesta.text();
  let datos = null;
  try {
    datos = texto ? JSON.parse(texto) : null;
  } catch {
    datos = null;
  }

  if (!respuesta.ok) {
    const mensajeError = datos?.mensaje
      || datos?.title
      || (respuesta.status >= 500 && !texto
        ? 'No se pudo conectar con el servidor API. Verifica que el backend esté ejecutándose en el puerto 5000.'
        : `Error ${respuesta.status} al procesar la solicitud.`);
    throw new Error(mensajeError);
  }

  return datos;
}

export const api = {
  obtener: (ruta) => peticionApi(ruta, { method: 'GET' }),
  enviar: (ruta, cuerpo) => peticionApi(ruta, { method: 'POST', body: JSON.stringify(cuerpo) }),
  actualizar: (ruta, cuerpo) => peticionApi(ruta, { method: 'PUT', body: JSON.stringify(cuerpo) }),
  parcial: (ruta, cuerpo) => peticionApi(ruta, { method: 'PATCH', body: JSON.stringify(cuerpo) }),
  eliminar: (ruta) => peticionApi(ruta, { method: 'DELETE' })
};
