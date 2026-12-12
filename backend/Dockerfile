FROM mcr.microsoft.com/dotnet/sdk:9.0 AS compilacion
WORKDIR /codigo

COPY HotelPms.Api.csproj ./
RUN dotnet restore HotelPms.Api.csproj

COPY . .
RUN dotnet publish HotelPms.Api.csproj -c Release -o /publicado --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:9.0 AS ejecucion
WORKDIR /app

ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080

COPY --from=compilacion /publicado .
ENTRYPOINT ["dotnet", "HotelPms.Api.dll"]
