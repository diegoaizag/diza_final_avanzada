@echo off
setlocal enabledelayedexpansion

REM === Ubicación del proyecto (carpeta del script) ===
pushd "%~dp0"

echo.
echo [1/7] Verificando Docker Desktop...
where docker >nul 2>nul || (
  echo ERROR: Docker no esta en PATH. Abre Docker Desktop y vuelve a intentar.
  goto :end
)
docker version >nul 2>nul || (
  echo ERROR: Docker no esta corriendo. Abre Docker Desktop y espera a que inicie.
  goto :end
)

echo [2/7] Verificando "docker compose"...
docker compose version >nul 2>nul || (
  echo ERROR: Tu Docker no tiene "docker compose". Actualiza Docker Desktop.
  goto :end
)

echo [3/7] Preparando frontend (package-lock.json) si es necesario...
if not exist "frontend\package-lock.json" (
  where npm >nul 2>nul || (
    echo ADVERTENCIA: npm no esta disponible; continuo sin "npm i".
  ) else (
    pushd frontend
    echo Ejecutando "npm i" en frontend...
    call npm i
    popd
  )
)

echo [4/7] Construyendo imagenes (frontend y backend)...
docker compose build --no-cache frontend || goto :fail
docker compose build backend || goto :fail

echo [5/7] Levantando stack...
docker compose up -d || goto :fail

echo [6/7] Esperando servicios (db/backend)...
set "HEALTHOK="
for /L %%i in (1,1,30) do (
  >nul 2>nul curl -s http://localhost:8080/healthz | find /i "ok" && set "HEALTHOK=1"
  if defined HEALTHOK goto :open
  timeout /t 2 >nul
)
echo ADVERTENCIA: no se pudo verificar /healthz, abro igual.

:open
echo [7/7] Abriendo navegador...
start "" "http://localhost:3000"
start "" "http://localhost:8080/docs"
start "" "http://localhost:8080/healthz"

echo.
echo Listo. Para ver logs en vivo:  docker compose logs -f
goto :end

:fail
echo.
echo Hubo un error durante el build o el up. Revisa el log de arriba.
echo Sugerencia: prueba "docker compose logs -f" y "docker compose ps".
:end
popd
endlocal