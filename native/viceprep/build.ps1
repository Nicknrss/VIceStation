# Compila o VIcePrep (xinput1_4.dll do preparo do CNF) e o copia para assets\viceprep.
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
    rc /nologo /fo viceprep.res ..\viceprep.rc; if ($LASTEXITCODE) { throw 'rc' }
    cl /nologo /std:c++17 /utf-8 /O2 /MT /EHsc /W4 /WX /DUNICODE /D_UNICODE /LD ..\viceprep.cpp viceprep.res /Fe:xinput1_4.dll /link /Brepro /DEF:..\viceprep.def user32.lib; if ($LASTEXITCODE) { throw 'dll' }
} finally { Pop-Location }
$assets = Join-Path $here '..\..\assets\viceprep'
New-Item -ItemType Directory -Force $assets | Out-Null
Copy-Item (Join-Path $out 'xinput1_4.dll') $assets -Force
