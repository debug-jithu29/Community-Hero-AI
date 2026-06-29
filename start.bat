@echo off
echo Starting Community Hero...
echo.
echo Open your browser at: http://localhost:3000
echo Press Ctrl+C to stop the server.
echo.
start "" "http://localhost:3000"
npx -y serve . -l 3000
pause
