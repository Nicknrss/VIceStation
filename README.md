<p align="center">
  <img src="assets/icon-256.png" width="112" alt="VIceStation">
</p>

<h1 align="center">VIceStation</h1>

<p align="center">
  A Windows launcher for <a href="https://github.com/larpcity/larp">LARP City</a>: it installs the right build for your graphics card,<br>
  checks its integrity, keeps your saves safe with backups and starts the game.
</p>

<p align="center">
  <a href="https://github.com/Nicknrss/VIceStation/releases/latest"><b>Download VIceStation</b></a> ·
  <a href="CHANGELOG.md">What's new</a> ·
  <a href="PROJECT_STATUS.md">Project status</a>
</p>

<p align="center">
  <img src="docs/images/overview.png" width="860" alt="VIceStation overview">
</p>

> [!IMPORTANT]
> **VIceStation is an independent, unofficial project.** It is not made, maintained or endorsed by the LARP City team.
> LARP City builds come only from the [official releases](https://github.com/larpcity/larp/releases), unmodified.
> Neither project ships any game files: you need your own copy of the game.

## What it does

- **Installs LARP City for you.** It detects your graphics card (NVIDIA, AMD or Intel Arc) and downloads the matching **FULL** build from the official releases into the folder you choose, showing the free and required space first.
- **Never installs anything unchecked.** The download is verified against the SHA-256 published by GitHub. After extracting, `BUILD.txt` has to confirm that it is a FULL build for the right vendor and that `larp.exe` was not changed. If anything fails, nothing is left in the folder.
- **Easy-to-find folder.** LARP always goes into `Larp AMD`, `Larp NVIDIA` or `Larp Intel Arc`, inside the folder you choose.
- **Updates itself without losing anything.** When a new LARP version comes out, VIceStation downloads it and installs it into the LARP folder you already have. You can turn this off, and **Change location** is one click away. The new version is validated before it replaces anything, and if the game is open, VIceStation waits for it to close. The current one is kept as `Larp AMD (v1.3.0 previous)`, and your saves (`data\`), `controls.ini` and options move along.
- **Already have LARP extracted?** Just select the folder: the checks are the same.
- **One-click play** with the Series X or Series S profile (recommended from your card's VRAM). The `options.ini` options (frame rate, streaming budget, FSR version on AMD) can be edited without opening the file.
- **Game settings without opening the game.** The F10 menu settings (DLSS/FSR upscaler, frame generation, Reflex, texture detail, resolution, motion blur, HUD and more) and the 81 advanced options are split into tabs:
  - Display, Graphics, Interface, System and Advanced;
  - the advanced options are grouped into Textures, Shadows, Lighting, Ray tracing, Water and World;
  - each setting has a button, a slider or a list, and every setting is translated;
  - search covers every tab, and a filter shows what you changed.

  Everything is written to LARP's `settings.ini` the same way F10 does. VIceStation asks before you leave with unsaved changes.
- **Recommended setup for your PC.** VIceStation looks at your graphics card, VRAM, RAM and screen, and suggests LARP settings with the reason for each one: upscaler, resolution, textures, Reflex, Series X/S profile and `stream_budget`. On cards with up to 12 GB it also suggests the advanced options that use the most video memory. You pick what to apply.
- **Imports and exports settings** in the same format as LARP's F10 → Export settings. Machine-specific paths and data are never included.
- **Troubleshooter.** If the game closes with an error, VIceStation reads the exit code and LARP's logs, tells you what happened and offers the fix from the official guide in one click. For example, on an NVIDIA card it sets the driver's shader heap in an administrator PowerShell (`larp.exe nv-profile --mb 1024` up to 10 GB of VRAM, `2048` above that). It also checks for these problems before you play.
- **Gets out of the way.** VIceStation minimizes when the game starts and comes back when it closes. While the game is open, a **Stop** button appears.
- **Controls.**
  - Keyboard or controller mode, and in-game button icons (Xbox, PlayStation or keyboard).
  - Mouse sensitivity, and the key for each action (click it, then press the key).
  - DualSense support, and a **controller test** that shows whether every button works.
- **In sync with F10.** What you change in the in-game F10 menu shows up in VIceStation right away, and what you change in VIceStation applies the next time the game starts.
- **A living overview.** The overview shows:
  - achievement progress and your latest achievements;
  - play time and number of sessions;
  - when the game last saved and your latest backup.

  The game save is encrypted, so VIceStation shows achievement progress instead of guessing a completion percentage.
- **Takes care of your saves.**
  - The Saves page lists the real saves of your installation (name, date, size), read straight from the LARP folder.
  - In Backups you can create copies with a note, restore with one click and choose where they are kept.
  - Before each session, VIceStation makes an automatic backup if your saves changed since the last one.
- **Imports and exports saves** as `.zip` (saves and storage together), from a backup or from a folder, always with a safety backup first. On a fresh install it creates the `data\7952987A\saves` folder.
- **Local achievements.** All 55 GTA VI achievements (1,000 G) with gamerscore, hidden secret ones and an animated notification when you unlock one.
  - Each achievement has its own icon, drawn for VIceStation, since the official images are not used.
  - Everything stays on your PC: nothing goes to the internet or to your Xbox account.
  - You can mark what you earned yourself. VIceStation also reads LARP's records (`play.log` and `achievements.txt`), so once a LARP version records the achievements the game reports, they unlock on their own (v1.3.0 does not record them yet). The first time, the game only reports a number, and you tell VIceStation once which achievement it is.
- **Safe restores.** Backups are checked by SHA-256, your current saves become a safety backup before they are replaced, and `saves\` and `storage\` always go together (copying only one of them makes the game start from scratch).
- **Shows what is going on:** whether the game is running, session length, LARP's `play.log` and VIceStation's own diagnostic log.
- **Color palettes.** Graphite, Vice City, Sunset and Leonida, each in a light and a dark version. They are colors inspired by the game's mood, with no artwork from the game.
- **14 languages**, including the names and descriptions of LARP's settings and controls, every error message and the achievement descriptions. Arabic uses a right-to-left layout.
- **Keeps itself up to date.** VIceStation checks the [releases of this repository](https://github.com/Nicknrss/VIceStation/releases) for new versions and shows what changed. One click on **Restart and update** downloads, installs and reopens it; if the game is open, it waits for the game to close. Nothing is downloaded or installed without that click.

<table>
  <tr>
    <td><img src="docs/images/game-settings.png" alt="Game settings"></td>
    <td><img src="docs/images/recommended.png" alt="Recommended setup"></td>
  </tr>
  <tr>
    <td align="center"><sub>Game settings: the F10 menu, in tabs</sub></td>
    <td align="center"><sub>Recommended setup for this PC, advanced options included</sub></td>
  </tr>
  <tr>
    <td><img src="docs/images/achievements.png" alt="Achievements"></td>
    <td><img src="docs/images/overview-sunset-light.png" alt="Sunset palette, light mode"></td>
  </tr>
  <tr>
    <td align="center"><sub>Local achievements with their own icons (sample data)</sub></td>
    <td align="center"><sub>Sunset palette in light mode (sample data)</sub></td>
  </tr>
  <tr>
    <td><img src="docs/images/onboarding-download.png" alt="Guided LARP City install"></td>
    <td><img src="docs/images/updates.png" alt="LARP City updates"></td>
  </tr>
  <tr>
    <td align="center"><sub>First setup: recommended build for your card and install folder</sub></td>
    <td align="center"><sub>Updates: installed and latest version, with release notes</sub></td>
  </tr>
  <tr>
    <td><img src="docs/images/troubleshoot.png" alt="Troubleshooter"></td>
    <td><img src="docs/images/controls.png" alt="Controls"></td>
  </tr>
  <tr>
    <td align="center"><sub>Troubleshooter: diagnosis from the logs, with fixes (sample data)</sub></td>
    <td align="center"><sub>Controls: mode, button icons, keys and controller test</sub></td>
  </tr>
  <tr>
    <td><img src="docs/images/saves.png" alt="Saves"></td>
    <td><img src="docs/images/backups.png" alt="Backups"></td>
  </tr>
  <tr>
    <td align="center"><sub>Saves read from the LARP folder (sample data)</sub></td>
    <td align="center"><sub>Backups: create, restore, folder and automatic backup</sub></td>
  </tr>
</table>

## Installing

1. Download `VIceStation-Setup.exe` from the [latest release](https://github.com/Nicknrss/VIceStation/releases/latest) and run it.
   The installer is not digitally signed yet, so Windows SmartScreen may ask you to confirm ("More info → Run anyway").
2. On first launch, the setup assistant asks for your language and for `Game_Scarlett_Master.exe` from your copy of the game. It then checks your system and offers to **Download and install** LARP City (or to select a folder where it already is).
3. Click **Play**. The first launch of each LARP version builds the shader cache and can take 30 to 60 minutes on the start screen.

**Requirements:** Windows 10 or 11 (64-bit) and a graphics card supported by LARP City. See LARP's requirements in the [official repository](https://github.com/larpcity/larp).

## Privacy and security

- No account, no telemetry. The app only goes online to query GitHub's public API (releases of LARP City and of VIceStation itself) and to download files from there.
- It does not modify game files or run commands that come from outside. It only runs the scripts and tools of the LARP build itself: `configure.ps1`, `launch.ps1`, `larp.exe nv-profile` and `zip-logs`.
  - The one exception is `bin\launch-vicestation.ps1`. It is a validated copy of `launch.ps1` without the line that keeps the icon choice from applying, and it is used only when you pick an icon style.
  - Anything that needs administrator rights goes through the Windows prompt, and only when you click.
- Saves are never deleted unless you ask: restoring a backup always keeps your current saves first. Settings and backups live in `%APPDATA%\vice-station` (the backup folder can be changed) and are kept across updates and uninstalls.

## Development

Electron + React + TypeScript, packaged with electron-builder (NSIS).

```powershell
npm install        # dependencies
npm run dev        # development with reload (Vite + tsc --watch + Electron)
npm start          # production build and open the app
npm test           # typecheck + build + tests (unit and end-to-end on real Electron)
npm run dist       # builds dist/VIceStation-Setup.exe
```

| Folder | Contents |
| --- | --- |
| `electron/` | Main process: settings, hardware detection, LARP (validation, download, install), saves and backups, game settings, troubleshooter, game launch, app updates |
| `src/` | React interface (setup assistant and dashboard) |
| `shared/` | Types and helpers used by both sides, including the list of F10 settings (`shared/larp/catalog.ts`, taken from LARP City v1.3.0) |
| `tests/` | Tests with `node:test` and Playwright driving Electron, with a local server standing in for the GitHub API |

Publishing a version: see [docs/RELEASING.md](docs/RELEASING.md).

## Credits and license

- [LARP City](https://github.com/larpcity/larp), by the LarpCity team: the compatibility layer that makes all of this work. VIceStation only downloads, validates and starts the official builds.
- VIceStation is released under the [GPL-3.0](LICENSE), the same license as LARP City.

Trademarks and game names mentioned here belong to their respective owners. This project is not affiliated with them.
