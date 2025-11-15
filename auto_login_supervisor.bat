@echo off
setlocal
pushd "%~dp0"

echo Registrando usuario supervisor...
curl -s -X POST http://localhost:8080/auth/register ^
  -H "Content-Type: application/json" ^
  -d "{\"email\":\"supervisor@amestris.gov\",\"password\":\"P4ssw0rd!\",\"name\":\"Roy Mustang\",\"role\":\"SUPERVISOR\"}" >nul

echo.
echo Iniciando sesion para obtener token...
curl -s -X POST http://localhost:8080/auth/login ^
  -H "Content-Type: application/json" ^
  -d "{\"email\":\"supervisor@amestris.gov\",\"password\":\"P4ssw0rd!\"}" > token.json

for /f "usebackq tokens=2 delims=:," %%A in (`findstr /i "\"token\"" token.json`) do (
  set "TOKEN=%%~A"
)
set "TOKEN=%TOKEN:~1,-1%"
echo %TOKEN%> token.txt

del token.json >nul 2>&1
echo.
echo ✅ Token guardado en token.txt
echo.
type token.txt
popd
endlocal
pause