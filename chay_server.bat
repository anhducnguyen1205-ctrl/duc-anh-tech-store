@echo off
chcp 65001 >nul
title Duc Anh Tech Store - Backend API (Uvicorn)
cd /d "%~dp0"

set "PYTHON_EXE="
if exist "%~dp0.venv\Scripts\python.exe" set "PYTHON_EXE=%~dp0.venv\Scripts\python.exe"
if not defined PYTHON_EXE if exist "%~dp0venv\Scripts\python.exe" set "PYTHON_EXE=%~dp0venv\Scripts\python.exe"
if not defined PYTHON_EXE if exist "C:\Users\LEGION 5PRO\AppData\Local\Programs\Python\Python314\python.exe" set "PYTHON_EXE=C:\Users\LEGION 5PRO\AppData\Local\Programs\Python\Python314\python.exe"
if not defined PYTHON_EXE (
    for /f "delims=" %%I in ('where python 2^>nul') do (
        if not defined PYTHON_EXE set "PYTHON_EXE=%%I"
    )
)
if not defined PYTHON_EXE (
    for /f "delims=" %%I in ('where py 2^>nul') do (
        if not defined PYTHON_EXE set "PYTHON_EXE=%%I"
    )
)

if not defined PYTHON_EXE (
    echo [LOI] Khong tim thay Python trong .venv, venv hoac PATH he thong!
    pause
    exit /b 1
)

echo ==================================================
echo   DUC ANH TECH STORE - KHOI DONG BACKEND UVICORN
echo   Python: %PYTHON_EXE%
echo   May tinh: http://127.0.0.1:8000/store/
echo   Dien thoai / iPad cung Wi-Fi:
"%PYTHON_EXE%" -c "import socket, ipaddress; print('\n'.join('  http://' + ip + ':8000/store/' for ip in socket.gethostbyname_ex(socket.gethostname())[2] if ipaddress.ip_address(ip).is_private and not ipaddress.ip_address(ip).is_loopback))"
echo ==================================================
echo.

"%PYTHON_EXE%" -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload

echo.
pause
