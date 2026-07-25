@echo off
chcp 65001 >nul
cd /d "%~dp0"
for %%I in ("%~dp0.") do set "PROJ=%%~nxI"
title Salvar - %PROJ%
echo ============================================
echo   Salvar e enviar para o GitHub: %PROJ%
echo ============================================
echo.
git add -A
set "MSG="
set /p "MSG=Descreva o que mudou (ou so aperte ENTER): "
if "%MSG%"=="" set "MSG=Atualizacao %date% %time%"
echo.
git commit -m "%MSG%"
echo.
echo Enviando para o GitHub...
git push
echo.
echo Pronto! Agora o outro PC pode baixar com o botao ABRIR.
echo (Se pediu login do GitHub, faca uma vez so nesta maquina.)
pause
