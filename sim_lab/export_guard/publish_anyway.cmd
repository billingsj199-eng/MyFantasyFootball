@echo off
rem One step: ignore the sim error check for 3 hours and start a fresh sim update now (about 6 minutes).
"C:\Users\billi\AppData\Local\Python\pythoncore-3.14-64\python.exe" -I "%~dp0check_export.py" --allow 3
schtasks /run /tn "MFF Sim Proj Export"
