@echo off
setlocal
pushd "%~dp0.." || exit /b 1
if not exist build mkdir build
if not exist build\classes mkdir build\classes
javac --release 25 -encoding UTF-8 -d build\classes src\kosenclub\*.java
set "result=%errorlevel%"
popd
exit /b %result%
