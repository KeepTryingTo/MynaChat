@echo off
setlocal EnableExtensions
cd /d "%~dp0"

rem 1) Prefer an explicit CHAT_PYTHON
set "PY=%CHAT_PYTHON%"

rem 2) Otherwise auto-discover an Anaconda / Miniconda Python on local drives
if not defined PY (
  for /f "delims=" %%P in ('powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0find_python.ps1" 2^>nul') do set "PY=%%P"
)

rem 3) Fallback to python on PATH
if not defined PY (
  where python >nul 2>&1
  if errorlevel 1 (
    echo [ERROR] No Anaconda / Miniconda Python found.
    echo         You can set CHAT_PYTHON to your python.exe, for example:
    echo         set CHAT_PYTHON=D:\path\to\envs\your_env\python.exe
    pause
    exit /b 1
  )
  set "PY=python"
)

echo Using Python: %PY%
"%PY%" -c "import langchain, dotenv, requests, langgraph.checkpoint.sqlite" >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Missing deps: langchain, python-dotenv, requests or langgraph-checkpoint-sqlite
  echo         Install with: "%PY%" -m pip install -U langchain langchain-openai python-dotenv requests langgraph-checkpoint-sqlite
  echo         Or set CHAT_PYTHON to a conda environment that already has them.
  pause
  exit /b 1
)

"%PY%" server.py %*
set "CODE=%ERRORLEVEL%"
if not "%CODE%"=="0" pause
exit /b %CODE%
