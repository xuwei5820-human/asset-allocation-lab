@echo off
chcp 65001 >nul
rem 雙擊開啟網頁：啟動本機伺服器並用瀏覽器打開（直接雙擊 web\index.html 時，Chrome 會擋掉 3D 開場與人生旅程遊戲）
cd /d "%~dp0"
set "URL=http://localhost:5178/web/index.html"

rem 伺服器已經開著：直接打開網頁
netstat -ano | findstr /r /c:":5178 .*LISTENING" >nul && (
  explorer "%URL%"
  exit /b 0
)

where node >nul 2>nul || (
  echo 找不到 Node.js，請先安裝：https://nodejs.org
  pause
  exit /b 1
)

title 資產配置實驗室 本機伺服器（關閉此視窗即停止）
echo 網頁：%URL%
echo 關閉此視窗即停止伺服器。
echo.
rem 等伺服器啟動約 2 秒後再打開瀏覽器
start "" /min cmd /c "ping -n 3 127.0.0.1 >nul & explorer %URL%"
node tests\serve.js
pause
