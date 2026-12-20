# VIceMenu

VIceMenu is the in-game menu VIceStation installs in every port. It is a modified build of the menu by
[ByBogdy](https://github.com/ByBogdy/bogdy-menu) (MIT), which is based on
[Kerosene](https://github.com/ACDevkit/Kerosene) (MIT), and it runs on
[ViceHook](https://github.com/0x000NULL/vicehook) (MIT). Every licence ships in `assets/vicemenu/VIceMenu/licenses`.

`vicemenu.patch` holds every change, against commit `c594346` (v1.0.0):

- the VIceMenu name and banner; the original credits stay in Settings > About;
- the controller shortcut takes two or three buttons, has its own row on the VIceMenu page, and nothing is reserved;
- `VIceMenu\vicestation.ini` (`stamp=`, `menu_pad=`) lets VIceStation change the shortcut while the game runs;
- Clancy is recognised and gets the LARP keys; the VIctory Bogdy start screen only shows in VIctory Bogdy.
- the controller shortcut defaults to RB + d-pad down (VIceStation 3.5.0; it was RB + d-pad left);
- `src/vicestation_extras.cpp` (VIceStation 3.5.0): a **Music** page (the station playing, Skip Song; picking a song is
  not offered, as no native for it is known) and **Spawner > Special Vehicles** (Gauntlet Hellfire, Zorrusso and
  Tempesta, armoured, cycling through each model's factory presets; Armor Vehicle You're In for any car), with their
  texts in the eight menu languages. Since VIceStation 3.5.1 Music also works on foot, with the headphones station.

## Build (Visual Studio 2022 Build Tools, C++ workload)

```
git clone https://github.com/ByBogdy/bogdy-menu && cd bogdy-menu
git checkout c594346
git apply --binary ..\vicemenu.patch
build.bat
```

The result is `build\VIceMenu.asi`; its data files are the `data` folder. `ViceHook.dll` is the exact binary pinned by
the original project (`tools\fetch_vicehook.ps1`, SHA-256 `f9925ee7590e8d06f4d4e8a0e1ea7922a268b86b993008e852df206a63cd406b`).
