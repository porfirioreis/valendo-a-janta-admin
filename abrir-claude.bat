@echo off
chcp 65001 >nul
cd /d "%~dp0"
for %%I in ("%~dp0.") do set "PROJ=%%~nxI"
title Claude - %PROJ%
echo ============================================
echo   Projeto: %PROJ%
echo   Pasta:   %CD%
echo ============================================
echo.
echo Baixando novidades do GitHub...
git pull
echo.
if not exist "node_modules\" (
  echo Instalando dependencias com npm install...
  echo Pode demorar alguns minutos na primeira vez nesta maquina. Aguarde.
  echo.
  call npm install
  echo.
)
echo Abrindo o Claude TRAVADO nesta pasta.
echo Ao terminar, use o botao SALVAR para enviar pro GitHub.
echo.
claude %*
echo.
echo (Claude encerrado.)
pause
