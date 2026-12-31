; O Windows guarda a imagem de cada ícone pelo endereço dele. Com o endereço de sempre (VIceStation.exe), o menu Iniciar e a
; barra de tarefas continuavam com a arte antiga. O arquivo muda de nome a cada arte nova: vicestation-3.ico, e assim por diante.
!macro customInstall
  !define /ifndef VS_ICON "$INSTDIR\resources\vicestation-2.ico"
  ${if} ${FileExists} "$newStartMenuLink"
    CreateShortCut "$newStartMenuLink" "$appExe" "" "${VS_ICON}" 0 "" "" "${APP_DESCRIPTION}"
    WinShell::SetLnkAUMI "$newStartMenuLink" "${APP_ID}"
  ${endIf}
  ${if} ${FileExists} "$newDesktopLink"
    CreateShortCut "$newDesktopLink" "$appExe" "" "${VS_ICON}" 0 "" "" "${APP_DESCRIPTION}"
    WinShell::SetLnkAUMI "$newDesktopLink" "${APP_ID}"
  ${endIf}
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend
