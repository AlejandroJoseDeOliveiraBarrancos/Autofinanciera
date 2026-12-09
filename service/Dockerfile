FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY Autofinanciera.sln ./
COPY Autofinanciera.Service/Autofinanciera.Service.csproj Autofinanciera.Service/
COPY Autofinanciera.Service.Tests/Autofinanciera.Service.Tests.csproj Autofinanciera.Service.Tests/
RUN dotnet restore
COPY . .

# Dev: dotnet watch hot-reloads the files that compose watch syncs into /src
FROM build AS dev
ENV ASPNETCORE_URLS=http://+:8080 \
    ASPNETCORE_ENVIRONMENT=Development \
    DOTNET_USE_POLLING_FILE_WATCHER=1 \
    DOTNET_WATCH_RESTART_ON_RUDE_EDIT=1
EXPOSE 8080
CMD ["dotnet", "watch", "run", "--project", "Autofinanciera.Service", "--non-interactive"]

FROM build AS test
RUN dotnet test --no-restore

FROM build AS publish
RUN dotnet publish Autofinanciera.Service/Autofinanciera.Service.csproj -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app
COPY --from=publish /app .
ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "Autofinanciera.Service.dll"]
