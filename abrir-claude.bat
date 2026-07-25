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
echo Puxando ultimas alteracoes do GitHub (git pull)...
git pull
echo.
echo Abrindo o Claude TRAVADO nesta pasta.
echo Ao terminar: git add .  ^&  git commit  ^&  git push
echo.
claude %*
echo.
echo (Claude encerrado. Nao esqueca de commitar/enviar se mexeu no codigo.)
pause
