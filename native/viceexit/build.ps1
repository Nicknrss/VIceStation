# Compila o VIceExit.asi, roda os testes dele (sem o jogo) e o copia para assets\viceexit.
# Precisa do Visual Studio 2022 Build Tools com C++.
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$out = Join-Path $here 'build'
$vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
$vs = & $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
if (-not $vs) { throw 'Visual Studio 2022 Build Tools com C++ nao encontrado.' }
cmd /c "`"$vs\VC\Auxiliary\Build\vcvars64.bat`" >nul && set" | ForEach-Object {
    if ($_ -match '^([^=]+)=(.*)$') { Set-Item -Path "env:$($Matches[1])" -Value $Matches[2] }
}
New-Item -ItemType Directory -Force $out | Out-Null
Push-Location $out
try {
    $flags = '/nologo', '/std:c++17', '/utf-8', '/O2', '/MT', '/EHsc', '/W4', '/WX', '/DUNICODE', '/D_UNICODE', '/DNOMINMAX', '/DWIN32_LEAN_AND_MEAN', '/D_CRT_SECURE_NO_WARNINGS'
    rc /nologo /fo viceexit.res ..\viceexit.rc; if ($LASTEXITCODE) { throw 'rc' }
    cl @flags /LD ..\viceexit.cpp viceexit.res /Fe:VIceExit.asi /link /Brepro user32.lib; if ($LASTEXITCODE) { throw 'plugin' }
    cl @flags /LD ..\tests\fake_hook.cpp /Fe:ViceHook.dll; if ($LASTEXITCODE) { throw 'fake_hook' }
    cl @flags ..\tests\test.cpp /Fe:test.exe /link user32.lib; if ($LASTEXITCODE) { throw 'test' }
    # Sem BOM: o VIceStation escreve assim.
    $ini = "row=Sair do jogo`nheading=Sair do jogo?`nbody=O que voc$([char]0xEA) fez depois do $([char]0xFA)ltimo save ser$([char]0xE1) perdido.`nyes=Sair`nno=Voltar`n"
    [IO.File]::WriteAllText((Join-Path $out 'VIceExit.ini'), $ini)
    .\test.exe; if ($LASTEXITCODE) { throw 'Os testes falharam.' }
} finally { Pop-Location }
$assets = Join-Path $here '..\..\assets\viceexit'
New-Item -ItemType Directory -Force $assets | Out-Null
Copy-Item (Join-Path $out 'VIceExit.asi') $assets -Force
