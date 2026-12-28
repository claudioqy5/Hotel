# Guía de Despliegue: VPS (Docker + Nginx) y Frontend (Vercel)

Arquitectura preparada para convivir con tus otros proyectos en **AlmaLinux 10 (`76.13.225.53`)**:
- **Frontend (React + Vite):** Vercel (`https://hotel.helifyferdigital.cloud` o dominio `*.vercel.app`)
- **Backend (.NET 9 API):** Docker en tu VPS, escuchando solo en `127.0.0.1:5055` detrás de Nginx + SSL
- **Base de datos (SQL Server 2022 Express):** Docker en red interna (`red-hotel`), sin exponer el puerto `1433` a internet y con límite de memoria (`1536 MB`)

---

## 1. Crear registro DNS en Hostinger

En **hPanel → Dominios → `helifyferdigital.cloud` → DNS**, agrega un registro **A**:
- **Tipo:** `A`
- **Nombre:** `hotel-api` *(quedará `hotel-api.helifyferdigital.cloud`)*
- **Contenido:** `76.13.225.53`
- **TTL:** `3600`

*(Opcional si quieres dominio propio para el front en Vercel: crea `CNAME` `hotel` → `cname.vercel-dns.com`.)*

---

## 2. Subir el proyecto al VPS y levantar Docker

Conéctate por SSH a tu VPS (`ssh root@76.13.225.53`):

```bash
cd /var/www
git clone <URL_DE_TU_REPOSITORIO> hotel-pms
cd /var/www/hotel-pms
```

*(Si ya existe la carpeta, usa `git pull` dentro de `/var/www/hotel-pms`.)*

Crea tu archivo `.env` a partir de `.env.example` y coloca contraseñas reales:

```bash
cp .env.example .env
nano .env
```

Verifica que el puerto `PUERTO_API` (por defecto `5055`) esté libre en tu VPS:

```bash
ss -tulnp | grep 5055
```

*(Si `5055` está ocupado por otro proyecto, cámbialo en `.env`, por ejemplo `PUERTO_API=5060`.)*

Asegúrate de que `init-db.sh` tenga permisos de ejecución y levanta los contenedores:

```bash
chmod +x database/init-db.sh
docker compose up -d --build
```

Comprueba que estén corriendo y saludables:

```bash
docker compose ps
curl http://127.0.0.1:5055/api/salud
```

Debe responder `{"estado":"activo",...}`.

*(Al iniciar, el backend crea/actualiza automáticamente las columnas nuevas de `Huespedes` y la tabla `ConfiguracionHotel`.)*

---

## 3. Configurar Nginx + SSL en tu VPS

Crea el archivo `/etc/nginx/conf.d/hotel-api.conf`:

```nginx
server {
    listen 80;
    server_name hotel-api.helifyferdigital.cloud;

    client_max_body_size 10M;

    location / {
        proxy_pass http://127.0.0.1:5055;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Prueba, recarga Nginx y activa HTTPS con Certbot:

```bash
nginx -t && systemctl reload nginx
certbot --nginx -d hotel-api.helifyferdigital.cloud
```

Verifica desde fuera:

```bash
curl https://hotel-api.helifyferdigital.cloud/api/salud
```

---

## 4. Desplegar el Frontend en Vercel

1. En Vercel → **Add New → Project** → importa el repositorio.
2. En **Root Directory** selecciona: `frontend`
3. **Framework Preset:** `Vite` (Build Command: `npm run build`, Output Directory: `dist`)
4. En **Environment Variables** agrega:
   - **Name:** `VITE_API_URL`
   - **Value:** `https://hotel-api.helifyferdigital.cloud` *(sin barra final ni `/api`)*
5. Presiona **Deploy**.

`frontend/vercel.json` ya está incluido para que las rutas internas (`/rack`, `/habitaciones`, `/caja`, etc.) no den 404 al recargar.

---

## 5. Actualizar en el futuro (cuando hagas cambios)

```bash
cd /var/www/hotel-pms
git pull
docker compose up -d --build servidor-api
```

*(El volumen `datos_sqlserver` conserva tu base de datos intacta entre actualizaciones.)*
