@echo off
cd /d C:\code\Github\PaiAgent\backend
echo Starting backend...
venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
