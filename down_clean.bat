@echo off
setlocal
pushd "%~dp0"
echo Apagando contenedores...
docker compose down %*
echo.
echo Si queres limpiar datos de la DB, usa:  down_clean.bat -v
echo (lo anterior borra el volumen "db_data")
popd
endlocal