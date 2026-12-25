@echo off
setlocal
cd /d "%~dp0.." || exit /b 1
call :node_ready && goto run

set "VERSION=v24.24.0"
set "ARCH=%PROCESSOR_ARCHITECTURE%"
if defined PROCESSOR_ARCHITEW6432 set "ARCH=%PROCESSOR_ARCHITEW6432%"
if /i "%ARCH%"=="AMD64" (
    set "PLATFORM=win-x64"
    set "DIGEST=97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc"
) else if /i "%ARCH%"=="ARM64" (
    set "PLATFORM=win-arm64"
    set "DIGEST=e182bd1026a6811c5ef22d8380dcc0bbb78006f752ee911f830f9b418e0da22f"
) else (
    echo Install Node.js 24 with npm on this platform and run setup again. >&2
    exit /b 1
)

set "PACKAGE=node-%VERSION%-%PLATFORM%"
set "RUNTIME=%CD%\.node\%PACKAGE%"
if not exist "%RUNTIME%" (
    call :install_node || exit /b 1
)
set "PATH=%RUNTIME%;%PATH%"
if not exist "%RUNTIME%\node.exe" goto invalid
if not exist "%RUNTIME%\npm.cmd" goto invalid
call :node_ready || goto invalid

:run
if "%~1"=="" (
    call npm.cmd run setup
) else (
    call npm.cmd run %*
)
exit /b %errorlevel%

:node_ready
node.exe scripts\setup.mjs --check-node >nul 2>&1 || exit /b 1
call npm.cmd --version >nul 2>&1 || exit /b 1
exit /b 0

:install_node
set "WORK=%CD%\.node\install-%RANDOM%-%RANDOM%"
mkdir "%WORK%" || exit /b 1
set "ARCHIVE=%WORK%\node.zip"
set "URL=https://nodejs.org/dist/%VERSION%/%PACKAGE%.zip"
echo Downloading Node.js %VERSION% with npm ...
for /l %%i in (1,1,3) do (
    curl.exe -fL -C - --connect-timeout 15 --speed-limit 1024 --speed-time 45 -o "%ARCHIVE%" "%URL%" && goto verify
)
goto failed

:verify
powershell.exe -NoProfile -Command "if ((Get-FileHash -LiteralPath $env:ARCHIVE -Algorithm SHA256).Hash -ne $env:DIGEST) {exit 1}" || goto failed
tar.exe -xf "%ARCHIVE%" -C "%WORK%" || goto failed
if not exist "%WORK%\%PACKAGE%\node.exe" goto failed
if not exist "%WORK%\%PACKAGE%\npm.cmd" goto failed
move "%WORK%\%PACKAGE%" "%RUNTIME%" >nul || goto failed
rmdir /s /q "%WORK%"
exit /b 0

:failed
rmdir /s /q "%WORK%"
echo Could not download, verify or extract Node.js. Run setup again. >&2
exit /b 1

:invalid
echo Cannot run the local Node.js installation in "%RUNTIME%". >&2
exit /b 1
