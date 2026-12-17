-- ============================================================================
-- SISTEMA DE GESTIÓN HOTELERA (PMS + POS + INVENTARIO + OPERACIÓN)
-- Motor: Microsoft SQL Server
-- ============================================================================

IF DB_ID('HotelPMS') IS NULL
BEGIN
    CREATE DATABASE HotelPMS;
END
GO

USE HotelPMS;
GO

-- ============================================================================
-- BLOQUE 1: SEGURIDAD Y AUDITORÍA (2 tablas)
-- ============================================================================

IF OBJECT_ID('dbo.Usuarios', 'U') IS NULL
CREATE TABLE Usuarios (
    UsuarioId INT IDENTITY(1,1) PRIMARY KEY,
    Nombres NVARCHAR(100) NOT NULL,
    Apellidos NVARCHAR(100) NOT NULL,
    Username NVARCHAR(50) NOT NULL UNIQUE,
    PasswordHash NVARCHAR(255) NOT NULL,
    Email NVARCHAR(120) NULL,
    Rol NVARCHAR(20) NOT NULL
        CHECK (Rol IN ('ADMINISTRADOR', 'RECEPCIONISTA', 'HOUSEKEEPING', 'MANTENIMIENTO')),
    Activo BIT NOT NULL DEFAULT 1,
    FechaCreacion DATETIME2 NOT NULL DEFAULT GETDATE()
);
GO

IF OBJECT_ID('dbo.AuditoriaLogs', 'U') IS NULL
CREATE TABLE AuditoriaLogs (
    LogId BIGINT IDENTITY(1,1) PRIMARY KEY,
    UsuarioId INT NOT NULL FOREIGN KEY REFERENCES Usuarios(UsuarioId),
    TablaAfectada NVARCHAR(80) NOT NULL,
    RegistroId NVARCHAR(50) NOT NULL,
    Accion NVARCHAR(30) NOT NULL, -- INSERT, UPDATE, DELETE, ANULACION, DESCUENTO
    Detalle NVARCHAR(MAX) NULL,
    FechaHora DATETIME2 NOT NULL DEFAULT GETDATE()
);
GO

-- ============================================================================
-- BLOQUE 2: HOTEL, TARIFAS Y HUÉSPEDES (4 tablas)
-- ============================================================================

IF OBJECT_ID('dbo.TiposHabitacion', 'U') IS NULL
CREATE TABLE TiposHabitacion (
    TipoHabitacionId INT IDENTITY(1,1) PRIMARY KEY,
    Nombre NVARCHAR(80) NOT NULL UNIQUE, -- Simple, Doble, Matrimonial, Suite
    Descripcion NVARCHAR(300) NULL,
    CapacidadAdultos INT NOT NULL DEFAULT 2,
    CapacidadNinos INT NOT NULL DEFAULT 0,
    PrecioBaseNoche DECIMAL(12,2) NOT NULL,
    Activo BIT NOT NULL DEFAULT 1
);
GO

IF OBJECT_ID('dbo.Habitaciones', 'U') IS NULL
CREATE TABLE Habitaciones (
    HabitacionId INT IDENTITY(1,1) PRIMARY KEY,
    TipoHabitacionId INT NOT NULL FOREIGN KEY REFERENCES TiposHabitacion(TipoHabitacionId),
    Numero NVARCHAR(20) NOT NULL UNIQUE, -- Ej: "101", "204-A"
    Piso INT NOT NULL,
    EstadoOperativo NVARCHAR(25) NOT NULL DEFAULT 'DISPONIBLE'
        CHECK (EstadoOperativo IN ('DISPONIBLE', 'OCUPADA', 'RESERVADA', 'BLOQUEADA')),
    EstadoLimpieza NVARCHAR(25) NOT NULL DEFAULT 'LIMPIA'
        CHECK (EstadoLimpieza IN ('LIMPIA', 'SUCIA', 'EN_LIMPIEZA', 'MANTENIMIENTO')),
    Notas NVARCHAR(300) NULL,
    Activo BIT NOT NULL DEFAULT 1
);
GO

-- Soporta temporadas, fines de semana y múltiples bloques de horas (3h, 6h, 12h)
IF OBJECT_ID('dbo.Tarifas', 'U') IS NULL
CREATE TABLE Tarifas (
    TarifaId INT IDENTITY(1,1) PRIMARY KEY,
    TipoHabitacionId INT NOT NULL FOREIGN KEY REFERENCES TiposHabitacion(TipoHabitacionId),
    Nombre NVARCHAR(100) NOT NULL,
    Modalidad NVARCHAR(20) NOT NULL DEFAULT 'NOCHE'
        CHECK (Modalidad IN ('NOCHE', 'HORAS')),
    CantidadHoras INT NULL, -- Solo si Modalidad = 'HORAS'
    Precio DECIMAL(12,2) NOT NULL,
    FechaInicio DATE NULL,
    FechaFin DATE NULL,
    Activo BIT NOT NULL DEFAULT 1
);
GO

IF OBJECT_ID('dbo.Huespedes', 'U') IS NULL
CREATE TABLE Huespedes (
    HuespedId INT IDENTITY(1,1) PRIMARY KEY,
    TipoDocumento NVARCHAR(20) NOT NULL, -- DNI, PASAPORTE, CE
    NumeroDocumento NVARCHAR(30) NOT NULL,
    Nombres NVARCHAR(100) NOT NULL,
    Apellidos NVARCHAR(100) NOT NULL,
    Nacionalidad NVARCHAR(60) NULL,
    FechaNacimiento DATE NULL,
    Telefono NVARCHAR(30) NULL,
    Email NVARCHAR(120) NULL,
    FechaRegistro DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT UQ_Huesped_Documento UNIQUE (TipoDocumento, NumeroDocumento)
);
GO

-- ============================================================================
-- BLOQUE 3: RESERVAS, ROOM MOVE, LLAVES, COCHERA Y ACOMPAÑANTES (3 tablas)
-- ============================================================================

IF OBJECT_ID('dbo.Reservas', 'U') IS NULL
CREATE TABLE Reservas (
    ReservaId INT IDENTITY(1,1) PRIMARY KEY,
    CodigoReserva NVARCHAR(20) NOT NULL UNIQUE, -- Ej: RES-2026-0001
    HuespedTitularId INT NOT NULL FOREIGN KEY REFERENCES Huespedes(HuespedId),
    UsuarioRegistroId INT NOT NULL FOREIGN KEY REFERENCES Usuarios(UsuarioId),
    Canal NVARCHAR(30) NOT NULL DEFAULT 'DIRECTO', -- DIRECTO, WHATSAPP, BOOKING, AIRBNB
    FechaCreacion DATETIME2 NOT NULL DEFAULT GETDATE(),
    FechaEntradaProgramada DATETIME2 NOT NULL,
    FechaSalidaProgramada DATETIME2 NOT NULL,
    FechaCheckInReal DATETIME2 NULL,
    FechaCheckOutReal DATETIME2 NULL,
    Estado NVARCHAR(25) NOT NULL DEFAULT 'CONFIRMADA'
        CHECK (Estado IN ('PENDIENTE', 'CONFIRMADA', 'EN_CASA', 'CHECK_OUT', 'CANCELADA', 'NO_SHOW')),
    EsReservaGrupal BIT NOT NULL DEFAULT 0,
    Observaciones NVARCHAR(500) NULL
);
GO

-- Soporta reservas grupales, historial de Room Move, control de llaves y cochera
IF OBJECT_ID('dbo.ReservaHabitaciones', 'U') IS NULL
CREATE TABLE ReservaHabitaciones (
    ReservaHabitacionId INT IDENTITY(1,1) PRIMARY KEY,
    ReservaId INT NOT NULL FOREIGN KEY REFERENCES Reservas(ReservaId),
    HabitacionId INT NOT NULL FOREIGN KEY REFERENCES Habitaciones(HabitacionId),
    TarifaId INT NULL FOREIGN KEY REFERENCES Tarifas(TarifaId),
    FechaInicio DATETIME2 NOT NULL,
    FechaFin DATETIME2 NOT NULL,
    PrecioPactado DECIMAL(12,2) NOT NULL,
    CantidadLlavesEntregadas INT NOT NULL DEFAULT 1,
    PlacaVehiculo NVARCHAR(20) NULL,
    VehiculoDetalle NVARCHAR(80) NULL,
    EspacioCochera NVARCHAR(20) NULL,
    Estado NVARCHAR(25) NOT NULL DEFAULT 'ACTIVA'
        CHECK (Estado IN ('ACTIVA', 'CAMBIADA', 'FINALIZADA', 'CANCELADA')),
    MotivoCambio NVARCHAR(250) NULL
);
GO

IF OBJECT_ID('dbo.EstadiaAcompanantes', 'U') IS NULL
CREATE TABLE EstadiaAcompanantes (
    AcompananteId INT IDENTITY(1,1) PRIMARY KEY,
    ReservaHabitacionId INT NOT NULL FOREIGN KEY REFERENCES ReservaHabitaciones(ReservaHabitacionId),
    HuespedId INT NOT NULL FOREIGN KEY REFERENCES Huespedes(HuespedId),
    FechaIngreso DATETIME2 NOT NULL DEFAULT GETDATE(),
    FechaSalida DATETIME2 NULL
);
GO

-- ============================================================================
-- BLOQUE 4: POS, INVENTARIO, FOLIOS, FACTURACIÓN Y CAJA (8 tablas)
-- ============================================================================

IF OBJECT_ID('dbo.TurnosCaja', 'U') IS NULL
CREATE TABLE TurnosCaja (
    TurnoCajaId INT IDENTITY(1,1) PRIMARY KEY,
    UsuarioId INT NOT NULL FOREIGN KEY REFERENCES Usuarios(UsuarioId),
    FechaApertura DATETIME2 NOT NULL DEFAULT GETDATE(),
    FechaCierre DATETIME2 NULL,
    MontoInicial DECIMAL(12,2) NOT NULL DEFAULT 0,
    TotalIngresosEfectivo DECIMAL(12,2) NOT NULL DEFAULT 0,
    TotalEgresosEfectivo DECIMAL(12,2) NOT NULL DEFAULT 0,
    MontoFinalEsperado DECIMAL(12,2) NULL,
    MontoFinalReal DECIMAL(12,2) NULL,
    Diferencia DECIMAL(12,2) NULL,
    Estado NVARCHAR(20) NOT NULL DEFAULT 'ABIERTO'
        CHECK (Estado IN ('ABIERTO', 'CERRADO')),
    Observaciones NVARCHAR(500) NULL
);
GO

IF OBJECT_ID('dbo.MovimientosCajaChica', 'U') IS NULL
CREATE TABLE MovimientosCajaChica (
    MovimientoCajaId INT IDENTITY(1,1) PRIMARY KEY,
    TurnoCajaId INT NOT NULL FOREIGN KEY REFERENCES TurnosCaja(TurnoCajaId),
    UsuarioId INT NOT NULL FOREIGN KEY REFERENCES Usuarios(UsuarioId),
    Tipo NVARCHAR(15) NOT NULL CHECK (Tipo IN ('INGRESO', 'EGRESO')),
    Concepto NVARCHAR(200) NOT NULL,
    Monto DECIMAL(12,2) NOT NULL,
    NumeroComprobante NVARCHAR(50) NULL,
    FechaHora DATETIME2 NOT NULL DEFAULT GETDATE()
);
GO

IF OBJECT_ID('dbo.Productos', 'U') IS NULL
CREATE TABLE Productos (
    ProductoId INT IDENTITY(1,1) PRIMARY KEY,
    Categoria NVARCHAR(60) NOT NULL, -- Bebidas, Snacks, Aseo Personal, Amenities/Insumos
    CodigoBarras NVARCHAR(50) NULL,
    Nombre NVARCHAR(120) NOT NULL,
    CostoCompra DECIMAL(12,2) NOT NULL DEFAULT 0,
    PrecioVenta DECIMAL(12,2) NOT NULL DEFAULT 0,
    StockActual INT NOT NULL DEFAULT 0,
    StockMinimo INT NOT NULL DEFAULT 5,
    EsVendible BIT NOT NULL DEFAULT 1, -- 1 = POS/Minibar, 0 = Insumo interno
    FotoUrl NVARCHAR(MAX) NULL,
    Activo BIT NOT NULL DEFAULT 1
);
GO

IF COL_LENGTH('dbo.Productos', 'FotoUrl') IS NULL
    ALTER TABLE dbo.Productos ADD FotoUrl NVARCHAR(MAX) NULL;
GO

-- Unifica cuenta de habitación (INDIVIDUAL), cuenta grupal (MAESTRO) y venta rápida POS (VENTA_DIRECTA)
IF OBJECT_ID('dbo.Folios', 'U') IS NULL
CREATE TABLE Folios (
    FolioId INT IDENTITY(1,1) PRIMARY KEY,
    ReservaId INT NULL FOREIGN KEY REFERENCES Reservas(ReservaId), -- NULL si es VENTA_DIRECTA
    ReservaHabitacionId INT NULL FOREIGN KEY REFERENCES ReservaHabitaciones(ReservaHabitacionId),
    HuespedId INT NULL FOREIGN KEY REFERENCES Huespedes(HuespedId), -- Opcional en VENTA_DIRECTA
    TipoFolio NVARCHAR(20) NOT NULL DEFAULT 'INDIVIDUAL'
        CHECK (TipoFolio IN ('INDIVIDUAL', 'MAESTRO', 'VENTA_DIRECTA')),
    Estado NVARCHAR(20) NOT NULL DEFAULT 'ABIERTO'
        CHECK (Estado IN ('ABIERTO', 'CERRADO', 'ANULADO')),
    TotalCargos DECIMAL(12,2) NOT NULL DEFAULT 0,
    TotalPagos DECIMAL(12,2) NOT NULL DEFAULT 0,
    SaldoPendiente AS (TotalCargos - TotalPagos) PERSISTED,
    FechaApertura DATETIME2 NOT NULL DEFAULT GETDATE(),
    FechaCierre DATETIME2 NULL
);
GO

-- Detalle de todos los cargos: hospedaje, productos POS, minibar, early/late check-out, penalidades
IF OBJECT_ID('dbo.FolioCargos', 'U') IS NULL
CREATE TABLE FolioCargos (
    FolioCargoId INT IDENTITY(1,1) PRIMARY KEY,
    FolioId INT NOT NULL FOREIGN KEY REFERENCES Folios(FolioId),
    ProductoId INT NULL FOREIGN KEY REFERENCES Productos(ProductoId),
    UsuarioId INT NOT NULL FOREIGN KEY REFERENCES Usuarios(UsuarioId),
    TipoCargo NVARCHAR(30) NOT NULL
        CHECK (TipoCargo IN ('HOSPEDAJE', 'PRODUCTO_POS', 'MINIBAR', 'EARLY_LATE', 'PENALIDAD', 'LAVANDERIA', 'OTRO')),
    Descripcion NVARCHAR(200) NOT NULL,
    Cantidad DECIMAL(10,2) NOT NULL DEFAULT 1,
    PrecioUnitario DECIMAL(12,2) NOT NULL,
    Descuento DECIMAL(12,2) NOT NULL DEFAULT 0,
    Subtotal AS ((Cantidad * PrecioUnitario) - Descuento) PERSISTED,
    FechaCargo DATETIME2 NOT NULL DEFAULT GETDATE(),
    Anulado BIT NOT NULL DEFAULT 0
);
GO

IF OBJECT_ID('dbo.KardexInventario', 'U') IS NULL
CREATE TABLE KardexInventario (
    MovimientoId BIGINT IDENTITY(1,1) PRIMARY KEY,
    ProductoId INT NOT NULL FOREIGN KEY REFERENCES Productos(ProductoId),
    UsuarioId INT NOT NULL FOREIGN KEY REFERENCES Usuarios(UsuarioId),
    FolioCargoId INT NULL FOREIGN KEY REFERENCES FolioCargos(FolioCargoId),
    TipoMovimiento NVARCHAR(30) NOT NULL
        CHECK (TipoMovimiento IN ('COMPRA', 'VENTA_DIRECTA', 'CARGO_HABITACION', 'MERMA', 'CORTESIA', 'USO_INTERNO', 'AJUSTE')),
    Cantidad INT NOT NULL, -- Positivo = entrada, Negativo = salida
    StockAnterior INT NOT NULL,
    StockNuevo INT NOT NULL,
    Motivo NVARCHAR(250) NULL,
    FechaMovimiento DATETIME2 NOT NULL DEFAULT GETDATE()
);
GO

IF OBJECT_ID('dbo.Comprobantes', 'U') IS NULL
CREATE TABLE Comprobantes (
    ComprobanteId INT IDENTITY(1,1) PRIMARY KEY,
    FolioId INT NOT NULL FOREIGN KEY REFERENCES Folios(FolioId),
    UsuarioId INT NOT NULL FOREIGN KEY REFERENCES Usuarios(UsuarioId),
    TipoComprobante NVARCHAR(20) NOT NULL
        CHECK (TipoComprobante IN ('BOLETA', 'FACTURA', 'NOTA_CREDITO', 'TICKET')),
    Serie NVARCHAR(10) NOT NULL,
    Numero INT NOT NULL,
    DocumentoCliente NVARCHAR(20) NOT NULL,
    NombreCliente NVARCHAR(150) NOT NULL,
    Subtotal DECIMAL(12,2) NOT NULL,
    Impuesto DECIMAL(12,2) NOT NULL,
    Total DECIMAL(12,2) NOT NULL,
    Estado NVARCHAR(20) NOT NULL DEFAULT 'EMITIDO'
        CHECK (Estado IN ('EMITIDO', 'ANULADO')),
    FechaEmision DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT UQ_Comprobante_SerieNumero UNIQUE (TipoComprobante, Serie, Numero)
);
GO

IF COL_LENGTH('dbo.FolioCargos', 'ComprobanteId') IS NULL
    ALTER TABLE dbo.FolioCargos ADD ComprobanteId INT NULL FOREIGN KEY REFERENCES Comprobantes(ComprobanteId);
GO

-- Soporta pagos mixtos, multimoneda y número de operación
IF OBJECT_ID('dbo.Pagos', 'U') IS NULL
CREATE TABLE Pagos (
    PagoId INT IDENTITY(1,1) PRIMARY KEY,
    FolioId INT NOT NULL FOREIGN KEY REFERENCES Folios(FolioId),
    TurnoCajaId INT NOT NULL FOREIGN KEY REFERENCES TurnosCaja(TurnoCajaId),
    ComprobanteId INT NULL FOREIGN KEY REFERENCES Comprobantes(ComprobanteId),
    UsuarioId INT NOT NULL FOREIGN KEY REFERENCES Usuarios(UsuarioId),
    MetodoPago NVARCHAR(30) NOT NULL
        CHECK (MetodoPago IN ('EFECTIVO', 'TARJETA_POS', 'YAPE_PLIN', 'TRANSFERENCIA')),
    Moneda NVARCHAR(10) NOT NULL DEFAULT 'PEN',
    TipoCambio DECIMAL(10,4) NOT NULL DEFAULT 1.0000,
    MontoOriginal DECIMAL(12,2) NOT NULL,
    MontoMonedaBase AS (ROUND(MontoOriginal * TipoCambio, 2)) PERSISTED,
    NumeroReferencia NVARCHAR(80) NULL, -- Nro operación POS / Yape / Transferencia
    FechaPago DATETIME2 NOT NULL DEFAULT GETDATE(),
    Anulado BIT NOT NULL DEFAULT 0
);
GO

-- ============================================================================
-- BLOQUE 5: OPERACIÓN INTERNA (3 tablas)
-- ============================================================================

IF OBJECT_ID('dbo.IncidenciasMantenimiento', 'U') IS NULL
CREATE TABLE IncidenciasMantenimiento (
    IncidenciaId INT IDENTITY(1,1) PRIMARY KEY,
    HabitacionId INT NOT NULL FOREIGN KEY REFERENCES Habitaciones(HabitacionId),
    UsuarioReportaId INT NOT NULL FOREIGN KEY REFERENCES Usuarios(UsuarioId),
    UsuarioAsignadoId INT NULL FOREIGN KEY REFERENCES Usuarios(UsuarioId),
    Descripcion NVARCHAR(400) NOT NULL,
    Prioridad NVARCHAR(15) NOT NULL DEFAULT 'MEDIA'
        CHECK (Prioridad IN ('BAJA', 'MEDIA', 'ALTA', 'URGENTE')),
    BloqueaHabitacion BIT NOT NULL DEFAULT 0,
    Estado NVARCHAR(20) NOT NULL DEFAULT 'ABIERTA'
        CHECK (Estado IN ('ABIERTA', 'EN_PROCESO', 'RESUELTA')),
    FechaReporte DATETIME2 NOT NULL DEFAULT GETDATE(),
    FechaResolucion DATETIME2 NULL
);
GO

IF OBJECT_ID('dbo.BitacoraTurnos', 'U') IS NULL
CREATE TABLE BitacoraTurnos (
    BitacoraId INT IDENTITY(1,1) PRIMARY KEY,
    TurnoCajaId INT NULL FOREIGN KEY REFERENCES TurnosCaja(TurnoCajaId),
    UsuarioId INT NOT NULL FOREIGN KEY REFERENCES Usuarios(UsuarioId),
    HabitacionId INT NULL FOREIGN KEY REFERENCES Habitaciones(HabitacionId),
    Mensaje NVARCHAR(500) NOT NULL,
    EsPendiente BIT NOT NULL DEFAULT 1,
    Resuelto BIT NOT NULL DEFAULT 0,
    FechaRegistro DATETIME2 NOT NULL DEFAULT GETDATE()
);
GO

IF OBJECT_ID('dbo.ObjetosPerdidos', 'U') IS NULL
CREATE TABLE ObjetosPerdidos (
    ObjetoId INT IDENTITY(1,1) PRIMARY KEY,
    HabitacionId INT NULL FOREIGN KEY REFERENCES Habitaciones(HabitacionId),
    HuespedId INT NULL FOREIGN KEY REFERENCES Huespedes(HuespedId),
    UsuarioRegistroId INT NOT NULL FOREIGN KEY REFERENCES Usuarios(UsuarioId),
    Descripcion NVARCHAR(300) NOT NULL,
    LugarHallazgo NVARCHAR(150) NULL,
    Estado NVARCHAR(20) NOT NULL DEFAULT 'EN_CUSTODIA'
        CHECK (Estado IN ('EN_CUSTODIA', 'DEVUELTO', 'DESCARTADO')),
    FechaHallazgo DATETIME2 NOT NULL DEFAULT GETDATE(),
    FechaEntrega DATETIME2 NULL
);
GO

-- ============================================================================
-- ÍNDICES PARA RACK, CAJA Y KARDEX
-- ============================================================================

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_ReservaHabitaciones_Fechas' AND object_id = OBJECT_ID('dbo.ReservaHabitaciones'))
    CREATE INDEX IX_ReservaHabitaciones_Fechas ON ReservaHabitaciones (HabitacionId, FechaInicio, FechaFin) INCLUDE (Estado);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Reservas_Estado_Fechas' AND object_id = OBJECT_ID('dbo.Reservas'))
    CREATE INDEX IX_Reservas_Estado_Fechas ON Reservas (Estado, FechaEntradaProgramada, FechaSalidaProgramada);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_FolioCargos_Folio' AND object_id = OBJECT_ID('dbo.FolioCargos'))
    CREATE INDEX IX_FolioCargos_Folio ON FolioCargos (FolioId, Anulado);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Pagos_TurnoCaja' AND object_id = OBJECT_ID('dbo.Pagos'))
    CREATE INDEX IX_Pagos_TurnoCaja ON Pagos (TurnoCajaId, Anulado);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Kardex_Producto_Fecha' AND object_id = OBJECT_ID('dbo.KardexInventario'))
    CREATE INDEX IX_Kardex_Producto_Fecha ON KardexInventario (ProductoId, FechaMovimiento DESC);
GO
