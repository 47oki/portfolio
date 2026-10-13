@echo off
chcp 65001 >nul
cd /d "%~dp0"
title k6r8.space - portfolio

echo.
echo  k6r8.space ^| start projektu
echo  -----------------------
where node >nul 2>nul
if errorlevel 1 (
  echo Nie znaleziono Node.js. Zainstaluj Node.js w wersji 20 lub nowszej i uruchom ten plik ponownie.
  echo https://nodejs.org/
  pause
  exit /b 1
)

if not exist .env (
  node setup.js
  echo.
  echo Zapisz haslo pokazane powyzej. Mozesz je tez znalezc w pliku .env.
  pause
)

if not exist node_modules\express (
  echo.
  echo Instalowanie wymaganych pakietow...
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo.
    echo Instalacja nie powiodla sie. Sprawdz polaczenie z internetem i sprobuj ponownie.
    pause
    exit /b 1
  )
)

echo.
echo Strona bedzie dostepna pod adresem: http://localhost:3000
echo Panel administratora: http://localhost:3000/admin
echo Aby zatrzymac serwer, nacisnij Ctrl+C.
echo.
call npm start
pause
