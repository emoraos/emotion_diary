@echo off
setlocal
cd /d "%~dp0.." || exit /b 1
if not exist "node_modules\" goto setup
if "%~1"=="" goto api
if /i "%~1"=="api" goto api
if /i "%~1"=="android" goto android
echo Usage: .\scripts\start.cmd [api^|android] >&2
exit /b 2

:api
call scripts\setup.cmd api
exit /b %errorlevel%

:android
if not exist "mobile\node_modules\" goto setup
call scripts\setup.cmd android
exit /b %errorlevel%

:setup
echo Run .\scripts\setup.cmd first. >&2
exit /b 1
