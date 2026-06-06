@echo off
cd /d %~dp0
set PORT=8000

powershell -NoProfile -ExecutionPolicy Bypass -Command "$conn = Get-NetTCPConnection -LocalPort %PORT% -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1; if ($conn) { $proc = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $conn.OwningProcess); Write-Host 'Port %PORT% dang duoc su dung boi PID' $conn.OwningProcess; Write-Host $proc.CommandLine; exit 1 }"
if errorlevel 1 (
    echo.
    echo Backend co the dang chay san tai http://127.0.0.1:%PORT%
    echo Neu muon chay lai, hay tat terminal backend cu hoac dung:
    echo   taskkill /PID ^<PID^> /F
    pause
    exit /b 1
)

if not exist .venv\Scripts\python.exe (
    python -m venv .venv
)

call .venv\Scripts\activate.bat
python -m pip install -r requirements.txt
python -m uvicorn app:app --reload --host 127.0.0.1 --port %PORT%
pause
