@echo off
chcp 65001 >nul
cd /d "%~dp0"
set /p PRACTICE_PASSWORD=请输入练习室访问密码：
node serve.js
pause
