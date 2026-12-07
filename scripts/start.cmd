@echo off
setlocal
pushd "%~dp0.." || exit /b 1
call scripts\build.cmd || exit /b 1
set "PORT=8081"
if not "%~1"=="" set "PORT=%~1"
java -cp "build\classes" kosenclub.ArenaServer web
set "result=%errorlevel%"
popd
exit /b %result%
