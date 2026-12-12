namespace HotelPms.Api.Services;

public class ExcepcionNegocio : Exception
{
    public int CodigoEstado { get; }

    public ExcepcionNegocio(string mensaje, int codigoEstado = 400) : base(mensaje)
    {
        CodigoEstado = codigoEstado;
    }
}
