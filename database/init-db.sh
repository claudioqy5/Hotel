#!/bin/bash
set -e

SQLCMD="/opt/mssql-tools18/bin/sqlcmd"
EXTRA_FLAGS="-C"
if [ ! -f "$SQLCMD" ]; then
    SQLCMD="/opt/mssql-tools/bin/sqlcmd"
    EXTRA_FLAGS=""
fi

echo "Esperando a que SQL Server esté disponible..."
for i in {1..60}; do
    if $SQLCMD -S bd-sqlserver -U sa -P "$SA_PASSWORD" $EXTRA_FLAGS -Q "SELECT 1" >/dev/null 2>&1; then
        echo "SQL Server disponible. Ejecutando init.sql..."
        $SQLCMD -S bd-sqlserver -U sa -P "$SA_PASSWORD" -I $EXTRA_FLAGS -i /scripts/init.sql
        echo "Base de datos HotelPMS inicializada correctamente."
        exit 0
    fi
    sleep 2
done

echo "Error: Tiempo de espera agotado esperando a SQL Server."
exit 1
