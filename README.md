# HotelPMS — Sistema de Gestión Hotelera

Sistema integral **PMS + POS + Inventario + Operación Interna** desarrollado con **React + CSS**, **Backend .NET 9**, **Microsoft SQL Server 2022** y **Docker** listo para despliegue en VPS.

## Estructura del Proyecto

- `database/`: Script SQL Server (`init.sql`) con las 20 tablas, restricciones e índices, más script de inicialización automática para Docker (`init-db.sh`).
- `backend/`: API REST en .NET 9 (`HotelPms.Api.csproj`) organizada en `Controllers/`, `Models/`, `Data/`, `DTOs/`, `Services/` y `Security/`.
- `frontend/`: Aplicación web en React + Vite + CSS puro y configuración Nginx para producción.
- `docker-compose.yml`: Orquestación de `bd-sqlserver`, `inicializador-bd`, `servidor-api` y `cliente-web`.

## Despliegue con Docker en VPS

1. Copie `.env.example` a `.env` y ajuste sus claves:
   ```bash
   cp .env.example .env
   ```
2. Asegure permisos de ejecución en el script de base de datos (en Linux):
   ```bash
   chmod +x database/init-db.sh
   ```
3. Construya y levante todos los contenedores:
   ```bash
   docker compose up -d --build
   ```
4. Acceda al sistema en `http://TU_IP_VPS` (puerto `80` por defecto).

## Credencial Inicial

Si la tabla `Usuarios` está vacía al arrancar por primera vez, el backend crea automáticamente una única cuenta administradora para poder ingresar al sistema:

| Rol | Usuario | Contraseña |
|---|---|---|
| ADMINISTRADOR | `admin` | `Admin123!` |

> Se recomienda cambiar la contraseña y crear el resto de cuentas y catálogos desde el sistema una vez iniciada la sesión.

## Ejecución en Desarrollo Local

### Backend (.NET 9)
Configurado en `backend/appsettings.Development.json` para conectar con SQL Server local (`.\SQLEXPRESS`, base de datos `HotelPMS`):
```bash
dotnet run --project backend/HotelPms.Api.csproj
```

### Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```

### Compilación Backend
```bash
dotnet build backend/HotelPms.Api.csproj
```
