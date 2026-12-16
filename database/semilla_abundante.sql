-- ============================================================================
-- SEMILLA ABUNDANTE DE DEMOSTRACIÓN PARA HOTELPMS
-- Puebla las 20 tablas manteniendo intactos los usuarios y registros base.
-- Relativo a la fecha actual (GETDATE()) para que Panel, Calendario y Reportes
-- muestren información viva desde el primer instante.
-- ============================================================================

USE HotelPMS;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET NOCOUNT ON;
SET XACT_ABORT ON;

IF EXISTS (SELECT 1 FROM dbo.Reservas WHERE CodigoReserva = N'RES-2026-0002')
BEGIN
    PRINT N'La semilla abundante ya fue aplicada anteriormente (RES-2026-0002 ya existe).';
    RETURN;
END

BEGIN TRY
    BEGIN TRANSACTION;

    DECLARE @Hoy DATE = CAST(GETDATE() AS DATE);
    DECLARE @Ahora DATETIME2 = SYSDATETIME();

    -- ========================================================================
    -- 1. USUARIOS ADICIONALES (Conserva admin=1, recepcion=2, limpieza=3, mant=4)
    -- ========================================================================
    DECLARE @HashRecep NVARCHAR(255) = (SELECT TOP 1 PasswordHash FROM dbo.Usuarios WHERE Username = N'recepcion');
    DECLARE @HashLimp  NVARCHAR(255) = (SELECT TOP 1 PasswordHash FROM dbo.Usuarios WHERE Username = N'limpieza');

    IF NOT EXISTS (SELECT 1 FROM dbo.Usuarios WHERE Username = N'recepcion2')
        INSERT INTO dbo.Usuarios (Nombres, Apellidos, Username, PasswordHash, Email, Rol, Activo, FechaCreacion)
        VALUES (N'Sofía', N'Ramírez Torres', N'recepcion2', @HashRecep, N'sofia.ramirez@hotelimperial.pe', N'RECEPCIONISTA', 1, DATEADD(DAY, -40, @Ahora));

    IF NOT EXISTS (SELECT 1 FROM dbo.Usuarios WHERE Username = N'limpieza2')
        INSERT INTO dbo.Usuarios (Nombres, Apellidos, Username, PasswordHash, Email, Rol, Activo, FechaCreacion)
        VALUES (N'Elena', N'Huamán Condori', N'limpieza2', @HashLimp, N'elena.huaman@hotelimperial.pe', N'HOUSEKEEPING', 1, DATEADD(DAY, -35, @Ahora));

    DECLARE @UAdmin INT = (SELECT UsuarioId FROM dbo.Usuarios WHERE Username = N'admin');
    DECLARE @URecep1 INT = (SELECT UsuarioId FROM dbo.Usuarios WHERE Username = N'recepcion');
    DECLARE @URecep2 INT = (SELECT UsuarioId FROM dbo.Usuarios WHERE Username = N'recepcion2');
    DECLARE @ULimp1 INT = (SELECT UsuarioId FROM dbo.Usuarios WHERE Username = N'limpieza');
    DECLARE @UMant INT = (SELECT UsuarioId FROM dbo.Usuarios WHERE Username = N'mantenimiento');

    -- ========================================================================
    -- 2. TIPOS DE HABITACIÓN Y TARIFAS FLEXIBLES (HORAS Y NOCHE)
    -- ========================================================================
    UPDATE dbo.TiposHabitacion
    SET PrecioBaseNoche = 220.00,
        Descripcion = N'Habitación temática especial con jacuzzi y decoración romántica'
    WHERE Nombre = N'San Valentin' AND PrecioBaseNoche = 0;

    IF NOT EXISTS (SELECT 1 FROM dbo.TiposHabitacion WHERE Nombre = N'Doble')
        INSERT INTO dbo.TiposHabitacion (Nombre, Descripcion, CapacidadAdultos, CapacidadNinos, PrecioBaseNoche, Activo)
        VALUES (N'Doble', N'Dos camas de plaza y media, TV Smart 50", escritorio y baño privado', 2, 1, 130.00, 1);

    IF NOT EXISTS (SELECT 1 FROM dbo.TiposHabitacion WHERE Nombre = N'Junior Suite')
        INSERT INTO dbo.TiposHabitacion (Nombre, Descripcion, CapacidadAdultos, CapacidadNinos, PrecioBaseNoche, Activo)
        VALUES (N'Junior Suite', N'Cama King, sala de estar, minibar completo y balcón exterior', 2, 2, 220.00, 1);

    DECLARE @TipoMat INT = (SELECT TipoHabitacionId FROM dbo.TiposHabitacion WHERE Nombre = N'Matrimonial');
    DECLARE @TipoSim INT = (SELECT TipoHabitacionId FROM dbo.TiposHabitacion WHERE Nombre = N'Simple');
    DECLARE @TipoSui INT = (SELECT TipoHabitacionId FROM dbo.TiposHabitacion WHERE Nombre = N'Suite');
    DECLARE @TipoVal INT = (SELECT TipoHabitacionId FROM dbo.TiposHabitacion WHERE Nombre = N'San Valentin');
    DECLARE @TipoDob INT = (SELECT TipoHabitacionId FROM dbo.TiposHabitacion WHERE Nombre = N'Doble');
    DECLARE @TipoJSu INT = (SELECT TipoHabitacionId FROM dbo.TiposHabitacion WHERE Nombre = N'Junior Suite');

    -- Tarifas faltantes para que todos los tipos tengan bloques por horas y por noche
    INSERT INTO dbo.Tarifas (TipoHabitacionId, Nombre, Modalidad, CantidadHoras, Precio, FechaInicio, FechaFin, Activo)
    SELECT v.TipoHabitacionId, v.Nombre, v.Modalidad, v.CantidadHoras, v.Precio, NULL, NULL, 1
    FROM (VALUES
        (@TipoMat, N'Matrimonial · 4 horas', N'HORAS', 4, 65.00),
        (@TipoMat, N'Matrimonial · 12 horas', N'HORAS', 12, 120.00),
        (@TipoMat, N'Matrimonial · Por Noche', N'NOCHE', NULL, 150.00),
        (@TipoSui, N'Suite · 4 horas', N'HORAS', 4, 150.00),
        (@TipoSui, N'Suite · Por Noche', N'NOCHE', NULL, 300.00),
        (@TipoDob, N'Doble · 4 horas', N'HORAS', 4, 60.00),
        (@TipoDob, N'Doble · 12 horas', N'HORAS', 12, 110.00),
        (@TipoDob, N'Doble · Por Noche', N'NOCHE', NULL, 130.00),
        (@TipoJSu, N'Junior Suite · 4 horas', N'HORAS', 4, 110.00),
        (@TipoJSu, N'Junior Suite · 12 horas', N'HORAS', 12, 180.00),
        (@TipoJSu, N'Junior Suite · Por Noche', N'NOCHE', NULL, 220.00),
        (@TipoVal, N'San Valentin · 12 horas', N'HORAS', 12, 260.00),
        (@TipoVal, N'San Valentin · Por Noche', N'NOCHE', NULL, 320.00)
    ) AS v(TipoHabitacionId, Nombre, Modalidad, CantidadHoras, Precio)
    WHERE NOT EXISTS (
        SELECT 1 FROM dbo.Tarifas t
        WHERE t.TipoHabitacionId = v.TipoHabitacionId AND t.Nombre = v.Nombre
    );

    -- ========================================================================
    -- 3. HABITACIONES (15 habitaciones en 3 pisos)
    -- ========================================================================
    INSERT INTO dbo.Habitaciones (TipoHabitacionId, Numero, Piso, EstadoOperativo, EstadoLimpieza, Notas, Activo)
    SELECT v.TipoHabitacionId, v.Numero, v.Piso, v.EstadoOperativo, v.EstadoLimpieza, v.Notas, 1
    FROM (VALUES
        (@TipoDob, N'104', 1, N'OCUPADA',    N'LIMPIA',        N'Vista al jardín interior'),
        (@TipoSim, N'105', 1, N'DISPONIBLE', N'EN_LIMPIEZA',   N'Cerca de recepción'),
        (@TipoMat, N'201', 2, N'OCUPADA',    N'LIMPIA',        N'Cama Queen, aire acondicionado'),
        (@TipoDob, N'202', 2, N'RESERVADA',  N'LIMPIA',        N'Ideal para familias o compañeros'),
        (@TipoSim, N'203', 2, N'BLOQUEADA',  N'MANTENIMIENTO', N'Bloqueada por reparación de válvula de ducha'),
        (@TipoMat, N'204', 2, N'DISPONIBLE', N'LIMPIA',        N'Piso laminado nuevo'),
        (@TipoJSu, N'205', 2, N'OCUPADA',    N'LIMPIA',        N'Balcón hacia la avenida'),
        (@TipoSui, N'301', 3, N'OCUPADA',    N'LIMPIA',        N'Suite presidencial con tina hidromasaje'),
        (@TipoVal, N'302', 3, N'OCUPADA',    N'LIMPIA',        N'Ambientación especial y luces LED'),
        (@TipoJSu, N'303', 3, N'RESERVADA',  N'LIMPIA',        N'Minibar surtido'),
        (@TipoDob, N'304', 3, N'DISPONIBLE', N'SUCIA',         N'Check-out reciente de la mañana'),
        (@TipoMat, N'305', 3, N'DISPONIBLE', N'LIMPIA',        N'Zona silenciosa del tercer piso')
    ) AS v(TipoHabitacionId, Numero, Piso, EstadoOperativo, EstadoLimpieza, Notas)
    WHERE NOT EXISTS (SELECT 1 FROM dbo.Habitaciones h WHERE h.Numero = v.Numero);

    -- Estados actuales coherentes para las 3 habitaciones originales
    UPDATE dbo.Habitaciones SET EstadoOperativo = N'OCUPADA',    EstadoLimpieza = N'LIMPIA' WHERE Numero = N'101';
    UPDATE dbo.Habitaciones SET EstadoOperativo = N'DISPONIBLE', EstadoLimpieza = N'SUCIA'  WHERE Numero = N'102';
    UPDATE dbo.Habitaciones SET EstadoOperativo = N'DISPONIBLE', EstadoLimpieza = N'LIMPIA' WHERE Numero = N'103';

    DECLARE @H101 INT = (SELECT HabitacionId FROM dbo.Habitaciones WHERE Numero = N'101');
    DECLARE @H102 INT = (SELECT HabitacionId FROM dbo.Habitaciones WHERE Numero = N'102');
    DECLARE @H103 INT = (SELECT HabitacionId FROM dbo.Habitaciones WHERE Numero = N'103');
    DECLARE @H104 INT = (SELECT HabitacionId FROM dbo.Habitaciones WHERE Numero = N'104');
    DECLARE @H105 INT = (SELECT HabitacionId FROM dbo.Habitaciones WHERE Numero = N'105');
    DECLARE @H201 INT = (SELECT HabitacionId FROM dbo.Habitaciones WHERE Numero = N'201');
    DECLARE @H202 INT = (SELECT HabitacionId FROM dbo.Habitaciones WHERE Numero = N'202');
    DECLARE @H203 INT = (SELECT HabitacionId FROM dbo.Habitaciones WHERE Numero = N'203');
    DECLARE @H204 INT = (SELECT HabitacionId FROM dbo.Habitaciones WHERE Numero = N'204');
    DECLARE @H205 INT = (SELECT HabitacionId FROM dbo.Habitaciones WHERE Numero = N'205');
    DECLARE @H301 INT = (SELECT HabitacionId FROM dbo.Habitaciones WHERE Numero = N'301');
    DECLARE @H302 INT = (SELECT HabitacionId FROM dbo.Habitaciones WHERE Numero = N'302');
    DECLARE @H303 INT = (SELECT HabitacionId FROM dbo.Habitaciones WHERE Numero = N'303');
    DECLARE @H304 INT = (SELECT HabitacionId FROM dbo.Habitaciones WHERE Numero = N'304');
    DECLARE @H305 INT = (SELECT HabitacionId FROM dbo.Habitaciones WHERE Numero = N'305');

    -- IDs de Tarifas frecuentes
    DECLARE @TarSim4h  INT = (SELECT TOP 1 TarifaId FROM dbo.Tarifas WHERE TipoHabitacionId = @TipoSim AND Modalidad = N'HORAS' AND CantidadHoras = 4);
    DECLARE @TarSim12h INT = (SELECT TOP 1 TarifaId FROM dbo.Tarifas WHERE TipoHabitacionId = @TipoSim AND Modalidad = N'HORAS' AND CantidadHoras = 12);
    DECLARE @TarSimNoc INT = (SELECT TOP 1 TarifaId FROM dbo.Tarifas WHERE TipoHabitacionId = @TipoSim AND Modalidad = N'NOCHE');
    DECLARE @TarMat4h  INT = (SELECT TOP 1 TarifaId FROM dbo.Tarifas WHERE TipoHabitacionId = @TipoMat AND Modalidad = N'HORAS' AND CantidadHoras = 4);
    DECLARE @TarMat12h INT = (SELECT TOP 1 TarifaId FROM dbo.Tarifas WHERE TipoHabitacionId = @TipoMat AND Modalidad = N'HORAS' AND CantidadHoras = 12);
    DECLARE @TarMatNoc INT = (SELECT TOP 1 TarifaId FROM dbo.Tarifas WHERE TipoHabitacionId = @TipoMat AND Modalidad = N'NOCHE');
    DECLARE @TarDobNoc INT = (SELECT TOP 1 TarifaId FROM dbo.Tarifas WHERE TipoHabitacionId = @TipoDob AND Modalidad = N'NOCHE');
    DECLARE @TarJSuNoc INT = (SELECT TOP 1 TarifaId FROM dbo.Tarifas WHERE TipoHabitacionId = @TipoJSu AND Modalidad = N'NOCHE');
    DECLARE @TarSuiNoc INT = (SELECT TOP 1 TarifaId FROM dbo.Tarifas WHERE TipoHabitacionId = @TipoSui AND Modalidad = N'NOCHE');
    DECLARE @TarSui12h INT = (SELECT TOP 1 TarifaId FROM dbo.Tarifas WHERE TipoHabitacionId = @TipoSui AND Modalidad = N'HORAS' AND CantidadHoras = 12);
    DECLARE @TarVal4h  INT = (SELECT TOP 1 TarifaId FROM dbo.Tarifas WHERE TipoHabitacionId = @TipoVal AND Modalidad = N'HORAS' AND CantidadHoras = 4);
    DECLARE @TarValNoc INT = (SELECT TOP 1 TarifaId FROM dbo.Tarifas WHERE TipoHabitacionId = @TipoVal AND Modalidad = N'NOCHE');

    -- ========================================================================
    -- 4. HUÉSPEDES (Nacionales y Extranjeros - 24 en total)
    -- ========================================================================
    INSERT INTO dbo.Huespedes (TipoDocumento, NumeroDocumento, Nombres, Apellidos, Nacionalidad, FechaNacimiento, Telefono, Email, FechaRegistro)
    SELECT v.TipoDocumento, v.NumeroDocumento, v.Nombres, v.Apellidos, v.Nacionalidad, v.FechaNacimiento, v.Telefono, v.Email, DATEADD(DAY, v.DiasReg, @Ahora)
    FROM (VALUES
        (N'DNI',       N'45812390', N'Mateo',      N'Salazar Rojas',     N'Peruana',       '1991-04-12', N'987654321', N'mateo.salazar@gmail.com',    -25),
        (N'DNI',       N'71234901', N'Valeria',    N'Cárdenas Paredes',  N'Peruana',       '1995-08-23', N'945123876', N'valeria.cardenas@outlook.com',-24),
        (N'PASAPORTE', N'CL9081234',N'Sebastián',  N'Fuentes Lagos',     N'Chilena',       '1988-11-03', N'+56982341122',N'sfuentes@empresa.cl',      -22),
        (N'PASAPORTE', N'CO7741209',N'Camila',     N'GómezRestrepo',     N'Colombiana',    '1993-02-18', N'+573104458899',N'camilagomez@mail.co',     -20),
        (N'DNI',       N'40987612', N'Diego',      N'Fernández Silva',   N'Peruana',       '1985-06-30', N'999234561', N'dfernandez@corporacion.pe',  -19),
        (N'CE',        N'003918274',N'Lucas',      N'Benítez Acosta',    N'Argentina',     '1990-09-14', N'912883746', N'lucas.benitez@gmail.com',    -18),
        (N'DNI',       N'73451298', N'Fiorella',   N'Mendoza Castro',    N'Peruana',       '1997-01-25', N'976445321', N'fiore.mendoza@gmail.com',    -16),
        (N'PASAPORTE', N'US4419283',N'Daniel',     N'Miller Carter',     N'Estadounidense', '1982-12-07', N'+13058829100',N'dmiller@travelus.com',      -15),
        (N'DNI',       N'44120987', N'Renato',     N'Chávez Villanueva', N'Peruana',       '1989-07-19', N'965112098', N'renato.chavez@yahoo.es',     -14),
        (N'DNI',       N'76123045', N'Andrea',     N'Vásquez Delgado',   N'Peruana',       '1998-03-11', N'934098712', N'andrea.vasquez@gmail.com',   -12),
        (N'PASAPORTE', N'ES5582910',N'Javier',     N'Navarro Ortega',    N'Española',      '1986-05-27', N'+34612998341',N'jnavarro@consultores.es',    -11),
        (N'DNI',       N'41239876', N'Karina',     N'Palacios Herrera',  N'Peruana',       '1987-10-02', N'954321876', N'kpalacios@hotmail.com',      -10),
        (N'CE',        N'004827193',N'Thiago',     N'Oliveira Santos',   N'Brasileña',     '1992-08-09', N'923817264', N'thiago.oliveira@uol.com.br',  -8),
        (N'DNI',       N'74882103', N'Bruno',      N'Zevallos León',     N'Peruana',       '1996-11-21', N'981726354', N'bzevallos@gmail.com',         -7),
        (N'DNI',       N'46771234', N'Mónica',     N'Aguilar Soto',      N'Peruana',       '1990-02-14', N'942198374', N'monica.aguilar@gmail.com',    -6),
        (N'PASAPORTE', N'EC3319842',N'Paola',      N'Cevallos Mora',     N'Ecuatoriana',   '1994-06-15', N'+593991234567',N'paola.cevallos@mail.ec',     -5),
        (N'DNI',       N'70192837', N'Gonzalo',    N'Ríos Morales',      N'Peruana',       '1993-09-28', N'973615243', N'gonzalo.rios@gmail.com',      -4),
        (N'DNI',       N'43918273', N'Patricia',   N'Córdova Lozano',    N'Peruana',       '1984-01-09', N'964538271', N'paty.cordova@empresa.pe',     -3),
        (N'PASAPORTE', N'FR8821094',N'Claire',     N'Laurent Moreau',    N'Francesa',      '1991-04-04', N'+33612889012',N'claire.laurent@orange.fr',    -2),
        (N'DNI',       N'72910485', N'Rodrigo',    N'Pinedo Guzmán',     N'Peruana',       '1999-12-12', N'918273645', N'rodrigo.pinedo@gmail.com',    -1),
        (N'DNI',       N'48912034', N'Ximena',     N'Talledo Ruiz',      N'Peruana',       '1995-07-07', N'956473829', N'ximena.talledo@gmail.com',    -1),
        (N'CE',        N'005192834',N'Andrés',     N'Urdaneta Blanco',   N'Venezolana',    '1989-03-30', N'937465829', N'aurdaneta@gmail.com',          0)
    ) AS v(TipoDocumento, NumeroDocumento, Nombres, Apellidos, Nacionalidad, FechaNacimiento, Telefono, Email, DiasReg)
    WHERE NOT EXISTS (
        SELECT 1 FROM dbo.Huespedes h
        WHERE h.TipoDocumento = v.TipoDocumento AND h.NumeroDocumento = v.NumeroDocumento
    );

    -- Limpiar typo menor si existió en el nombre
    UPDATE dbo.Huespedes SET Apellidos = N'Gómez Restrepo' WHERE NumeroDocumento = N'CO7741209';

    DECLARE @HuespClaudio INT = (SELECT HuespedId FROM dbo.Huespedes WHERE NumeroDocumento = N'72493906');
    DECLARE @HuespAlessia INT = (SELECT HuespedId FROM dbo.Huespedes WHERE NumeroDocumento = N'06888744');
    DECLARE @HuespMateo   INT = (SELECT HuespedId FROM dbo.Huespedes WHERE NumeroDocumento = N'45812390');
    DECLARE @HuespValeria INT = (SELECT HuespedId FROM dbo.Huespedes WHERE NumeroDocumento = N'71234901');
    DECLARE @HuespSebast  INT = (SELECT HuespedId FROM dbo.Huespedes WHERE NumeroDocumento = N'CL9081234');
    DECLARE @HuespCamila  INT = (SELECT HuespedId FROM dbo.Huespedes WHERE NumeroDocumento = N'CO7741209');
    DECLARE @HuespDiego   INT = (SELECT HuespedId FROM dbo.Huespedes WHERE NumeroDocumento = N'40987612');
    DECLARE @HuespLucas   INT = (SELECT HuespedId FROM dbo.Huespedes WHERE NumeroDocumento = N'003918274');
    DECLARE @HuespFiore   INT = (SELECT HuespedId FROM dbo.Huespedes WHERE NumeroDocumento = N'73451298');
    DECLARE @HuespDaniel  INT = (SELECT HuespedId FROM dbo.Huespedes WHERE NumeroDocumento = N'US4419283');
    DECLARE @HuespRenato  INT = (SELECT HuespedId FROM dbo.Huespedes WHERE NumeroDocumento = N'44120987');
    DECLARE @HuespAndrea  INT = (SELECT HuespedId FROM dbo.Huespedes WHERE NumeroDocumento = N'76123045');
    DECLARE @HuespJavier  INT = (SELECT HuespedId FROM dbo.Huespedes WHERE NumeroDocumento = N'ES5582910');
    DECLARE @HuespKarina  INT = (SELECT HuespedId FROM dbo.Huespedes WHERE NumeroDocumento = N'41239876');
    DECLARE @HuespThiago  INT = (SELECT HuespedId FROM dbo.Huespedes WHERE NumeroDocumento = N'004827193');
    DECLARE @HuespBruno   INT = (SELECT HuespedId FROM dbo.Huespedes WHERE NumeroDocumento = N'74882103');
    DECLARE @HuespMonica  INT = (SELECT HuespedId FROM dbo.Huespedes WHERE NumeroDocumento = N'46771234');
    DECLARE @HuespPaola   INT = (SELECT HuespedId FROM dbo.Huespedes WHERE NumeroDocumento = N'EC3319842');
    DECLARE @HuespGonzalo INT = (SELECT HuespedId FROM dbo.Huespedes WHERE NumeroDocumento = N'70192837');
    DECLARE @HuespPaty    INT = (SELECT HuespedId FROM dbo.Huespedes WHERE NumeroDocumento = N'43918273');
    DECLARE @HuespClaire  INT = (SELECT HuespedId FROM dbo.Huespedes WHERE NumeroDocumento = N'FR8821094');
    DECLARE @HuespRodrigo INT = (SELECT HuespedId FROM dbo.Huespedes WHERE NumeroDocumento = N'72910485');
    DECLARE @HuespXimena  INT = (SELECT HuespedId FROM dbo.Huespedes WHERE NumeroDocumento = N'48912034');
    DECLARE @HuespAndres  INT = (SELECT HuespedId FROM dbo.Huespedes WHERE NumeroDocumento = N'005192834');

    -- ========================================================================
    -- 5. PRODUCTOS E INVENTARIO + KARDEX COMPLETO
    -- ========================================================================
    INSERT INTO dbo.Productos (Categoria, CodigoBarras, Nombre, CostoCompra, PrecioVenta, StockActual, StockMinimo, EsVendible, Activo)
    SELECT v.Categoria, v.CodigoBarras, v.Nombre, v.CostoCompra, v.PrecioVenta, v.StockActual, v.StockMinimo, v.EsVendible, 1
    FROM (VALUES
        (N'Bebidas',            N'775010100101', N'Agua Mineral San Mateo 600ml',   1.10,  3.50, 42, 10, 1),
        (N'Bebidas',            N'775010100102', N'Inca Kola 500ml',                1.80,  4.50, 30,  8, 1),
        (N'Bebidas',            N'775010100103', N'Cerveza Pilsen Callao 355ml',    3.20,  8.00, 36, 12, 1),
        (N'Bebidas',            N'775010100104', N'Cerveza Cusqueña Trigo 330ml',   3.80, 10.00, 24,  8, 1),
        (N'Bebidas',            N'775010100105', N'Energizante Red Bull 250ml',     5.50, 12.00,  3,  6, 1), -- Stock bajo
        (N'Bebidas',            N'775010100106', N'Vino Tabernero Rosé 750ml',     22.00, 48.00,  8,  3, 1),
        (N'Bebidas',            N'775010100107', N'Jugo Frugos Durazno 300ml',      1.50,  4.00, 18,  6, 1),
        (N'Snacks',             N'775020200201', N'Papas Lay''s Clásicas 45g',      1.60,  4.50, 25,  8, 1),
        (N'Snacks',             N'775020200202', N'Chocolate Sublime Clásico',      1.20,  3.50, 32, 10, 1),
        (N'Snacks',             N'775020200203', N'Pringles Original 124g',         6.50, 14.00, 11,  4, 1),
        (N'Snacks',             N'775020200204', N'Galletas Oreo Paquete 4u',       1.00,  3.00,  4,  8, 1), -- Stock bajo
        (N'Snacks',             N'775020200205', N'Maní Salado Karinto 50g',        1.40,  4.00, 19,  6, 1),
        (N'Aseo Personal',      N'775030300301', N'Kit Dental Viajero',             2.50,  7.00, 22,  8, 1),
        (N'Aseo Personal',      N'775030300302', N'Preservativos Durex x3',         6.00, 15.00, 16,  5, 1),
        (N'Aseo Personal',      N'775030300303', N'Desodorante Rexona Roll-On',     6.20, 14.00,  9,  4, 1),
        (N'Amenities/Insumos',  N'INT-AMEN-001', N'Jabón Amenity Hotel 25g',        0.65,  0.00, 12, 20, 0), -- Stock bajo interno
        (N'Amenities/Insumos',  N'INT-AMEN-002', N'Shampoo Sachet Amenity 15ml',    0.55,  0.00, 65, 25, 0),
        (N'Amenities/Insumos',  N'INT-LIMP-001', N'Papel Higiénico Institucional',  1.90,  0.00, 40, 15, 0),
        (N'Amenities/Insumos',  N'INT-LIMP-002', N'Ambientador Lavanda Spray',      7.50,  0.00,  2,  5, 0)  -- Stock bajo interno
    ) AS v(Categoria, CodigoBarras, Nombre, CostoCompra, PrecioVenta, StockActual, StockMinimo, EsVendible)
    WHERE NOT EXISTS (SELECT 1 FROM dbo.Productos p WHERE p.Nombre = v.Nombre);

    DECLARE @ProdCoca   INT = (SELECT ProductoId FROM dbo.Productos WHERE Nombre = N'Coca Cola');
    DECLARE @ProdAgua   INT = (SELECT ProductoId FROM dbo.Productos WHERE Nombre = N'Agua Mineral San Mateo 600ml');
    DECLARE @ProdInca   INT = (SELECT ProductoId FROM dbo.Productos WHERE Nombre = N'Inca Kola 500ml');
    DECLARE @ProdPilsen INT = (SELECT ProductoId FROM dbo.Productos WHERE Nombre = N'Cerveza Pilsen Callao 355ml');
    DECLARE @ProdCusq   INT = (SELECT ProductoId FROM dbo.Productos WHERE Nombre = N'Cerveza Cusqueña Trigo 330ml');
    DECLARE @ProdRedB   INT = (SELECT ProductoId FROM dbo.Productos WHERE Nombre = N'Energizante Red Bull 250ml');
    DECLARE @ProdVino   INT = (SELECT ProductoId FROM dbo.Productos WHERE Nombre = N'Vino Tabernero Rosé 750ml');
    DECLARE @ProdLays   INT = (SELECT ProductoId FROM dbo.Productos WHERE Nombre = N'Papas Lay''s Clásicas 45g');
    DECLARE @ProdSubl   INT = (SELECT ProductoId FROM dbo.Productos WHERE Nombre = N'Chocolate Sublime Clásico');
    DECLARE @ProdPring  INT = (SELECT ProductoId FROM dbo.Productos WHERE Nombre = N'Pringles Original 124g');
    DECLARE @ProdOreo   INT = (SELECT ProductoId FROM dbo.Productos WHERE Nombre = N'Galletas Oreo Paquete 4u');
    DECLARE @ProdKit    INT = (SELECT ProductoId FROM dbo.Productos WHERE Nombre = N'Kit Dental Viajero');
    DECLARE @ProdDurex  INT = (SELECT ProductoId FROM dbo.Productos WHERE Nombre = N'Preservativos Durex x3');
    DECLARE @ProdJabon  INT = (SELECT ProductoId FROM dbo.Productos WHERE Nombre = N'Jabón Amenity Hotel 25g');
    DECLARE @ProdAmb    INT = (SELECT ProductoId FROM dbo.Productos WHERE Nombre = N'Ambientador Lavanda Spray');

    -- Kardex inicial de compras e insumos internos (últimos 20 días)
    INSERT INTO dbo.KardexInventario (ProductoId, UsuarioId, FolioCargoId, TipoMovimiento, Cantidad, StockAnterior, StockNuevo, Motivo, FechaMovimiento)
    VALUES
        (@ProdAgua,   @UAdmin, NULL, N'COMPRA',      48,  0, 48, N'Ingreso de mercadería Proveedor Distribuidora Sur', DATEADD(DAY, -18, @Ahora)),
        (@ProdInca,   @UAdmin, NULL, N'COMPRA',      36,  0, 36, N'Reposición gaseosas',                               DATEADD(DAY, -18, @Ahora)),
        (@ProdPilsen, @UAdmin, NULL, N'COMPRA',      48,  0, 48, N'Compra semanal de bebidas',                         DATEADD(DAY, -16, @Ahora)),
        (@ProdCusq,   @UAdmin, NULL, N'COMPRA',      28,  0, 28, N'Compra semanal de bebidas',                         DATEADD(DAY, -16, @Ahora)),
        (@ProdRedB,   @UAdmin, NULL, N'COMPRA',      12,  0, 12, N'Ingreso inicial energizantes',                      DATEADD(DAY, -15, @Ahora)),
        (@ProdVino,   @UAdmin, NULL, N'COMPRA',      10,  0, 10, N'Compra vinos bodega',                               DATEADD(DAY, -15, @Ahora)),
        (@ProdPring,  @UAdmin, NULL, N'COMPRA',      15,  0, 15, N'Reposición snacks',                                 DATEADD(DAY, -14, @Ahora)),
        (@ProdOreo,   @UAdmin, NULL, N'COMPRA',      12,  0, 12, N'Reposición snacks',                                 DATEADD(DAY, -14, @Ahora)),
        (@ProdJabon,  @UAdmin, NULL, N'COMPRA',      50,  0, 50, N'Compra mensual amenities',                          DATEADD(DAY, -20, @Ahora)),
        (@ProdJabon,  @ULimp1, NULL, N'USO_INTERNO', -38, 50, 12, N'Reposición diaria en habitaciones pisos 1 al 3',   DATEADD(DAY, -4, @Ahora)),
        (@ProdAmb,    @UAdmin, NULL, N'COMPRA',       6,  0,  6, N'Compra insumos limpieza',                           DATEADD(DAY, -15, @Ahora)),
        (@ProdAmb,    @ULimp1, NULL, N'USO_INTERNO', -4,  6,  2, N'Entrega a equipo de housekeeping',                  DATEADD(DAY, -3, @Ahora)),
        (@ProdPilsen, @URecep1,NULL, N'MERMA',       -2, 48, 46, N'Botellas rotas durante acomodo de frigobar',        DATEADD(DAY, -9, @Ahora)),
        (@ProdAgua,   @URecep2,NULL, N'CORTESIA',    -2, 48, 46, N'Cortesía de bienvenida huésped VIP Suite 301',      DATEADD(DAY, -6, @Ahora));

    -- ========================================================================
    -- 6. TURNOS DE CAJA HISTÓRICOS (CERRADOS) Y MANTENEMOS TURNO 1 ABIERTO
    -- ========================================================================
    INSERT INTO dbo.TurnosCaja (UsuarioId, FechaApertura, FechaCierre, MontoInicial, TotalIngresosEfectivo, TotalEgresosEfectivo, MontoFinalEsperado, MontoFinalReal, Diferencia, Estado, Observaciones)
    VALUES
        (@URecep1, DATEADD(HOUR,  8, CAST(DATEADD(DAY, -12, @Hoy) AS DATETIME2)), DATEADD(HOUR, 20, CAST(DATEADD(DAY, -12, @Hoy) AS DATETIME2)), 200.00, 0, 0, NULL, NULL, NULL, N'CERRADO', N'Turno mañana/tarde sin novedades'),
        (@URecep2, DATEADD(HOUR,  8, CAST(DATEADD(DAY,  -9, @Hoy) AS DATETIME2)), DATEADD(HOUR, 21, CAST(DATEADD(DAY,  -9, @Hoy) AS DATETIME2)), 200.00, 0, 0, NULL, NULL, NULL, N'CERRADO', N'Alta rotación de llegadas'),
        (@URecep1, DATEADD(HOUR,  8, CAST(DATEADD(DAY,  -6, @Hoy) AS DATETIME2)), DATEADD(HOUR, 20, CAST(DATEADD(DAY,  -6, @Hoy) AS DATETIME2)), 250.00, 0, 0, NULL, NULL, NULL, N'CERRADO', N'Cierre conforme'),
        (@URecep2, DATEADD(HOUR,  8, CAST(DATEADD(DAY,  -3, @Hoy) AS DATETIME2)), DATEADD(HOUR, 20, CAST(DATEADD(DAY,  -3, @Hoy) AS DATETIME2)), 200.00, 0, 0, NULL, NULL, NULL, N'CERRADO', N'Faltante menor por vuelto de taxi'),
        (@URecep1, DATEADD(HOUR,  8, CAST(DATEADD(DAY,  -1, @Hoy) AS DATETIME2)), DATEADD(HOUR, 21, CAST(DATEADD(DAY,  -1, @Hoy) AS DATETIME2)), 200.00, 0, 0, NULL, NULL, NULL, N'CERRADO', N'Fin de jornada completo');

    DECLARE @TC1 INT = 1; -- Turno abierto actual (recepcion)
    DECLARE @TCH1 INT = (SELECT TurnoCajaId FROM dbo.TurnosCaja WHERE Observaciones = N'Turno mañana/tarde sin novedades');
    DECLARE @TCH2 INT = (SELECT TurnoCajaId FROM dbo.TurnosCaja WHERE Observaciones = N'Alta rotación de llegadas');
    DECLARE @TCH3 INT = (SELECT TurnoCajaId FROM dbo.TurnosCaja WHERE Observaciones = N'Cierre conforme');
    DECLARE @TCH4 INT = (SELECT TurnoCajaId FROM dbo.TurnosCaja WHERE Observaciones = N'Faltante menor por vuelto de taxi');
    DECLARE @TCH5 INT = (SELECT TurnoCajaId FROM dbo.TurnosCaja WHERE Observaciones = N'Fin de jornada completo');

    -- Caja Chica en turnos históricos y en el turno abierto de hoy
    INSERT INTO dbo.MovimientosCajaChica (TurnoCajaId, UsuarioId, Tipo, Concepto, Monto, NumeroComprobante, FechaHora)
    VALUES
        (@TCH1, @URecep1, N'EGRESO',  N'Compra de 3 bidones de agua San Luis 20L',          27.00, N'BOL-00412', DATEADD(HOUR, 11, CAST(DATEADD(DAY, -12, @Hoy) AS DATETIME2))),
        (@TCH2, @URecep2, N'EGRESO',  N'Compra de focos LED cálidos de repuesto',           42.00, N'BOL-00819', DATEADD(HOUR, 14, CAST(DATEADD(DAY,  -9, @Hoy) AS DATETIME2))),
        (@TCH3, @URecep1, N'EGRESO',  N'Movilidad urgente para recojo de sábanas',          18.00, N'REC-012',   DATEADD(HOUR, 16, CAST(DATEADD(DAY,  -6, @Hoy) AS DATETIME2))),
        (@TCH4, @URecep2, N'INGRESO', N'Reposición de sencillo enviada por gerencia',      100.00, N'INT-003',   DATEADD(HOUR, 10, CAST(DATEADD(DAY,  -3, @Hoy) AS DATETIME2))),
        (@TCH5, @URecep1, N'EGRESO',  N'Retiro parcial de efectivo por administrador',     120.00, N'VAL-088',   DATEADD(HOUR, 18, CAST(DATEADD(DAY,  -1, @Hoy) AS DATETIME2))),
        (@TC1,  @URecep1, N'EGRESO',  N'Compra urgente de pilas AA para controles TV',      16.00, N'BOL-01920', DATEADD(HOUR, 10, CAST(@Hoy AS DATETIME2)));

    -- ========================================================================
    -- 7. RESERVAS + RESERVA HABITACIONES + ACOMPAÑANTES (22 reservas nuevas)
    --    Cubriendo: CHECK_OUT históricos, Room Move, Grupales, Horarios,
    --    EN_CASA actuales (algunos salen hoy), Llegadas Hoy, Futuras, Cancelada, No-Show
    -- ========================================================================
    DECLARE @R2 INT, @R3 INT, @R4 INT, @R5 INT, @R6 INT, @R7 INT, @R8 INT, @R9 INT, @R10 INT, @R11 INT;
    DECLARE @R12 INT, @R13 INT, @R14 INT, @R15 INT, @R16 INT, @R17 INT, @R18 INT, @R19 INT, @R20 INT, @R21 INT, @R22 INT, @R23 INT;

    -- ---------- HISTÓRICAS (CHECK_OUT) ----------
    -- R2: Estancia 2 noches en 201 (Matrimonial) con cochera y acompañante (-12 a -10 días)
    INSERT INTO dbo.Reservas (CodigoReserva, HuespedTitularId, UsuarioRegistroId, Canal, FechaCreacion, FechaEntradaProgramada, FechaSalidaProgramada, FechaCheckInReal, FechaCheckOutReal, Estado, EsReservaGrupal, Observaciones)
    VALUES (N'RES-2026-0002', @HuespMateo, @URecep1, N'BOOKING', DATEADD(DAY, -15, @Ahora),
            DATEADD(HOUR, 14, CAST(DATEADD(DAY, -12, @Hoy) AS DATETIME2)), DATEADD(HOUR, 12, CAST(DATEADD(DAY, -10, @Hoy) AS DATETIME2)),
            DATEADD(HOUR, 14, CAST(DATEADD(DAY, -12, @Hoy) AS DATETIME2)), DATEADD(HOUR, 11, CAST(DATEADD(DAY, -10, @Hoy) AS DATETIME2)),
            N'CHECK_OUT', 0, N'Solicitó cama matrimonial y cochera cubierta');
    SET @R2 = SCOPE_IDENTITY();

    -- R3: Estancia con ROOM MOVE (de 102 Simple a 301 Suite por solicitud de mejora, -10 a -8 días)
    INSERT INTO dbo.Reservas (CodigoReserva, HuespedTitularId, UsuarioRegistroId, Canal, FechaCreacion, FechaEntradaProgramada, FechaSalidaProgramada, FechaCheckInReal, FechaCheckOutReal, Estado, EsReservaGrupal, Observaciones)
    VALUES (N'RES-2026-0003', @HuespSebast, @URecep2, N'DIRECTO', DATEADD(DAY, -11, @Ahora),
            DATEADD(HOUR, 15, CAST(DATEADD(DAY, -10, @Hoy) AS DATETIME2)), DATEADD(HOUR, 12, CAST(DATEADD(DAY, -8, @Hoy) AS DATETIME2)),
            DATEADD(HOUR, 15, CAST(DATEADD(DAY, -10, @Hoy) AS DATETIME2)), DATEADD(HOUR, 12, CAST(DATEADD(DAY, -8, @Hoy) AS DATETIME2)),
            N'CHECK_OUT', 0, N'Huésped solicitó upgrade de habitación al llegar');
    SET @R3 = SCOPE_IDENTITY();

    -- R4: Estancia por 4 horas en 302 (San Valentin) (-9 días)
    INSERT INTO dbo.Reservas (CodigoReserva, HuespedTitularId, UsuarioRegistroId, Canal, FechaCreacion, FechaEntradaProgramada, FechaSalidaProgramada, FechaCheckInReal, FechaCheckOutReal, Estado, EsReservaGrupal, Observaciones)
    VALUES (N'RES-2026-0004', @HuespFiore, @URecep2, N'WHATSAPP', DATEADD(DAY, -9, @Ahora),
            DATEADD(HOUR, 16, CAST(DATEADD(DAY, -9, @Hoy) AS DATETIME2)), DATEADD(HOUR, 20, CAST(DATEADD(DAY, -9, @Hoy) AS DATETIME2)),
            DATEADD(HOUR, 16, CAST(DATEADD(DAY, -9, @Hoy) AS DATETIME2)), DATEADD(HOUR, 20, CAST(DATEADD(DAY, -9, @Hoy) AS DATETIME2)),
            N'CHECK_OUT', 0, N'Bloque de 4 horas con vino de cortesía pagado');
    SET @R4 = SCOPE_IDENTITY();

    -- R5: RESERVA GRUPAL corporativa (2 habitaciones: 104 Doble + 205 Junior Suite, -7 a -5 días)
    INSERT INTO dbo.Reservas (CodigoReserva, HuespedTitularId, UsuarioRegistroId, Canal, FechaCreacion, FechaEntradaProgramada, FechaSalidaProgramada, FechaCheckInReal, FechaCheckOutReal, Estado, EsReservaGrupal, Observaciones)
    VALUES (N'RES-2026-0005', @HuespDiego, @UAdmin, N'DIRECTO', DATEADD(DAY, -10, @Ahora),
            DATEADD(HOUR, 13, CAST(DATEADD(DAY, -7, @Hoy) AS DATETIME2)), DATEADD(HOUR, 12, CAST(DATEADD(DAY, -5, @Hoy) AS DATETIME2)),
            DATEADD(HOUR, 13, CAST(DATEADD(DAY, -7, @Hoy) AS DATETIME2)), DATEADD(HOUR, 12, CAST(DATEADD(DAY, -5, @Hoy) AS DATETIME2)),
            N'CHECK_OUT', 1, N'Delegación comercial Corporación Andina (Factura empresa)');
    SET @R5 = SCOPE_IDENTITY();

    -- R6: Estancia 3 noches huésped estadounidense en 205 Junior Suite (-6 a -3 días)
    INSERT INTO dbo.Reservas (CodigoReserva, HuespedTitularId, UsuarioRegistroId, Canal, FechaCreacion, FechaEntradaProgramada, FechaSalidaProgramada, FechaCheckInReal, FechaCheckOutReal, Estado, EsReservaGrupal, Observaciones)
    VALUES (N'RES-2026-0006', @HuespDaniel, @URecep1, N'AIRBNB', DATEADD(DAY, -12, @Ahora),
            DATEADD(HOUR, 14, CAST(DATEADD(DAY, -6, @Hoy) AS DATETIME2)), DATEADD(HOUR, 12, CAST(DATEADD(DAY, -3, @Hoy) AS DATETIME2)),
            DATEADD(HOUR, 14, CAST(DATEADD(DAY, -6, @Hoy) AS DATETIME2)), DATEADD(HOUR, 13, CAST(DATEADD(DAY, -3, @Hoy) AS DATETIME2)),
            N'CHECK_OUT', 0, N'Pago parcial en dólares USD + late check-out');
    SET @R6 = SCOPE_IDENTITY();

    -- R7: Estancia 2 noches en 202 Doble (-5 a -3 días)
    INSERT INTO dbo.Reservas (CodigoReserva, HuespedTitularId, UsuarioRegistroId, Canal, FechaCreacion, FechaEntradaProgramada, FechaSalidaProgramada, FechaCheckInReal, FechaCheckOutReal, Estado, EsReservaGrupal, Observaciones)
    VALUES (N'RES-2026-0007', @HuespCamila, @URecep2, N'BOOKING', DATEADD(DAY, -9, @Ahora),
            DATEADD(HOUR, 15, CAST(DATEADD(DAY, -5, @Hoy) AS DATETIME2)), DATEADD(HOUR, 12, CAST(DATEADD(DAY, -3, @Hoy) AS DATETIME2)),
            DATEADD(HOUR, 15, CAST(DATEADD(DAY, -5, @Hoy) AS DATETIME2)), DATEADD(HOUR, 11, CAST(DATEADD(DAY, -3, @Hoy) AS DATETIME2)),
            N'CHECK_OUT', 0, N'Incluye servicio de lavandería');
    SET @R7 = SCOPE_IDENTITY();

    -- R8: Estancia 12 horas en 105 Simple (-4 días)
    INSERT INTO dbo.Reservas (CodigoReserva, HuespedTitularId, UsuarioRegistroId, Canal, FechaCreacion, FechaEntradaProgramada, FechaSalidaProgramada, FechaCheckInReal, FechaCheckOutReal, Estado, EsReservaGrupal, Observaciones)
    VALUES (N'RES-2026-0008', @HuespRenato, @URecep1, N'DIRECTO', DATEADD(DAY, -4, @Ahora),
            DATEADD(HOUR, 9, CAST(DATEADD(DAY, -4, @Hoy) AS DATETIME2)), DATEADD(HOUR, 21, CAST(DATEADD(DAY, -4, @Hoy) AS DATETIME2)),
            DATEADD(HOUR, 9, CAST(DATEADD(DAY, -4, @Hoy) AS DATETIME2)), DATEADD(HOUR, 21, CAST(DATEADD(DAY, -4, @Hoy) AS DATETIME2)),
            N'CHECK_OUT', 0, N'Ingreso directo por escala de viaje');
    SET @R8 = SCOPE_IDENTITY();

    -- R9: Estancia 2 noches huésped español en 303 Junior Suite (-3 a -1 días)
    INSERT INTO dbo.Reservas (CodigoReserva, HuespedTitularId, UsuarioRegistroId, Canal, FechaCreacion, FechaEntradaProgramada, FechaSalidaProgramada, FechaCheckInReal, FechaCheckOutReal, Estado, EsReservaGrupal, Observaciones)
    VALUES (N'RES-2026-0009', @HuespJavier, @URecep2, N'BOOKING', DATEADD(DAY, -8, @Ahora),
            DATEADD(HOUR, 14, CAST(DATEADD(DAY, -3, @Hoy) AS DATETIME2)), DATEADD(HOUR, 12, CAST(DATEADD(DAY, -1, @Hoy) AS DATETIME2)),
            DATEADD(HOUR, 14, CAST(DATEADD(DAY, -3, @Hoy) AS DATETIME2)), DATEADD(HOUR, 11, CAST(DATEADD(DAY, -1, @Hoy) AS DATETIME2)),
            N'CHECK_OUT', 0, N'Solicitó factura corporativa');
    SET @R9 = SCOPE_IDENTITY();

    -- R10: Estancia 1 noche en 304 Doble (-1 día a hoy mañana -> dejó 304 SUCIA)
    INSERT INTO dbo.Reservas (CodigoReserva, HuespedTitularId, UsuarioRegistroId, Canal, FechaCreacion, FechaEntradaProgramada, FechaSalidaProgramada, FechaCheckInReal, FechaCheckOutReal, Estado, EsReservaGrupal, Observaciones)
    VALUES (N'RES-2026-0010', @HuespKarina, @URecep1, N'WHATSAPP', DATEADD(DAY, -3, @Ahora),
            DATEADD(HOUR, 14, CAST(DATEADD(DAY, -1, @Hoy) AS DATETIME2)), DATEADD(HOUR, 10, CAST(@Hoy AS DATETIME2)),
            DATEADD(HOUR, 14, CAST(DATEADD(DAY, -1, @Hoy) AS DATETIME2)), DATEADD(HOUR, 10, CAST(@Hoy AS DATETIME2)),
            N'CHECK_OUT', 0, N'Salió temprano hoy por vuelo matutino');
    SET @R10 = SCOPE_IDENTITY();

    -- R11: CANCELADA (-2 días) y R12: NO_SHOW (-1 día)
    INSERT INTO dbo.Reservas (CodigoReserva, HuespedTitularId, UsuarioRegistroId, Canal, FechaCreacion, FechaEntradaProgramada, FechaSalidaProgramada, Estado, EsReservaGrupal, Observaciones)
    VALUES (N'RES-2026-0011', @HuespLucas, @URecep2, N'AIRBNB', DATEADD(DAY, -6, @Ahora),
            DATEADD(HOUR, 14, CAST(DATEADD(DAY, -2, @Hoy) AS DATETIME2)), DATEADD(HOUR, 12, CAST(@Hoy AS DATETIME2)),
            N'CANCELADA', 0, N'Cliente canceló por cambio de itinerario');
    SET @R11 = SCOPE_IDENTITY();

    INSERT INTO dbo.Reservas (CodigoReserva, HuespedTitularId, UsuarioRegistroId, Canal, FechaCreacion, FechaEntradaProgramada, FechaSalidaProgramada, Estado, EsReservaGrupal, Observaciones)
    VALUES (N'RES-2026-0012', @HuespBruno, @URecep1, N'BOOKING', DATEADD(DAY, -5, @Ahora),
            DATEADD(HOUR, 15, CAST(DATEADD(DAY, -1, @Hoy) AS DATETIME2)), DATEADD(HOUR, 12, CAST(@Hoy AS DATETIME2)),
            N'NO_SHOW', 0, N'No se presentó ni respondió llamadas');
    SET @R12 = SCOPE_IDENTITY();

    -- ---------- EN CASA ACTUALMENTE (6 habitaciones ocupadas hoy) ----------
    -- R13: EN_CASA en 101 (Sale HOY tarde -> Salida Pendiente Hoy, con saldo pendiente!)
    INSERT INTO dbo.Reservas (CodigoReserva, HuespedTitularId, UsuarioRegistroId, Canal, FechaCreacion, FechaEntradaProgramada, FechaSalidaProgramada, FechaCheckInReal, Estado, EsReservaGrupal, Observaciones)
    VALUES (N'RES-2026-0013', @HuespValeria, @URecep1, N'WHATSAPP', DATEADD(DAY, -2, @Ahora),
            DATEADD(HOUR, 14, CAST(DATEADD(DAY, -1, @Hoy) AS DATETIME2)), DATEADD(HOUR, 18, CAST(@Hoy AS DATETIME2)),
            DATEADD(HOUR, 14, CAST(DATEADD(DAY, -1, @Hoy) AS DATETIME2)),
            N'EN_CASA', 0, N'Extensión hasta las 18:00 confirmada');
    SET @R13 = SCOPE_IDENTITY();

    -- R14: EN_CASA en 104 Doble (Con acompañante, cochera y salida HOY noche -> Salida Pendiente Hoy)
    INSERT INTO dbo.Reservas (CodigoReserva, HuespedTitularId, UsuarioRegistroId, Canal, FechaCreacion, FechaEntradaProgramada, FechaSalidaProgramada, FechaCheckInReal, Estado, EsReservaGrupal, Observaciones)
    VALUES (N'RES-2026-0014', @HuespThiago, @URecep1, N'BOOKING', DATEADD(DAY, -4, @Ahora),
            DATEADD(HOUR, 13, CAST(DATEADD(DAY, -2, @Hoy) AS DATETIME2)), DATEADD(HOUR, 20, CAST(@Hoy AS DATETIME2)),
            DATEADD(HOUR, 13, CAST(DATEADD(DAY, -2, @Hoy) AS DATETIME2)),
            N'EN_CASA', 0, N'Check-out programado hoy en la tarde');
    SET @R14 = SCOPE_IDENTITY();

    -- R15: EN_CASA en 201 Matrimonial con ROOM MOVE previo (estuvo en 103 y pasó a 201) (-1 a +2 días)
    INSERT INTO dbo.Reservas (CodigoReserva, HuespedTitularId, UsuarioRegistroId, Canal, FechaCreacion, FechaEntradaProgramada, FechaSalidaProgramada, FechaCheckInReal, Estado, EsReservaGrupal, Observaciones)
    VALUES (N'RES-2026-0015', @HuespPaola, @URecep2, N'AIRBNB', DATEADD(DAY, -3, @Ahora),
            DATEADD(HOUR, 14, CAST(DATEADD(DAY, -1, @Hoy) AS DATETIME2)), DATEADD(HOUR, 12, CAST(DATEADD(DAY, 2, @Hoy) AS DATETIME2)),
            DATEADD(HOUR, 14, CAST(DATEADD(DAY, -1, @Hoy) AS DATETIME2)),
            N'EN_CASA', 0, N'Trasladada a 201 por preferencia de piso medio');
    SET @R15 = SCOPE_IDENTITY();

    -- R16: EN_CASA GRUPAL (2 habitaciones: 205 Junior Suite + 301 Suite, -1 a +2 días)
    INSERT INTO dbo.Reservas (CodigoReserva, HuespedTitularId, UsuarioRegistroId, Canal, FechaCreacion, FechaEntradaProgramada, FechaSalidaProgramada, FechaCheckInReal, Estado, EsReservaGrupal, Observaciones)
    VALUES (N'RES-2026-0016', @HuespPaty, @UAdmin, N'DIRECTO', DATEADD(DAY, -4, @Ahora),
            DATEADD(HOUR, 15, CAST(DATEADD(DAY, -1, @Hoy) AS DATETIME2)), DATEADD(HOUR, 12, CAST(DATEADD(DAY, 2, @Hoy) AS DATETIME2)),
            DATEADD(HOUR, 15, CAST(DATEADD(DAY, -1, @Hoy) AS DATETIME2)),
            N'EN_CASA', 1, N'Grupo ejecutivo Congreso Minero - Cuenta Maestra');
    SET @R16 = SCOPE_IDENTITY();

    -- R17: EN_CASA por 4 horas hoy en 302 (San Valentin)
    INSERT INTO dbo.Reservas (CodigoReserva, HuespedTitularId, UsuarioRegistroId, Canal, FechaCreacion, FechaEntradaProgramada, FechaSalidaProgramada, FechaCheckInReal, Estado, EsReservaGrupal, Observaciones)
    VALUES (N'RES-2026-0017', @HuespGonzalo, @URecep1, N'DIRECTO', @Ahora,
            DATEADD(HOUR, 11, CAST(@Hoy AS DATETIME2)), DATEADD(HOUR, 15, CAST(@Hoy AS DATETIME2)),
            DATEADD(HOUR, 11, CAST(@Hoy AS DATETIME2)),
            N'EN_CASA', 0, N'Uso por horas - pareja');
    SET @R17 = SCOPE_IDENTITY();

    -- ---------- LLEGADAS ESPERADAS HOY (2 reservas CONFIRMADA para hoy tarde) ----------
    -- R18: Llega HOY 16:00 a 202 Doble
    INSERT INTO dbo.Reservas (CodigoReserva, HuespedTitularId, UsuarioRegistroId, Canal, FechaCreacion, FechaEntradaProgramada, FechaSalidaProgramada, Estado, EsReservaGrupal, Observaciones)
    VALUES (N'RES-2026-0018', @HuespClaire, @URecep1, N'BOOKING', DATEADD(DAY, -5, @Ahora),
            DATEADD(HOUR, 16, CAST(@Hoy AS DATETIME2)), DATEADD(HOUR, 12, CAST(DATEADD(DAY, 3, @Hoy) AS DATETIME2)),
            N'CONFIRMADA', 0, N'Vuelo internacional llega 15:00, solicita traslado');
    SET @R18 = SCOPE_IDENTITY();

    -- R19: Llega HOY 18:00 a 303 Junior Suite
    INSERT INTO dbo.Reservas (CodigoReserva, HuespedTitularId, UsuarioRegistroId, Canal, FechaCreacion, FechaEntradaProgramada, FechaSalidaProgramada, Estado, EsReservaGrupal, Observaciones)
    VALUES (N'RES-2026-0019', @HuespMonica, @URecep2, N'WHATSAPP', DATEADD(DAY, -2, @Ahora),
            DATEADD(HOUR, 18, CAST(@Hoy AS DATETIME2)), DATEADD(HOUR, 12, CAST(DATEADD(DAY, 2, @Hoy) AS DATETIME2)),
            N'CONFIRMADA', 0, N'Adelanto confirmado por Yape pendiente de cobro total');
    SET @R19 = SCOPE_IDENTITY();

    -- ---------- RESERVAS FUTURAS (Para Calendario y Resumen Mensual) ----------
    -- R20: +1 a +4 días en 103 Suite
    INSERT INTO dbo.Reservas (CodigoReserva, HuespedTitularId, UsuarioRegistroId, Canal, FechaCreacion, FechaEntradaProgramada, FechaSalidaProgramada, Estado, EsReservaGrupal, Observaciones)
    VALUES (N'RES-2026-0020', @HuespRodrigo, @URecep1, N'AIRBNB', DATEADD(DAY, -1, @Ahora),
            DATEADD(HOUR, 14, CAST(DATEADD(DAY, 1, @Hoy) AS DATETIME2)), DATEADD(HOUR, 12, CAST(DATEADD(DAY, 4, @Hoy) AS DATETIME2)),
            N'CONFIRMADA', 0, N'Aniversario, preparar pétalos');
    SET @R20 = SCOPE_IDENTITY();

    -- R21: +2 a +5 días en 204 Matrimonial
    INSERT INTO dbo.Reservas (CodigoReserva, HuespedTitularId, UsuarioRegistroId, Canal, FechaCreacion, FechaEntradaProgramada, FechaSalidaProgramada, Estado, EsReservaGrupal, Observaciones)
    VALUES (N'RES-2026-0021', @HuespXimena, @URecep2, N'DIRECTO', @Ahora,
            DATEADD(HOUR, 14, CAST(DATEADD(DAY, 2, @Hoy) AS DATETIME2)), DATEADD(HOUR, 12, CAST(DATEADD(DAY, 5, @Hoy) AS DATETIME2)),
            N'PENDIENTE', 0, N'Por confirmar depósito de garantía');
    SET @R21 = SCOPE_IDENTITY();

    -- R22: +3 a +7 días en 305 Matrimonial
    INSERT INTO dbo.Reservas (CodigoReserva, HuespedTitularId, UsuarioRegistroId, Canal, FechaCreacion, FechaEntradaProgramada, FechaSalidaProgramada, Estado, EsReservaGrupal, Observaciones)
    VALUES (N'RES-2026-0022', @HuespAndres, @URecep1, N'BOOKING', @Ahora,
            DATEADD(HOUR, 15, CAST(DATEADD(DAY, 3, @Hoy) AS DATETIME2)), DATEADD(HOUR, 12, CAST(DATEADD(DAY, 7, @Hoy) AS DATETIME2)),
            N'CONFIRMADA', 0, N'Huésped frecuente');
    SET @R22 = SCOPE_IDENTITY();

    -- R23: +5 a +8 días en 102 Simple
    INSERT INTO dbo.Reservas (CodigoReserva, HuespedTitularId, UsuarioRegistroId, Canal, FechaCreacion, FechaEntradaProgramada, FechaSalidaProgramada, Estado, EsReservaGrupal, Observaciones)
    VALUES (N'RES-2026-0023', @HuespAndrea, @URecep2, N'WHATSAPP', @Ahora,
            DATEADD(HOUR, 14, CAST(DATEADD(DAY, 5, @Hoy) AS DATETIME2)), DATEADD(HOUR, 12, CAST(DATEADD(DAY, 8, @Hoy) AS DATETIME2)),
            N'CONFIRMADA', 0, N'Viaje de negocios');
    SET @R23 = SCOPE_IDENTITY();

    -- Insertar ReservaHabitaciones y capturar sus IDs
    DECLARE @RH_R2 INT, @RH_R3_OLD INT, @RH_R3_NEW INT, @RH_R4 INT, @RH_R5_A INT, @RH_R5_B INT;
    DECLARE @RH_R6 INT, @RH_R7 INT, @RH_R8 INT, @RH_R9 INT, @RH_R10 INT;
    DECLARE @RH_R13 INT, @RH_R14 INT, @RH_R15_OLD INT, @RH_R15_NEW INT, @RH_R16_A INT, @RH_R16_B INT, @RH_R17 INT;

    INSERT INTO dbo.ReservaHabitaciones (ReservaId, HabitacionId, TarifaId, FechaInicio, FechaFin, PrecioPactado, CantidadLlavesEntregadas, PlacaVehiculo, VehiculoDetalle, EspacioCochera, Estado, MotivoCambio)
    VALUES (@R2, @H201, @TarMatNoc, DATEADD(HOUR,14,CAST(DATEADD(DAY,-12,@Hoy) AS DATETIME2)), DATEADD(HOUR,12,CAST(DATEADD(DAY,-10,@Hoy) AS DATETIME2)), 150.00, 2, N'B4K-812', N'Toyota Corolla Gris', N'C-02', N'FINALIZADA', NULL);
    SET @RH_R2 = SCOPE_IDENTITY();

    -- Room move histórico R3: 102 -> 301
    INSERT INTO dbo.ReservaHabitaciones (ReservaId, HabitacionId, TarifaId, FechaInicio, FechaFin, PrecioPactado, CantidadLlavesEntregadas, PlacaVehiculo, VehiculoDetalle, EspacioCochera, Estado, MotivoCambio)
    VALUES (@R3, @H102, @TarSimNoc, DATEADD(HOUR,15,CAST(DATEADD(DAY,-10,@Hoy) AS DATETIME2)), DATEADD(HOUR,17,CAST(DATEADD(DAY,-10,@Hoy) AS DATETIME2)), 80.00, 1, NULL, NULL, NULL, N'CAMBIADA', N'Cliente solicitó upgrade a Suite con tina');
    SET @RH_R3_OLD = SCOPE_IDENTITY();

    INSERT INTO dbo.ReservaHabitaciones (ReservaId, HabitacionId, TarifaId, FechaInicio, FechaFin, PrecioPactado, CantidadLlavesEntregadas, PlacaVehiculo, VehiculoDetalle, EspacioCochera, Estado, MotivoCambio)
    VALUES (@R3, @H301, @TarSuiNoc, DATEADD(HOUR,17,CAST(DATEADD(DAY,-10,@Hoy) AS DATETIME2)), DATEADD(HOUR,12,CAST(DATEADD(DAY,-8,@Hoy) AS DATETIME2)), 300.00, 2, N'F9X-330', N'Mazda CX-5 Negra', N'C-01', N'FINALIZADA', NULL);
    SET @RH_R3_NEW = SCOPE_IDENTITY();

    INSERT INTO dbo.ReservaHabitaciones (ReservaId, HabitacionId, TarifaId, FechaInicio, FechaFin, PrecioPactado, CantidadLlavesEntregadas, PlacaVehiculo, VehiculoDetalle, EspacioCochera, Estado, MotivoCambio)
    VALUES (@R4, @H302, @TarVal4h, DATEADD(HOUR,16,CAST(DATEADD(DAY,-9,@Hoy) AS DATETIME2)), DATEADD(HOUR,20,CAST(DATEADD(DAY,-9,@Hoy) AS DATETIME2)), 180.00, 1, N'A1Z-504', N'Kia Sportage Blanca', N'C-04', N'FINALIZADA', NULL);
    SET @RH_R4 = SCOPE_IDENTITY();

    -- Grupal R5: 104 + 205
    INSERT INTO dbo.ReservaHabitaciones (ReservaId, HabitacionId, TarifaId, FechaInicio, FechaFin, PrecioPactado, CantidadLlavesEntregadas, PlacaVehiculo, VehiculoDetalle, EspacioCochera, Estado, MotivoCambio)
    VALUES (@R5, @H104, @TarDobNoc, DATEADD(HOUR,13,CAST(DATEADD(DAY,-7,@Hoy) AS DATETIME2)), DATEADD(HOUR,12,CAST(DATEADD(DAY,-5,@Hoy) AS DATETIME2)), 130.00, 2, N'C2M-901', N'Hyundai Tucson Azul', N'C-03', N'FINALIZADA', NULL);
    SET @RH_R5_A = SCOPE_IDENTITY();

    INSERT INTO dbo.ReservaHabitaciones (ReservaId, HabitacionId, TarifaId, FechaInicio, FechaFin, PrecioPactado, CantidadLlavesEntregadas, PlacaVehiculo, VehiculoDetalle, EspacioCochera, Estado, MotivoCambio)
    VALUES (@R5, @H205, @TarJSuNoc, DATEADD(HOUR,13,CAST(DATEADD(DAY,-7,@Hoy) AS DATETIME2)), DATEADD(HOUR,12,CAST(DATEADD(DAY,-5,@Hoy) AS DATETIME2)), 220.00, 2, NULL, NULL, NULL, N'FINALIZADA', NULL);
    SET @RH_R5_B = SCOPE_IDENTITY();

    INSERT INTO dbo.ReservaHabitaciones (ReservaId, HabitacionId, TarifaId, FechaInicio, FechaFin, PrecioPactado, CantidadLlavesEntregadas, PlacaVehiculo, VehiculoDetalle, EspacioCochera, Estado, MotivoCambio)
    VALUES (@R6, @H205, @TarJSuNoc, DATEADD(HOUR,14,CAST(DATEADD(DAY,-6,@Hoy) AS DATETIME2)), DATEADD(HOUR,12,CAST(DATEADD(DAY,-3,@Hoy) AS DATETIME2)), 220.00, 1, NULL, NULL, NULL, N'FINALIZADA', NULL);
    SET @RH_R6 = SCOPE_IDENTITY();

    INSERT INTO dbo.ReservaHabitaciones (ReservaId, HabitacionId, TarifaId, FechaInicio, FechaFin, PrecioPactado, CantidadLlavesEntregadas, PlacaVehiculo, VehiculoDetalle, EspacioCochera, Estado, MotivoCambio)
    VALUES (@R7, @H202, @TarDobNoc, DATEADD(HOUR,15,CAST(DATEADD(DAY,-5,@Hoy) AS DATETIME2)), DATEADD(HOUR,12,CAST(DATEADD(DAY,-3,@Hoy) AS DATETIME2)), 130.00, 2, NULL, NULL, NULL, N'FINALIZADA', NULL);
    SET @RH_R7 = SCOPE_IDENTITY();

    INSERT INTO dbo.ReservaHabitaciones (ReservaId, HabitacionId, TarifaId, FechaInicio, FechaFin, PrecioPactado, CantidadLlavesEntregadas, PlacaVehiculo, VehiculoDetalle, EspacioCochera, Estado, MotivoCambio)
    VALUES (@R8, @H105, @TarSim12h, DATEADD(HOUR,9,CAST(DATEADD(DAY,-4,@Hoy) AS DATETIME2)), DATEADD(HOUR,21,CAST(DATEADD(DAY,-4,@Hoy) AS DATETIME2)), 100.00, 1, NULL, NULL, NULL, N'FINALIZADA', NULL);
    SET @RH_R8 = SCOPE_IDENTITY();

    INSERT INTO dbo.ReservaHabitaciones (ReservaId, HabitacionId, TarifaId, FechaInicio, FechaFin, PrecioPactado, CantidadLlavesEntregadas, PlacaVehiculo, VehiculoDetalle, EspacioCochera, Estado, MotivoCambio)
    VALUES (@R9, @H303, @TarJSuNoc, DATEADD(HOUR,14,CAST(DATEADD(DAY,-3,@Hoy) AS DATETIME2)), DATEADD(HOUR,12,CAST(DATEADD(DAY,-1,@Hoy) AS DATETIME2)), 220.00, 1, N'D8W-114', N'Audi A3 Plata', N'C-05', N'FINALIZADA', NULL);
    SET @RH_R9 = SCOPE_IDENTITY();

    INSERT INTO dbo.ReservaHabitaciones (ReservaId, HabitacionId, TarifaId, FechaInicio, FechaFin, PrecioPactado, CantidadLlavesEntregadas, PlacaVehiculo, VehiculoDetalle, EspacioCochera, Estado, MotivoCambio)
    VALUES (@R10, @H304, @TarDobNoc, DATEADD(HOUR,14,CAST(DATEADD(DAY,-1,@Hoy) AS DATETIME2)), DATEADD(HOUR,10,CAST(@Hoy AS DATETIME2)), 130.00, 2, NULL, NULL, NULL, N'FINALIZADA', NULL);
    SET @RH_R10 = SCOPE_IDENTITY();

    INSERT INTO dbo.ReservaHabitaciones (ReservaId, HabitacionId, TarifaId, FechaInicio, FechaFin, PrecioPactado, CantidadLlavesEntregadas, Estado)
    VALUES
        (@R11, @H204, @TarMatNoc, DATEADD(HOUR,14,CAST(DATEADD(DAY,-2,@Hoy) AS DATETIME2)), DATEADD(HOUR,12,CAST(@Hoy AS DATETIME2)), 150.00, 0, N'CANCELADA'),
        (@R12, @H105, @TarSimNoc, DATEADD(HOUR,15,CAST(DATEADD(DAY,-1,@Hoy) AS DATETIME2)), DATEADD(HOUR,12,CAST(@Hoy AS DATETIME2)), 80.00, 0, N'CANCELADA');

    -- Habitaciones EN_CASA actuales
    INSERT INTO dbo.ReservaHabitaciones (ReservaId, HabitacionId, TarifaId, FechaInicio, FechaFin, PrecioPactado, CantidadLlavesEntregadas, PlacaVehiculo, VehiculoDetalle, EspacioCochera, Estado)
    VALUES (@R13, @H101, @TarMatNoc, DATEADD(HOUR,14,CAST(DATEADD(DAY,-1,@Hoy) AS DATETIME2)), DATEADD(HOUR,18,CAST(@Hoy AS DATETIME2)), 150.00, 2, N'E3T-449', N'Honda Civic Rojo', N'C-01', N'ACTIVA');
    SET @RH_R13 = SCOPE_IDENTITY();

    INSERT INTO dbo.ReservaHabitaciones (ReservaId, HabitacionId, TarifaId, FechaInicio, FechaFin, PrecioPactado, CantidadLlavesEntregadas, PlacaVehiculo, VehiculoDetalle, EspacioCochera, Estado)
    VALUES (@R14, @H104, @TarDobNoc, DATEADD(HOUR,13,CAST(DATEADD(DAY,-2,@Hoy) AS DATETIME2)), DATEADD(HOUR,20,CAST(@Hoy AS DATETIME2)), 130.00, 2, N'P7L-220', N'Subaru Forester Gris', N'C-02', N'ACTIVA');
    SET @RH_R14 = SCOPE_IDENTITY();

    -- Room move activo R15: 103 -> 201
    INSERT INTO dbo.ReservaHabitaciones (ReservaId, HabitacionId, TarifaId, FechaInicio, FechaFin, PrecioPactado, CantidadLlavesEntregadas, Estado, MotivoCambio)
    VALUES (@R15, @H103, @TarSuiNoc, DATEADD(HOUR,14,CAST(DATEADD(DAY,-1,@Hoy) AS DATETIME2)), DATEADD(HOUR,16,CAST(DATEADD(DAY,-1,@Hoy) AS DATETIME2)), 300.00, 1, N'CAMBIADA', N'Prefirió piso 2 más cerca al ascensor');
    SET @RH_R15_OLD = SCOPE_IDENTITY();

    INSERT INTO dbo.ReservaHabitaciones (ReservaId, HabitacionId, TarifaId, FechaInicio, FechaFin, PrecioPactado, CantidadLlavesEntregadas, Estado)
    VALUES (@R15, @H201, @TarMatNoc, DATEADD(HOUR,16,CAST(DATEADD(DAY,-1,@Hoy) AS DATETIME2)), DATEADD(HOUR,12,CAST(DATEADD(DAY,2,@Hoy) AS DATETIME2)), 150.00, 2, N'ACTIVA');
    SET @RH_R15_NEW = SCOPE_IDENTITY();

    -- Grupal activa R16: 205 + 301
    INSERT INTO dbo.ReservaHabitaciones (ReservaId, HabitacionId, TarifaId, FechaInicio, FechaFin, PrecioPactado, CantidadLlavesEntregadas, PlacaVehiculo, VehiculoDetalle, EspacioCochera, Estado)
    VALUES (@R16, @H205, @TarJSuNoc, DATEADD(HOUR,15,CAST(DATEADD(DAY,-1,@Hoy) AS DATETIME2)), DATEADD(HOUR,12,CAST(DATEADD(DAY,2,@Hoy) AS DATETIME2)), 220.00, 2, N'V6R-778', N'Toyota Hilux Blanca', N'C-03', N'ACTIVA');
    SET @RH_R16_A = SCOPE_IDENTITY();

    INSERT INTO dbo.ReservaHabitaciones (ReservaId, HabitacionId, TarifaId, FechaInicio, FechaFin, PrecioPactado, CantidadLlavesEntregadas, Estado)
    VALUES (@R16, @H301, @TarSuiNoc, DATEADD(HOUR,15,CAST(DATEADD(DAY,-1,@Hoy) AS DATETIME2)), DATEADD(HOUR,12,CAST(DATEADD(DAY,2,@Hoy) AS DATETIME2)), 300.00, 2, N'ACTIVA');
    SET @RH_R16_B = SCOPE_IDENTITY();

    INSERT INTO dbo.ReservaHabitaciones (ReservaId, HabitacionId, TarifaId, FechaInicio, FechaFin, PrecioPactado, CantidadLlavesEntregadas, PlacaVehiculo, VehiculoDetalle, EspacioCochera, Estado)
    VALUES (@R17, @H302, @TarVal4h, DATEADD(HOUR,11,CAST(@Hoy AS DATETIME2)), DATEADD(HOUR,15,CAST(@Hoy AS DATETIME2)), 180.00, 1, N'K5Q-612', N'Nissan Qashqai Negra', N'C-04', N'ACTIVA');
    SET @RH_R17 = SCOPE_IDENTITY();

    -- Confirmadas y futuras
    INSERT INTO dbo.ReservaHabitaciones (ReservaId, HabitacionId, TarifaId, FechaInicio, FechaFin, PrecioPactado, CantidadLlavesEntregadas, Estado)
    VALUES
        (@R18, @H202, @TarDobNoc, DATEADD(HOUR,16,CAST(@Hoy AS DATETIME2)),                    DATEADD(HOUR,12,CAST(DATEADD(DAY,3,@Hoy) AS DATETIME2)), 130.00, 0, N'ACTIVA'),
        (@R19, @H303, @TarJSuNoc, DATEADD(HOUR,18,CAST(@Hoy AS DATETIME2)),                    DATEADD(HOUR,12,CAST(DATEADD(DAY,2,@Hoy) AS DATETIME2)), 220.00, 0, N'ACTIVA'),
        (@R20, @H103, @TarSuiNoc, DATEADD(HOUR,14,CAST(DATEADD(DAY,1,@Hoy) AS DATETIME2)),     DATEADD(HOUR,12,CAST(DATEADD(DAY,4,@Hoy) AS DATETIME2)), 300.00, 0, N'ACTIVA'),
        (@R21, @H204, @TarMatNoc, DATEADD(HOUR,14,CAST(DATEADD(DAY,2,@Hoy) AS DATETIME2)),     DATEADD(HOUR,12,CAST(DATEADD(DAY,5,@Hoy) AS DATETIME2)), 150.00, 0, N'ACTIVA'),
        (@R22, @H305, @TarMatNoc, DATEADD(HOUR,15,CAST(DATEADD(DAY,3,@Hoy) AS DATETIME2)),     DATEADD(HOUR,12,CAST(DATEADD(DAY,7,@Hoy) AS DATETIME2)), 150.00, 0, N'ACTIVA'),
        (@R23, @H102, @TarSimNoc, DATEADD(HOUR,14,CAST(DATEADD(DAY,5,@Hoy) AS DATETIME2)),     DATEADD(HOUR,12,CAST(DATEADD(DAY,8,@Hoy) AS DATETIME2)),  80.00, 0, N'ACTIVA');

    -- Acompañantes en estadías
    INSERT INTO dbo.EstadiaAcompanantes (ReservaHabitacionId, HuespedId, FechaIngreso, FechaSalida)
    VALUES
        (@RH_R2,    @HuespValeria, DATEADD(HOUR,14,CAST(DATEADD(DAY,-12,@Hoy) AS DATETIME2)), DATEADD(HOUR,11,CAST(DATEADD(DAY,-10,@Hoy) AS DATETIME2))),
        (@RH_R5_A,  @HuespRenato,  DATEADD(HOUR,13,CAST(DATEADD(DAY, -7,@Hoy) AS DATETIME2)), DATEADD(HOUR,12,CAST(DATEADD(DAY, -5,@Hoy) AS DATETIME2))),
        (@RH_R7,    @HuespAndrea,  DATEADD(HOUR,15,CAST(DATEADD(DAY, -5,@Hoy) AS DATETIME2)), DATEADD(HOUR,11,CAST(DATEADD(DAY, -3,@Hoy) AS DATETIME2))),
        (@RH_R13,   @HuespClaudio, DATEADD(HOUR,14,CAST(DATEADD(DAY, -1,@Hoy) AS DATETIME2)), NULL),
        (@RH_R14,   @HuespBruno,   DATEADD(HOUR,13,CAST(DATEADD(DAY, -2,@Hoy) AS DATETIME2)), NULL),
        (@RH_R16_B, @HuespGonzalo, DATEADD(HOUR,15,CAST(DATEADD(DAY, -1,@Hoy) AS DATETIME2)), NULL);

    -- ========================================================================
    -- 8. FOLIOS, CARGOS, PAGOS Y COMPROBANTES
    -- ========================================================================
    DECLARE @F_R2 INT, @F_R3 INT, @F_R4 INT, @F_R5 INT, @F_R6 INT, @F_R7 INT, @F_R8 INT, @F_R9 INT, @F_R10 INT;
    DECLARE @F_R13 INT, @F_R14 INT, @F_R15 INT, @F_R16 INT, @F_R17 INT;
    DECLARE @F_POS1 INT, @F_POS2 INT, @F_POS3 INT;

    -- Folios CERRADOS (históricos)
    INSERT INTO dbo.Folios (ReservaId, ReservaHabitacionId, HuespedId, TipoFolio, Estado, TotalCargos, TotalPagos, FechaApertura, FechaCierre)
    VALUES (@R2, @RH_R2, @HuespMateo, N'INDIVIDUAL', N'CERRADO', 0, 0, DATEADD(HOUR,14,CAST(DATEADD(DAY,-12,@Hoy) AS DATETIME2)), DATEADD(HOUR,11,CAST(DATEADD(DAY,-10,@Hoy) AS DATETIME2)));
    SET @F_R2 = SCOPE_IDENTITY();

    INSERT INTO dbo.Folios (ReservaId, ReservaHabitacionId, HuespedId, TipoFolio, Estado, TotalCargos, TotalPagos, FechaApertura, FechaCierre)
    VALUES (@R3, @RH_R3_NEW, @HuespSebast, N'INDIVIDUAL', N'CERRADO', 0, 0, DATEADD(HOUR,15,CAST(DATEADD(DAY,-10,@Hoy) AS DATETIME2)), DATEADD(HOUR,12,CAST(DATEADD(DAY,-8,@Hoy) AS DATETIME2)));
    SET @F_R3 = SCOPE_IDENTITY();

    INSERT INTO dbo.Folios (ReservaId, ReservaHabitacionId, HuespedId, TipoFolio, Estado, TotalCargos, TotalPagos, FechaApertura, FechaCierre)
    VALUES (@R4, @RH_R4, @HuespFiore, N'INDIVIDUAL', N'CERRADO', 0, 0, DATEADD(HOUR,16,CAST(DATEADD(DAY,-9,@Hoy) AS DATETIME2)), DATEADD(HOUR,20,CAST(DATEADD(DAY,-9,@Hoy) AS DATETIME2)));
    SET @F_R4 = SCOPE_IDENTITY();

    INSERT INTO dbo.Folios (ReservaId, ReservaHabitacionId, HuespedId, TipoFolio, Estado, TotalCargos, TotalPagos, FechaApertura, FechaCierre)
    VALUES (@R5, NULL, @HuespDiego, N'MAESTRO', N'CERRADO', 0, 0, DATEADD(HOUR,13,CAST(DATEADD(DAY,-7,@Hoy) AS DATETIME2)), DATEADD(HOUR,12,CAST(DATEADD(DAY,-5,@Hoy) AS DATETIME2)));
    SET @F_R5 = SCOPE_IDENTITY();

    INSERT INTO dbo.Folios (ReservaId, ReservaHabitacionId, HuespedId, TipoFolio, Estado, TotalCargos, TotalPagos, FechaApertura, FechaCierre)
    VALUES (@R6, @RH_R6, @HuespDaniel, N'INDIVIDUAL', N'CERRADO', 0, 0, DATEADD(HOUR,14,CAST(DATEADD(DAY,-6,@Hoy) AS DATETIME2)), DATEADD(HOUR,13,CAST(DATEADD(DAY,-3,@Hoy) AS DATETIME2)));
    SET @F_R6 = SCOPE_IDENTITY();

    INSERT INTO dbo.Folios (ReservaId, ReservaHabitacionId, HuespedId, TipoFolio, Estado, TotalCargos, TotalPagos, FechaApertura, FechaCierre)
    VALUES (@R7, @RH_R7, @HuespCamila, N'INDIVIDUAL', N'CERRADO', 0, 0, DATEADD(HOUR,15,CAST(DATEADD(DAY,-5,@Hoy) AS DATETIME2)), DATEADD(HOUR,11,CAST(DATEADD(DAY,-3,@Hoy) AS DATETIME2)));
    SET @F_R7 = SCOPE_IDENTITY();

    INSERT INTO dbo.Folios (ReservaId, ReservaHabitacionId, HuespedId, TipoFolio, Estado, TotalCargos, TotalPagos, FechaApertura, FechaCierre)
    VALUES (@R8, @RH_R8, @HuespRenato, N'INDIVIDUAL', N'CERRADO', 0, 0, DATEADD(HOUR,9,CAST(DATEADD(DAY,-4,@Hoy) AS DATETIME2)), DATEADD(HOUR,21,CAST(DATEADD(DAY,-4,@Hoy) AS DATETIME2)));
    SET @F_R8 = SCOPE_IDENTITY();

    INSERT INTO dbo.Folios (ReservaId, ReservaHabitacionId, HuespedId, TipoFolio, Estado, TotalCargos, TotalPagos, FechaApertura, FechaCierre)
    VALUES (@R9, @RH_R9, @HuespJavier, N'INDIVIDUAL', N'CERRADO', 0, 0, DATEADD(HOUR,14,CAST(DATEADD(DAY,-3,@Hoy) AS DATETIME2)), DATEADD(HOUR,11,CAST(DATEADD(DAY,-1,@Hoy) AS DATETIME2)));
    SET @F_R9 = SCOPE_IDENTITY();

    INSERT INTO dbo.Folios (ReservaId, ReservaHabitacionId, HuespedId, TipoFolio, Estado, TotalCargos, TotalPagos, FechaApertura, FechaCierre)
    VALUES (@R10, @RH_R10, @HuespKarina, N'INDIVIDUAL', N'CERRADO', 0, 0, DATEADD(HOUR,14,CAST(DATEADD(DAY,-1,@Hoy) AS DATETIME2)), DATEADD(HOUR,10,CAST(@Hoy AS DATETIME2)));
    SET @F_R10 = SCOPE_IDENTITY();

    -- Folios ABIERTOS (huéspedes EN_CASA)
    INSERT INTO dbo.Folios (ReservaId, ReservaHabitacionId, HuespedId, TipoFolio, Estado, TotalCargos, TotalPagos, FechaApertura)
    VALUES (@R13, @RH_R13, @HuespValeria, N'INDIVIDUAL', N'ABIERTO', 0, 0, DATEADD(HOUR,14,CAST(DATEADD(DAY,-1,@Hoy) AS DATETIME2)));
    SET @F_R13 = SCOPE_IDENTITY();

    INSERT INTO dbo.Folios (ReservaId, ReservaHabitacionId, HuespedId, TipoFolio, Estado, TotalCargos, TotalPagos, FechaApertura)
    VALUES (@R14, @RH_R14, @HuespThiago, N'INDIVIDUAL', N'ABIERTO', 0, 0, DATEADD(HOUR,13,CAST(DATEADD(DAY,-2,@Hoy) AS DATETIME2)));
    SET @F_R14 = SCOPE_IDENTITY();

    INSERT INTO dbo.Folios (ReservaId, ReservaHabitacionId, HuespedId, TipoFolio, Estado, TotalCargos, TotalPagos, FechaApertura)
    VALUES (@R15, @RH_R15_NEW, @HuespPaola, N'INDIVIDUAL', N'ABIERTO', 0, 0, DATEADD(HOUR,14,CAST(DATEADD(DAY,-1,@Hoy) AS DATETIME2)));
    SET @F_R15 = SCOPE_IDENTITY();

    INSERT INTO dbo.Folios (ReservaId, ReservaHabitacionId, HuespedId, TipoFolio, Estado, TotalCargos, TotalPagos, FechaApertura)
    VALUES (@R16, NULL, @HuespPaty, N'MAESTRO', N'ABIERTO', 0, 0, DATEADD(HOUR,15,CAST(DATEADD(DAY,-1,@Hoy) AS DATETIME2)));
    SET @F_R16 = SCOPE_IDENTITY();

    INSERT INTO dbo.Folios (ReservaId, ReservaHabitacionId, HuespedId, TipoFolio, Estado, TotalCargos, TotalPagos, FechaApertura)
    VALUES (@R17, @RH_R17, @HuespGonzalo, N'INDIVIDUAL', N'ABIERTO', 0, 0, DATEADD(HOUR,11,CAST(@Hoy AS DATETIME2)));
    SET @F_R17 = SCOPE_IDENTITY();

    -- Folios VENTA_DIRECTA POS
    INSERT INTO dbo.Folios (ReservaId, ReservaHabitacionId, HuespedId, TipoFolio, Estado, TotalCargos, TotalPagos, FechaApertura, FechaCierre)
    VALUES (NULL, NULL, NULL, N'VENTA_DIRECTA', N'CERRADO', 0, 0, DATEADD(HOUR,17,CAST(DATEADD(DAY,-6,@Hoy) AS DATETIME2)), DATEADD(HOUR,17,CAST(DATEADD(DAY,-6,@Hoy) AS DATETIME2)));
    SET @F_POS1 = SCOPE_IDENTITY();

    INSERT INTO dbo.Folios (ReservaId, ReservaHabitacionId, HuespedId, TipoFolio, Estado, TotalCargos, TotalPagos, FechaApertura, FechaCierre)
    VALUES (NULL, NULL, @HuespBruno, N'VENTA_DIRECTA', N'CERRADO', 0, 0, DATEADD(HOUR,19,CAST(DATEADD(DAY,-3,@Hoy) AS DATETIME2)), DATEADD(HOUR,19,CAST(DATEADD(DAY,-3,@Hoy) AS DATETIME2)));
    SET @F_POS2 = SCOPE_IDENTITY();

    INSERT INTO dbo.Folios (ReservaId, ReservaHabitacionId, HuespedId, TipoFolio, Estado, TotalCargos, TotalPagos, FechaApertura, FechaCierre)
    VALUES (NULL, NULL, NULL, N'VENTA_DIRECTA', N'CERRADO', 0, 0, DATEADD(HOUR,11,CAST(@Hoy AS DATETIME2)), DATEADD(HOUR,11,CAST(@Hoy AS DATETIME2)));
    SET @F_POS3 = SCOPE_IDENTITY();

    -- Cargos de cada Folio
    INSERT INTO dbo.FolioCargos (FolioId, ProductoId, UsuarioId, TipoCargo, Descripcion, Cantidad, PrecioUnitario, Descuento, FechaCargo, Anulado)
    VALUES
        -- R2 (300 hospedaje + 26 minibar = 326)
        (@F_R2, NULL,       @URecep1, N'HOSPEDAJE',    N'Hospedaje Hab. 201 Matrimonial (2 noches)', 2, 150.00, 0.00, DATEADD(HOUR,14,CAST(DATEADD(DAY,-12,@Hoy) AS DATETIME2)), 0),
        (@F_R2, @ProdPilsen,@URecep1, N'MINIBAR',      N'Cerveza Pilsen Callao 355ml',               2,   8.00, 0.00, DATEADD(HOUR,21,CAST(DATEADD(DAY,-11,@Hoy) AS DATETIME2)), 0),
        (@F_R2, @ProdPring, @URecep1, N'MINIBAR',      N'Pringles Original 124g',                    1,  14.00, 4.00, DATEADD(HOUR,21,CAST(DATEADD(DAY,-11,@Hoy) AS DATETIME2)), 0), -- con S/4 dscto

        -- R3 (600 hospedaje Suite + 48 vino = 648)
        (@F_R3, NULL,       @URecep2, N'HOSPEDAJE',    N'Hospedaje Hab. 301 Suite (2 noches)',       2, 300.00, 0.00, DATEADD(HOUR,17,CAST(DATEADD(DAY,-10,@Hoy) AS DATETIME2)), 0),
        (@F_R3, @ProdVino,  @URecep2, N'PRODUCTO_POS', N'Vino Tabernero Rosé 750ml',                 1,  48.00, 0.00, DATEADD(HOUR,20,CAST(DATEADD(DAY, -9,@Hoy) AS DATETIME2)), 0),

        -- R4 (180 bloque 4h + 15 durex = 195)
        (@F_R4, NULL,       @URecep2, N'HOSPEDAJE',    N'Hospedaje Hab. 302 San Valentin (4 horas)', 1, 180.00, 0.00, DATEADD(HOUR,16,CAST(DATEADD(DAY, -9,@Hoy) AS DATETIME2)), 0),
        (@F_R4, @ProdDurex, @URecep2, N'PRODUCTO_POS', N'Preservativos Durex x3',                    1,  15.00, 0.00, DATEADD(HOUR,16,CAST(DATEADD(DAY, -9,@Hoy) AS DATETIME2)), 0),

        -- R5 Grupal (260 + 440 + 36 POS = 736)
        (@F_R5, NULL,       @UAdmin,  N'HOSPEDAJE',    N'Hospedaje Hab. 104 Doble (2 noches)',       2, 130.00, 0.00, DATEADD(HOUR,13,CAST(DATEADD(DAY, -7,@Hoy) AS DATETIME2)), 0),
        (@F_R5, NULL,       @UAdmin,  N'HOSPEDAJE',    N'Hospedaje Hab. 205 Junior Suite (2 noches)',2, 220.00, 0.00, DATEADD(HOUR,13,CAST(DATEADD(DAY, -7,@Hoy) AS DATETIME2)), 0),
        (@F_R5, @ProdRedB,  @URecep1, N'PRODUCTO_POS', N'Energizante Red Bull 250ml',                3,  12.00, 0.00, DATEADD(HOUR, 9,CAST(DATEADD(DAY, -6,@Hoy) AS DATETIME2)), 0),

        -- R6 (660 hospedaje + 50 late checkout + 20 cusqueña = 730)
        (@F_R6, NULL,       @URecep1, N'HOSPEDAJE',    N'Hospedaje Hab. 205 Junior Suite (3 noches)',3, 220.00, 0.00, DATEADD(HOUR,14,CAST(DATEADD(DAY, -6,@Hoy) AS DATETIME2)), 0),
        (@F_R6, NULL,       @URecep1, N'EARLY_LATE',   N'Late Check-out hasta las 15:00',            1,  50.00, 0.00, DATEADD(HOUR,12,CAST(DATEADD(DAY, -3,@Hoy) AS DATETIME2)), 0),
        (@F_R6, @ProdCusq,  @URecep1, N'MINIBAR',      N'Cerveza Cusqueña Trigo 330ml',              2,  10.00, 0.00, DATEADD(HOUR,22,CAST(DATEADD(DAY, -5,@Hoy) AS DATETIME2)), 0),

        -- R7 (260 hospedaje + 35 lavandería = 295)
        (@F_R7, NULL,       @URecep2, N'HOSPEDAJE',    N'Hospedaje Hab. 202 Doble (2 noches)',       2, 130.00, 0.00, DATEADD(HOUR,15,CAST(DATEADD(DAY, -5,@Hoy) AS DATETIME2)), 0),
        (@F_R7, NULL,       @URecep2, N'LAVANDERIA',   N'Servicio de lavandería y planchado',        1,  35.00, 0.00, DATEADD(HOUR,11,CAST(DATEADD(DAY, -4,@Hoy) AS DATETIME2)), 0),

        -- R8 (100 12h + 8 agua/lays = 108)
        (@F_R8, NULL,       @URecep1, N'HOSPEDAJE',    N'Hospedaje Hab. 105 Simple (12 horas)',      1, 100.00, 0.00, DATEADD(HOUR, 9,CAST(DATEADD(DAY, -4,@Hoy) AS DATETIME2)), 0),
        (@F_R8, @ProdAgua,  @URecep1, N'PRODUCTO_POS', N'Agua Mineral San Mateo 600ml',              1,   3.50, 0.00, DATEADD(HOUR,12,CAST(DATEADD(DAY, -4,@Hoy) AS DATETIME2)), 0),
        (@F_R8, @ProdLays,  @URecep1, N'PRODUCTO_POS', N'Papas Lay''s Clásicas 45g',                 1,   4.50, 0.00, DATEADD(HOUR,12,CAST(DATEADD(DAY, -4,@Hoy) AS DATETIME2)), 0),

        -- R9 (440 hospedaje - 20 dscto + 14 kit dental = 434)
        (@F_R9, NULL,       @URecep2, N'HOSPEDAJE',    N'Hospedaje Hab. 303 Junior Suite (2 noches)',2, 220.00,20.00, DATEADD(HOUR,14,CAST(DATEADD(DAY, -3,@Hoy) AS DATETIME2)), 0),
        (@F_R9, @ProdKit,   @URecep2, N'PRODUCTO_POS', N'Kit Dental Viajero',                        2,   7.00, 0.00, DATEADD(HOUR,18,CAST(DATEADD(DAY, -2,@Hoy) AS DATETIME2)), 0),

        -- R10 (130 hospedaje + 9 inca kola = 139)
        (@F_R10, NULL,      @URecep1, N'HOSPEDAJE',    N'Hospedaje Hab. 304 Doble (1 noche)',        1, 130.00, 0.00, DATEADD(HOUR,14,CAST(DATEADD(DAY, -1,@Hoy) AS DATETIME2)), 0),
        (@F_R10, @ProdInca, @URecep1, N'MINIBAR',      N'Inca Kola 500ml',                           2,   4.50, 0.00, DATEADD(HOUR,20,CAST(DATEADD(DAY, -1,@Hoy) AS DATETIME2)), 0),

        -- EN CASA (ABIERTOS)
        -- R13: 150 + 40 late checkout + 16 cerveza = 206 (adelanto pagado 100 -> saldo 106)
        (@F_R13, NULL,      @URecep1, N'HOSPEDAJE',    N'Hospedaje Hab. 101 Matrimonial (1 noche)',  1, 150.00, 0.00, DATEADD(HOUR,14,CAST(DATEADD(DAY, -1,@Hoy) AS DATETIME2)), 0),
        (@F_R13, NULL,      @URecep1, N'EARLY_LATE',   N'Extensión Late Check-out hasta 18:00',      1,  40.00, 0.00, DATEADD(HOUR,10,CAST(@Hoy AS DATETIME2)), 0),
        (@F_R13, @ProdPilsen,@URecep1,N'MINIBAR',      N'Cerveza Pilsen Callao 355ml',               2,   8.00, 0.00, DATEADD(HOUR,11,CAST(@Hoy AS DATETIME2)), 0),

        -- R14: 260 hospedaje + 24 red bull = 284 (adelanto 150 -> saldo 134)
        (@F_R14, NULL,      @URecep1, N'HOSPEDAJE',    N'Hospedaje Hab. 104 Doble (2 noches)',       2, 130.00, 0.00, DATEADD(HOUR,13,CAST(DATEADD(DAY, -2,@Hoy) AS DATETIME2)), 0),
        (@F_R14, @ProdRedB, @URecep1, N'PRODUCTO_POS', N'Energizante Red Bull 250ml',                2,  12.00, 0.00, DATEADD(HOUR,19,CAST(DATEADD(DAY, -1,@Hoy) AS DATETIME2)), 0),

        -- R15: 450 hospedaje (3 noches) + 7 sublime = 457 (adelanto 200 -> saldo 257)
        (@F_R15, NULL,      @URecep2, N'HOSPEDAJE',    N'Hospedaje Hab. 201 Matrimonial (3 noches)', 3, 150.00, 0.00, DATEADD(HOUR,16,CAST(DATEADD(DAY, -1,@Hoy) AS DATETIME2)), 0),
        (@F_R15, @ProdSubl, @URecep2, N'MINIBAR',      N'Chocolate Sublime Clásico',                 2,   3.50, 0.00, DATEADD(HOUR,21,CAST(DATEADD(DAY, -1,@Hoy) AS DATETIME2)), 0),

        -- R16 Grupal: 660 + 900 + 25 lavandería = 1585 (adelanto 700 -> saldo 885)
        (@F_R16, NULL,      @UAdmin,  N'HOSPEDAJE',    N'Hospedaje Hab. 205 Junior Suite (3 noches)',3, 220.00, 0.00, DATEADD(HOUR,15,CAST(DATEADD(DAY, -1,@Hoy) AS DATETIME2)), 0),
        (@F_R16, NULL,      @UAdmin,  N'HOSPEDAJE',    N'Hospedaje Hab. 301 Suite (3 noches)',       3, 300.00, 0.00, DATEADD(HOUR,15,CAST(DATEADD(DAY, -1,@Hoy) AS DATETIME2)), 0),
        (@F_R16, NULL,      @URecep1, N'LAVANDERIA',   N'Lavado de ternos ejecutivos',               1,  25.00, 0.00, DATEADD(HOUR, 9,CAST(@Hoy AS DATETIME2)), 0),

        -- R17: 180 bloque 4h + 15 durex = 195 (pagado completo 195 al ingresar)
        (@F_R17, NULL,      @URecep1, N'HOSPEDAJE',    N'Hospedaje Hab. 302 San Valentin (4 horas)', 1, 180.00, 0.00, DATEADD(HOUR,11,CAST(@Hoy AS DATETIME2)), 0),
        (@F_R17, @ProdDurex,@URecep1, N'PRODUCTO_POS', N'Preservativos Durex x3',                    1,  15.00, 0.00, DATEADD(HOUR,11,CAST(@Hoy AS DATETIME2)), 0),

        -- Ventas Directas POS
        (@F_POS1, @ProdPilsen, @URecep1, N'PRODUCTO_POS', N'Cerveza Pilsen Callao 355ml',            3,   8.00, 0.00, DATEADD(HOUR,17,CAST(DATEADD(DAY,-6,@Hoy) AS DATETIME2)), 0),
        (@F_POS1, @ProdLays,   @URecep1, N'PRODUCTO_POS', N'Papas Lay''s Clásicas 45g',              2,   4.50, 0.00, DATEADD(HOUR,17,CAST(DATEADD(DAY,-6,@Hoy) AS DATETIME2)), 0),
        (@F_POS2, @ProdVino,   @URecep2, N'PRODUCTO_POS', N'Vino Tabernero Rosé 750ml',              1,  48.00, 0.00, DATEADD(HOUR,19,CAST(DATEADD(DAY,-3,@Hoy) AS DATETIME2)), 0),
        (@F_POS2, @ProdOreo,   @URecep2, N'PRODUCTO_POS', N'Galletas Oreo Paquete 4u',               3,   3.00, 0.00, DATEADD(HOUR,19,CAST(DATEADD(DAY,-3,@Hoy) AS DATETIME2)), 0),
        (@F_POS3, @ProdAgua,   @URecep1, N'PRODUCTO_POS', N'Agua Mineral San Mateo 600ml',           2,   3.50, 0.00, DATEADD(HOUR,11,CAST(@Hoy AS DATETIME2)), 0),
        (@F_POS3, @ProdSubl,   @URecep1, N'PRODUCTO_POS', N'Chocolate Sublime Clásico',              2,   3.50, 0.00, DATEADD(HOUR,11,CAST(@Hoy AS DATETIME2)), 0);

    -- Movimientos Kardex de salidas por ventas directas y consumos en habitación
    INSERT INTO dbo.KardexInventario (ProductoId, UsuarioId, FolioCargoId, TipoMovimiento, Cantidad, StockAnterior, StockNuevo, Motivo, FechaMovimiento)
    VALUES
        (@ProdPilsen, @URecep1, NULL, N'CARGO_HABITACION', -4, 46, 42, N'Consumo minibar Hab. 201 y Hab. 101',              DATEADD(HOUR,21,CAST(DATEADD(DAY,-11,@Hoy) AS DATETIME2))),
        (@ProdPilsen, @URecep1, NULL, N'VENTA_DIRECTA',    -6, 42, 36, N'Venta directa POS recepción',                     DATEADD(HOUR,17,CAST(DATEADD(DAY, -6,@Hoy) AS DATETIME2))),
        (@ProdVino,   @URecep2, NULL, N'CARGO_HABITACION', -1, 10,  9, N'Cargo a Hab. 301 Suite',                          DATEADD(HOUR,20,CAST(DATEADD(DAY, -9,@Hoy) AS DATETIME2))),
        (@ProdVino,   @URecep2, NULL, N'VENTA_DIRECTA',    -1,  9,  8, N'Venta directa POS recepción',                     DATEADD(HOUR,19,CAST(DATEADD(DAY, -3,@Hoy) AS DATETIME2))),
        (@ProdRedB,   @URecep1, NULL, N'CARGO_HABITACION', -5, 12,  7, N'Consumo delegación R5 y Hab. 104',                DATEADD(HOUR,19,CAST(DATEADD(DAY, -1,@Hoy) AS DATETIME2))),
        (@ProdRedB,   @URecep1, NULL, N'AJUSTE',           -4,  7,  3, N'Ajuste por inventario físico semanal',            DATEADD(HOUR, 9,CAST(@Hoy AS DATETIME2))),
        (@ProdCusq,   @URecep1, NULL, N'CARGO_HABITACION', -4, 28, 24, N'Consumo minibar Hab. 205',                        DATEADD(HOUR,22,CAST(DATEADD(DAY, -5,@Hoy) AS DATETIME2))),
        (@ProdOreo,   @URecep2, NULL, N'VENTA_DIRECTA',    -8, 12,  4, N'Ventas acumuladas mostrador POS',                 DATEADD(HOUR,19,CAST(DATEADD(DAY, -3,@Hoy) AS DATETIME2))),
        (@ProdAgua,   @URecep1, NULL, N'VENTA_DIRECTA',    -4, 46, 42, N'Ventas directas recepción',                       DATEADD(HOUR,11,CAST(@Hoy AS DATETIME2)));

    -- Comprobantes emitidos (IGV 18% para BOLETA/FACTURA, 0 impuesto para TICKET)
    DECLARE @C_R2 INT, @C_R3 INT, @C_R4 INT, @C_R5 INT, @C_R6 INT, @C_R7 INT, @C_R8 INT, @C_R9 INT, @C_R10 INT, @C_POS1 INT, @C_POS2 INT, @C_POS3 INT;

    INSERT INTO dbo.Comprobantes (FolioId, UsuarioId, TipoComprobante, Serie, Numero, DocumentoCliente, NombreCliente, Subtotal, Impuesto, Total, Estado, FechaEmision)
    VALUES (@F_R2, @URecep1, N'BOLETA', N'B001', 1, N'45812390', N'Mateo Salazar Rojas', ROUND(326.00/1.18,2), 326.00 - ROUND(326.00/1.18,2), 326.00, N'EMITIDO', DATEADD(HOUR,11,CAST(DATEADD(DAY,-10,@Hoy) AS DATETIME2)));
    SET @C_R2 = SCOPE_IDENTITY();

    INSERT INTO dbo.Comprobantes (FolioId, UsuarioId, TipoComprobante, Serie, Numero, DocumentoCliente, NombreCliente, Subtotal, Impuesto, Total, Estado, FechaEmision)
    VALUES (@F_R3, @URecep2, N'BOLETA', N'B001', 2, N'CL9081234', N'Sebastián Fuentes Lagos', ROUND(648.00/1.18,2), 648.00 - ROUND(648.00/1.18,2), 648.00, N'EMITIDO', DATEADD(HOUR,12,CAST(DATEADD(DAY,-8,@Hoy) AS DATETIME2)));
    SET @C_R3 = SCOPE_IDENTITY();

    INSERT INTO dbo.Comprobantes (FolioId, UsuarioId, TipoComprobante, Serie, Numero, DocumentoCliente, NombreCliente, Subtotal, Impuesto, Total, Estado, FechaEmision)
    VALUES (@F_R4, @URecep2, N'TICKET', N'T001', 2, N'73451298', N'Fiorella Mendoza Castro', 195.00, 0.00, 195.00, N'EMITIDO', DATEADD(HOUR,20,CAST(DATEADD(DAY,-9,@Hoy) AS DATETIME2)));
    SET @C_R4 = SCOPE_IDENTITY();

    INSERT INTO dbo.Comprobantes (FolioId, UsuarioId, TipoComprobante, Serie, Numero, DocumentoCliente, NombreCliente, Subtotal, Impuesto, Total, Estado, FechaEmision)
    VALUES (@F_R5, @UAdmin, N'FACTURA', N'F001', 1, N'20548712391', N'CORPORACION ANDINA S.A.C.', ROUND(736.00/1.18,2), 736.00 - ROUND(736.00/1.18,2), 736.00, N'EMITIDO', DATEADD(HOUR,12,CAST(DATEADD(DAY,-5,@Hoy) AS DATETIME2)));
    SET @C_R5 = SCOPE_IDENTITY();

    INSERT INTO dbo.Comprobantes (FolioId, UsuarioId, TipoComprobante, Serie, Numero, DocumentoCliente, NombreCliente, Subtotal, Impuesto, Total, Estado, FechaEmision)
    VALUES (@F_R6, @URecep1, N'BOLETA', N'B001', 3, N'US4419283', N'Daniel Miller Carter', ROUND(730.00/1.18,2), 730.00 - ROUND(730.00/1.18,2), 730.00, N'EMITIDO', DATEADD(HOUR,13,CAST(DATEADD(DAY,-3,@Hoy) AS DATETIME2)));
    SET @C_R6 = SCOPE_IDENTITY();

    INSERT INTO dbo.Comprobantes (FolioId, UsuarioId, TipoComprobante, Serie, Numero, DocumentoCliente, NombreCliente, Subtotal, Impuesto, Total, Estado, FechaEmision)
    VALUES (@F_R7, @URecep2, N'BOLETA', N'B001', 4, N'CO7741209', N'Camila Gómez Restrepo', ROUND(295.00/1.18,2), 295.00 - ROUND(295.00/1.18,2), 295.00, N'EMITIDO', DATEADD(HOUR,11,CAST(DATEADD(DAY,-3,@Hoy) AS DATETIME2)));
    SET @C_R7 = SCOPE_IDENTITY();

    INSERT INTO dbo.Comprobantes (FolioId, UsuarioId, TipoComprobante, Serie, Numero, DocumentoCliente, NombreCliente, Subtotal, Impuesto, Total, Estado, FechaEmision)
    VALUES (@F_R8, @URecep1, N'TICKET', N'T001', 3, N'44120987', N'Renato Chávez Villanueva', 108.00, 0.00, 108.00, N'EMITIDO', DATEADD(HOUR,21,CAST(DATEADD(DAY,-4,@Hoy) AS DATETIME2)));
    SET @C_R8 = SCOPE_IDENTITY();

    INSERT INTO dbo.Comprobantes (FolioId, UsuarioId, TipoComprobante, Serie, Numero, DocumentoCliente, NombreCliente, Subtotal, Impuesto, Total, Estado, FechaEmision)
    VALUES (@F_R9, @URecep2, N'FACTURA', N'F001', 2, N'20601928374', N'CONSULTORES IBERICA PERU S.A.C.', ROUND(434.00/1.18,2), 434.00 - ROUND(434.00/1.18,2), 434.00, N'EMITIDO', DATEADD(HOUR,11,CAST(DATEADD(DAY,-1,@Hoy) AS DATETIME2)));
    SET @C_R9 = SCOPE_IDENTITY();

    INSERT INTO dbo.Comprobantes (FolioId, UsuarioId, TipoComprobante, Serie, Numero, DocumentoCliente, NombreCliente, Subtotal, Impuesto, Total, Estado, FechaEmision)
    VALUES (@F_R10, @URecep1, N'BOLETA', N'B001', 5, N'41239876', N'Karina Palacios Herrera', ROUND(139.00/1.18,2), 139.00 - ROUND(139.00/1.18,2), 139.00, N'EMITIDO', DATEADD(HOUR,10,CAST(@Hoy AS DATETIME2)));
    SET @C_R10 = SCOPE_IDENTITY();

    INSERT INTO dbo.Comprobantes (FolioId, UsuarioId, TipoComprobante, Serie, Numero, DocumentoCliente, NombreCliente, Subtotal, Impuesto, Total, Estado, FechaEmision)
    VALUES (@F_POS1, @URecep1, N'TICKET', N'T001', 4, N'00000000', N'Cliente Mostrador', 33.00, 0.00, 33.00, N'EMITIDO', DATEADD(HOUR,17,CAST(DATEADD(DAY,-6,@Hoy) AS DATETIME2)));
    SET @C_POS1 = SCOPE_IDENTITY();

    INSERT INTO dbo.Comprobantes (FolioId, UsuarioId, TipoComprobante, Serie, Numero, DocumentoCliente, NombreCliente, Subtotal, Impuesto, Total, Estado, FechaEmision)
    VALUES (@F_POS2, @URecep2, N'BOLETA', N'B001', 6, N'74882103', N'Bruno Zevallos León', ROUND(57.00/1.18,2), 57.00 - ROUND(57.00/1.18,2), 57.00, N'EMITIDO', DATEADD(HOUR,19,CAST(DATEADD(DAY,-3,@Hoy) AS DATETIME2)));
    SET @C_POS2 = SCOPE_IDENTITY();

    INSERT INTO dbo.Comprobantes (FolioId, UsuarioId, TipoComprobante, Serie, Numero, DocumentoCliente, NombreCliente, Subtotal, Impuesto, Total, Estado, FechaEmision)
    VALUES (@F_POS3, @URecep1, N'TICKET', N'T001', 5, N'00000000', N'Cliente Mostrador', 14.00, 0.00, 14.00, N'EMITIDO', DATEADD(HOUR,11,CAST(@Hoy AS DATETIME2)));
    SET @C_POS3 = SCOPE_IDENTITY();

    -- Pagos (Mixtos, Multimoneda USD/PEN, con números de operación y turnos coherentes)
    INSERT INTO dbo.Pagos (FolioId, TurnoCajaId, ComprobanteId, UsuarioId, MetodoPago, Moneda, TipoCambio, MontoOriginal, NumeroReferencia, FechaPago, Anulado)
    VALUES
        -- R2 (326: 126 efectivo + 200 Yape)
        (@F_R2,  @TCH1, @C_R2,   @URecep1, N'EFECTIVO',      N'PEN', 1.0000, 126.00, NULL,               DATEADD(HOUR,11,CAST(DATEADD(DAY,-10,@Hoy) AS DATETIME2)), 0),
        (@F_R2,  @TCH1, @C_R2,   @URecep1, N'YAPE_PLIN',     N'PEN', 1.0000, 200.00, N'YAPE-892341',     DATEADD(HOUR,11,CAST(DATEADD(DAY,-10,@Hoy) AS DATETIME2)), 0),

        -- R3 (648 tarjeta POS)
        (@F_R3,  @TCH2, @C_R3,   @URecep2, N'TARJETA_POS',   N'PEN', 1.0000, 648.00, N'VIS-449012',      DATEADD(HOUR,12,CAST(DATEADD(DAY, -8,@Hoy) AS DATETIME2)), 0),

        -- R4 (195 efectivo)
        (@F_R4,  @TCH2, @C_R4,   @URecep2, N'EFECTIVO',      N'PEN', 1.0000, 195.00, NULL,               DATEADD(HOUR,20,CAST(DATEADD(DAY, -9,@Hoy) AS DATETIME2)), 0),

        -- R5 Grupal (736 transferencia BCP)
        (@F_R5,  @TCH3, @C_R5,   @UAdmin,  N'TRANSFERENCIA', N'PEN', 1.0000, 736.00, N'BCP-00291847',    DATEADD(HOUR,12,CAST(DATEADD(DAY, -5,@Hoy) AS DATETIME2)), 0),

        -- R6 Multimoneda (100 USD * 3.75 = 375 PEN + 355 Tarjeta = 730)
        (@F_R6,  @TCH4, @C_R6,   @URecep1, N'EFECTIVO',      N'USD', 3.7500, 100.00, N'USD BILLETE 100', DATEADD(HOUR,13,CAST(DATEADD(DAY, -3,@Hoy) AS DATETIME2)), 0),
        (@F_R6,  @TCH4, @C_R6,   @URecep1, N'TARJETA_POS',   N'PEN', 1.0000, 355.00, N'MC-991024',       DATEADD(HOUR,13,CAST(DATEADD(DAY, -3,@Hoy) AS DATETIME2)), 0),

        -- R7 (295 Yape/Plin)
        (@F_R7,  @TCH4, @C_R7,   @URecep2, N'YAPE_PLIN',     N'PEN', 1.0000, 295.00, N'PLIN-330192',     DATEADD(HOUR,11,CAST(DATEADD(DAY, -3,@Hoy) AS DATETIME2)), 0),

        -- R8 (108 efectivo)
        (@F_R8,  @TCH4, @C_R8,   @URecep1, N'EFECTIVO',      N'PEN', 1.0000, 108.00, NULL,               DATEADD(HOUR,21,CAST(DATEADD(DAY, -4,@Hoy) AS DATETIME2)), 0),

        -- R9 (434 tarjeta POS)
        (@F_R9,  @TCH5, @C_R9,   @URecep2, N'TARJETA_POS',   N'PEN', 1.0000, 434.00, N'VIS-771203',      DATEADD(HOUR,11,CAST(DATEADD(DAY, -1,@Hoy) AS DATETIME2)), 0),

        -- R10 (139 yape hoy en la mañana)
        (@F_R10, @TC1,  @C_R10,  @URecep1, N'YAPE_PLIN',     N'PEN', 1.0000, 139.00, N'YAPE-661209',     DATEADD(HOUR,10,CAST(@Hoy AS DATETIME2)), 0),

        -- Adelantos parciales de cuentas abiertas EN_CASA
        (@F_R13, @TCH5, NULL,    @URecep1, N'EFECTIVO',      N'PEN', 1.0000, 100.00, NULL,               DATEADD(HOUR,14,CAST(DATEADD(DAY, -1,@Hoy) AS DATETIME2)), 0),
        (@F_R14, @TCH5, NULL,    @URecep1, N'YAPE_PLIN',     N'PEN', 1.0000, 150.00, N'YAPE-550192',     DATEADD(HOUR,13,CAST(DATEADD(DAY, -2,@Hoy) AS DATETIME2)), 0),
        (@F_R15, @TCH5, NULL,    @URecep2, N'TARJETA_POS',   N'PEN', 1.0000, 200.00, N'VIS-883412',      DATEADD(HOUR,16,CAST(DATEADD(DAY, -1,@Hoy) AS DATETIME2)), 0),
        (@F_R16, @TCH5, NULL,    @UAdmin,  N'TRANSFERENCIA', N'PEN', 1.0000, 700.00, N'BBVA-1182930',    DATEADD(HOUR,15,CAST(DATEADD(DAY, -1,@Hoy) AS DATETIME2)), 0),
        (@F_R17, @TC1,  NULL,    @URecep1, N'EFECTIVO',      N'PEN', 1.0000, 195.00, NULL,               DATEADD(HOUR,11,CAST(@Hoy AS DATETIME2)), 0),

        -- Pagos Ventas Directas POS
        (@F_POS1,@TCH3, @C_POS1, @URecep1, N'EFECTIVO',      N'PEN', 1.0000,  33.00, NULL,               DATEADD(HOUR,17,CAST(DATEADD(DAY, -6,@Hoy) AS DATETIME2)), 0),
        (@F_POS2,@TCH4, @C_POS2, @URecep2, N'YAPE_PLIN',     N'PEN', 1.0000,  57.00, N'YAPE-772190',     DATEADD(HOUR,19,CAST(DATEADD(DAY, -3,@Hoy) AS DATETIME2)), 0),
        (@F_POS3,@TC1,  @C_POS3, @URecep1, N'EFECTIVO',      N'PEN', 1.0000,  14.00, NULL,               DATEADD(HOUR,11,CAST(@Hoy AS DATETIME2)), 0);

    -- Recalcular TotalCargos y TotalPagos de TODOS los Folios automáticamente
    UPDATE f
    SET TotalCargos = ISNULL((
            SELECT SUM((c.Cantidad * c.PrecioUnitario) - c.Descuento)
            FROM dbo.FolioCargos c
            WHERE c.FolioId = f.FolioId AND c.Anulado = 0
        ), 0),
        TotalPagos = ISNULL((
            SELECT SUM(ROUND(p.MontoOriginal * p.TipoCambio, 2))
            FROM dbo.Pagos p
            WHERE p.FolioId = f.FolioId AND p.Anulado = 0
        ), 0)
    FROM dbo.Folios f;

    -- Recalcular totales de efectivo de TODOS los TurnosCaja
    UPDATE t
    SET TotalIngresosEfectivo =
            ISNULL((SELECT SUM(ROUND(p.MontoOriginal * p.TipoCambio, 2)) FROM dbo.Pagos p WHERE p.TurnoCajaId = t.TurnoCajaId AND p.Anulado = 0 AND p.MetodoPago = N'EFECTIVO'), 0)
          + ISNULL((SELECT SUM(m.Monto) FROM dbo.MovimientosCajaChica m WHERE m.TurnoCajaId = t.TurnoCajaId AND m.Tipo = N'INGRESO'), 0),
        TotalEgresosEfectivo =
            ISNULL((SELECT SUM(m.Monto) FROM dbo.MovimientosCajaChica m WHERE m.TurnoCajaId = t.TurnoCajaId AND m.Tipo = N'EGRESO'), 0)
    FROM dbo.TurnosCaja t;

    -- Ajustar MontoFinalEsperado / MontoFinalReal / Diferencia de turnos cerrados
    UPDATE dbo.TurnosCaja
    SET MontoFinalEsperado = MontoInicial + TotalIngresosEfectivo - TotalEgresosEfectivo,
        MontoFinalReal     = CASE
                                WHEN TurnoCajaId = @TCH4 THEN (MontoInicial + TotalIngresosEfectivo - TotalEgresosEfectivo) - 2.00
                                WHEN TurnoCajaId = @TCH2 THEN (MontoInicial + TotalIngresosEfectivo - TotalEgresosEfectivo) + 5.00
                                ELSE (MontoInicial + TotalIngresosEfectivo - TotalEgresosEfectivo)
                             END
    WHERE Estado = N'CERRADO';

    UPDATE dbo.TurnosCaja
    SET Diferencia = MontoFinalReal - MontoFinalEsperado
    WHERE Estado = N'CERRADO';

    -- ========================================================================
    -- 9. OPERACIÓN INTERNA (Mantenimiento, Bitácora entre Turnos, Objetos Perdidos)
    -- ========================================================================
    INSERT INTO dbo.IncidenciasMantenimiento (HabitacionId, UsuarioReportaId, UsuarioAsignadoId, Descripcion, Prioridad, BloqueaHabitacion, Estado, FechaReporte, FechaResolucion)
    VALUES
        (@H203, @ULimp1,  @UMant, N'Fuga de agua constante en llave mezcladora de ducha', N'URGENTE', 1, N'ABIERTA',    DATEADD(HOUR,  9, CAST(@Hoy AS DATETIME2)), NULL),
        (@H102, @URecep1, @UMant, N'Cerradura electrónica con alerta de batería baja',     N'ALTA',    0, N'EN_PROCESO', DATEADD(HOUR, 10, CAST(@Hoy AS DATETIME2)), NULL),
        (@H304, @ULimp1,  NULL,   N'Control remoto de TV sin respuesta en botón volumen',  N'MEDIA',   0, N'ABIERTA',    DATEADD(HOUR, 11, CAST(@Hoy AS DATETIME2)), NULL),
        (@H105, @URecep2, @UMant, N'Ruido leve en extractor de baño',                      N'BAJA',    0, N'RESUELTA',   DATEADD(DAY,  -6, @Ahora), DATEADD(DAY, -5, @Ahora)),
        (@H301, @UAdmin,  @UMant, N'Mantenimiento preventivo de bomba de hidromasaje',     N'MEDIA',   0, N'RESUELTA',   DATEADD(DAY, -11, @Ahora), DATEADD(DAY, -10, @Ahora)),
        (@H204, @ULimp1,  @UMant, N'Ajuste de bisagra en puerta de closet',                N'BAJA',    0, N'RESUELTA',   DATEADD(DAY,  -3, @Ahora), DATEADD(DAY, -2, @Ahora));

    INSERT INTO dbo.BitacoraTurnos (TurnoCajaId, UsuarioId, HabitacionId, Mensaje, EsPendiente, Resuelto, FechaRegistro)
    VALUES
        (@TC1,  @URecep1, @H101, N'Confirmar a la Srta. Valeria (Hab. 101) su check-out extendido a las 18:00 y cobrar saldo pendiente.', 1, 0, DATEADD(HOUR, 10, CAST(@Hoy AS DATETIME2))),
        (@TC1,  @URecep1, @H202, N'Huésped Claire Laurent (Hab. 202) llega hoy a las 16:00 desde aeropuerto, preparar mapa turístico.',     1, 0, DATEADD(HOUR, 11, CAST(@Hoy AS DATETIME2))),
        (@TC1,  @URecep2, NULL,  N'Recordar al proveedor de bebidas entregar el pedido de Red Bull y Oreo mañana antes del mediodía.',     1, 0, DATEADD(HOUR,  9, CAST(@Hoy AS DATETIME2))),
        (@TCH5, @URecep1, @H303, N'Se entregó factura corporativa impresa al Sr. Javier Navarro antes de su salida.',                       0, 1, DATEADD(DAY,  -1, @Ahora)),
        (@TCH4, @URecep2, @H205, N'Huésped pidió almohada hipoalergénica adicional, ya fue entregada por housekeeping.',                   1, 1, DATEADD(DAY,  -4, @Ahora)),
        (@TCH3, @UAdmin,  NULL,  N'Se calibró lector de tarjetas POS Izipay en mostrador principal.',                                      0, 1, DATEADD(DAY,  -6, @Ahora));

    INSERT INTO dbo.ObjetosPerdidos (HabitacionId, HuespedId, UsuarioRegistroId, Descripcion, LugarHallazgo, Estado, FechaHallazgo, FechaEntrega)
    VALUES
        (@H304, @HuespKarina, @ULimp1,  N'Cargador original Apple USB-C 20W blanco',       N'Mesita de noche izquierda', N'EN_CUSTODIA', DATEADD(HOUR, 10, CAST(@Hoy AS DATETIME2)), NULL),
        (@H205, @HuespDaniel, @ULimp1,  N'Lentes de sol Ray-Ban marco negro con estuche',  N'Balcón exterior',           N'EN_CUSTODIA', DATEADD(DAY, -3, @Ahora), NULL),
        (NULL,  NULL,         @URecep2, N'Casaca cortaviento azul talla M',                N'Lobby / Sillón recepción',  N'EN_CUSTODIA', DATEADD(DAY, -5, @Ahora), NULL),
        (@H201, @HuespMateo,  @URecep1, N'Reloj Smartwatch Xiaomi negro',                  N'Escritorio habitación',     N'DEVUELTO',    DATEADD(DAY,-10, @Ahora), DATEADD(DAY, -9, @Ahora)),
        (@H102, NULL,         @ULimp1,  N'Paraguas negro doblado con mango dañado',        N'Armario entrada',           N'DESCARTADO',  DATEADD(DAY,-18, @Ahora), DATEADD(DAY,-14, @Ahora));

    -- ========================================================================
    -- 10. AUDITORÍA DE ACCIONES SENSIBLES
    -- ========================================================================
    INSERT INTO dbo.AuditoriaLogs (UsuarioId, TablaAfectada, RegistroId, Accion, Detalle, FechaHora)
    VALUES
        (@UAdmin,  N'Habitaciones',             CAST(@H203 AS NVARCHAR(20)), N'UPDATE',    N'Bloqueo operativo de Hab. 203 por incidencia urgente de gasfitería',         DATEADD(HOUR,  9, CAST(@Hoy AS DATETIME2))),
        (@URecep2, N'FolioCargos',              N'RES-2026-0009',            N'DESCUENTO', N'Aplicación de descuento S/ 20.00 por tarifa corporativa en Suite/Junior Suite',DATEADD(DAY,  -3, @Ahora)),
        (@URecep1, N'FolioCargos',              N'RES-2026-0002',            N'DESCUENTO', N'Descuento de S/ 4.00 en snack Pringles de minibar',                          DATEADD(DAY, -11, @Ahora)),
        (@UAdmin,  N'TurnosCaja',               CAST(@TCH5 AS NVARCHAR(20)), N'UPDATE',    N'Cierre y verificación de Turno de Caja con retiro autorizado S/ 350.00',       DATEADD(DAY,  -1, @Ahora)),
        (@URecep1, N'KardexInventario',         N'MERMA-PILSEN',             N'AJUSTE',    N'Registro de merma de 2 cervezas Pilsen por rotura de envase',                DATEADD(DAY,  -9, @Ahora)),
        (@URecep2, N'ReservaHabitaciones',      N'RES-2026-0003',            N'UPDATE',    N'Room Move realizado de Hab. 102 a Hab. 301 Suite por solicitud de mejora',    DATEADD(DAY, -10, @Ahora));

    COMMIT TRANSACTION;
    PRINT N'Semilla abundante ejecutada con éxito.';
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH
GO
