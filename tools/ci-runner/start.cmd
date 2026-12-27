@echo off
setlocal
cd /d "%~dp0"
where docker >nul 2>nul || goto nodocker
docker info >nul 2>nul && goto ready
echo Starting Docker Desktop, this can take a minute...
start "" "%ProgramFiles%\Docker\Docker\Docker Desktop.exe"
set tries=0
:wait
timeout /t 5 /nobreak >nul
docker info >nul 2>nul && goto ready
set /a tries+=1
if %tries% lss 60 goto wait
echo Docker did not start. Open Docker Desktop, then run this file again.
goto end
:ready
docker container inspect ford-ci >nul 2>nul && goto existing
echo Building the test machine. The first time takes several minutes...
docker build -t ford-ci . || goto failed
echo.
echo A GitHub page opens now. In the line with --token, copy only the token.
start "" "https://github.com/bezalelstern/aircraft-carrier-/settings/actions/runners/new?arch=x64&os=linux"
set TOKEN=
set /p TOKEN=Paste the token here and press Enter: 
docker run -d --name ford-ci --restart unless-stopped --shm-size=2g -e RUNNER_TOKEN=%TOKEN% ford-ci >nul || goto failed
goto check
:existing
docker start ford-ci >nul || goto failed
:check
echo Waiting for GitHub...
timeout /t 25 /nobreak >nul
docker logs --tail 15 ford-ci
docker logs ford-ci 2>&1 | findstr /c:"Listening for Jobs" >nul || goto notyet
echo.
echo DONE. The runner works. You can close this window, it keeps running in Docker.
goto end
:notyet
echo.
echo The runner is not connected. The test machine is removed, run this file again with a new token.
docker rm -f ford-ci >nul
goto end
:nodocker
echo Docker Desktop was not found.
goto end
:failed
echo Something failed. Send a picture of this window to Claude.
:end
pause
