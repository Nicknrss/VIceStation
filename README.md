<div align="center">

<img src="assets/icon-256.png" width="96" alt="VIceStation">

# VIceStation

**One app to install, tune and play the PC ports of the game.**
It picks the port and build that fit your graphics card, starts the game, puts every setting in plain menus, explains crashes with one-click fixes, keeps your saves safe and brings the whole Leonida map, on your PC, your phone or the TV.

[![Download for Windows](https://img.shields.io/badge/Windows-Download%20setup.exe-7a3fc8?style=for-the-badge&logo=windows)](../../releases/latest)
[![Changelog](https://img.shields.io/badge/What's%20new-3.6-d4a64a?style=for-the-badge)](CHANGELOG.md)
[![14 languages](https://img.shields.io/badge/Languages-14-3d6b78?style=for-the-badge&logo=googletranslate&logoColor=white)](#highlights)

<img src="docs/images/overview.png" width="860" alt="VIceStation: overview">

<sub>made by <b>NickNrss</b></sub>

</div>

> A fan project. Not made or endorsed by the authors of the ports, Rockstar Games, Take-Two or Microsoft. It includes no game files: you need your own copy of the game.

## Which port for my card?

VIceStation detects your graphics card and marks the port that suits it. You can switch at any time, and your saves come along.

| Your card | Start with | Alternative |
|---|---|---|
| **AMD Radeon** (RX 6000 or newer) | [VIctory Bogdy](https://victorybogdy.xyz/git/victory-bogdy/victory-bogdy): built for and tested on Radeon | [LARP City](https://git.larpcity.xyz/larpcity/larp), which has its own AMD build, or [Vodka Continued AMD](https://git.gtahub.st/ClemEsBot1/vodka-continued) (experimental) |
| **NVIDIA RTX** (20 series or newer) | [Vodka Continued Nvidia](https://git.gtahub.st/ClemEsBot1/vodka-continued): made for RTX | [LARP More Better](https://github.com/larp-more-better/larp-more-better): many RTX options |
| **NVIDIA GTX 16** | [Clancy](https://github.com/ka1qux/clancy-larp): the only one that accepts this series | none |
| **Intel Arc** | [LARP City](https://git.larpcity.xyz/larpcity/larp): the only one with its own Arc build | LARP More Better, Clancy |

This follows the card each port was made for. It is not an FPS measurement: if one runs badly on your PC, try another. Older cards (GTX 10, RX 5000, RX 400/500, Vega) and most integrated graphics lack DirectX 12 Ultimate and are not supported by any port.

## Highlights

| | |
|---|---|
| **Six ports, one app** | LARP City, Vodka Continued Nvidia, Vodka Continued AMD, Clancy, VIctory Bogdy and LARP More Better. VIceStation installs, checks, updates and starts them, and names the one you are using. |
| **Quick settings** | Ray tracing, upscaler, frame generation, resolution and window mode in **My game**, written straight to the port. No need to open the port's own launcher. |
| **Every setting of each port** | **Game settings** lists what the installed port really has, in tabs, with search, presets and a translated description for each option. |
| **Aims for 60 FPS** | A suggested setup for your card, which learns from the frame rate of your sessions. It can also adjust itself after each one, with **Undo**. |
| **Troubleshooter** | Pick what is happening (*closes by itself*, *doesn't start*, *slow*, *picture looks wrong*) or let it read the last crash. It tells you what to do first and does it with one click. |
| **VIceMenu** | The same story mode menu in every port, with one controller shortcut. No injector. |
| **Leonida map** | 9,700+ collectibles, activities and places with your progress, on the PC, a second monitor or your phone. |
| **Achievements** | All 55, unlocked on their own from what the game records in your save, in every port, with a notice over the game. |
| **Safe saves** | Automatic backup before you play, restore in one click, checked by SHA-256. |
| **Controller and Big Picture** | Use the whole app with a controller, or a full-screen console layout for the TV. |
| **14 languages** | English, Português, Español, Français, Deutsch, Italiano, 日本語, 简体中文, 한국어, Русский, Polski, Türkçe, Nederlands and العربية. Six palettes, in light and dark. |

## Screens

<table>
<tr>
<td width="50%"><img src="docs/images/updates.png" alt="Updates"><br><sub><b>Updates</b>: every port your card runs, the best one marked, each with its version and date.</sub></td>
<td width="50%"><img src="docs/images/my-game.png" alt="My game"><br><sub><b>My game</b>: ray tracing and the main settings of the installed port, without its launcher.</sub></td>
</tr>
<tr>
<td><img src="docs/images/troubleshoot.png" alt="Troubleshooter"><br><sub><b>Troubleshooter</b>: what happened, what to do first and what to try next (sample crash).</sub></td>
<td><img src="docs/images/symptoms.png" alt="Fixes by symptom"><br><sub><b>What is happening?</b>: fixes by symptom, from the lightest to the heaviest.</sub></td>
</tr>
<tr>
<td><img src="docs/images/game-settings.png" alt="Game settings"><br><sub><b>Game settings</b>: every option of the port, with a recommended setup.</sub></td>
<td><img src="docs/images/vicemenu.png" alt="VIceMenu"><br><sub><b>VIceMenu</b>: one in-game menu and one shortcut for every port.</sub></td>
</tr>
<tr>
<td><img src="docs/images/map.png" alt="Leonida map"><br><sub><b>Leonida map</b>: show only what you are looking for and mark what you found.</sub></td>
<td><img src="docs/images/big-picture.png" alt="Big Picture"><br><sub><b>Big Picture</b>: a console-style layout for the TV.</sub></td>
</tr>
</table>

## Install

1. Download **`VIceStation-Setup.exe`** from [Releases](../../releases/latest) and run it. It is not code-signed yet, so Windows may ask you to confirm (*More info → Run anyway*).
2. Follow the assistant: choose the language, point to `Game_Scarlett_Master.exe` in your copy of the game and let VIceStation download the port, or pick a folder where you already have one.
3. Press **Play**. The first start of each port version prepares the shaders and can take 30 to 60 minutes. After that it starts quickly.

You need Windows 10 or 11 (64-bit) and one of the cards in the [table above](#which-port-for-my-card).

## Automatic updates

- **The port:** when a new version comes out, VIceStation asks before updating, or updates on its own if you prefer. Saves, controls and settings move along, and the previous version stays available to go back to.
- **VIceStation:** it updates itself too, always asking first.
- **Checked downloads:** every package is compared with the SHA-256 published with the release. If something does not match, nothing is installed.

## On your phone

Open the address shown in the **Map** tab, or scan its QR code, in the browser of a phone on the same Wi-Fi. What you mark on the phone shows up on the PC right away, and the other way around.

## Privacy and safety

- **No account and no telemetry.** VIceStation goes online to read the public release pages of the ports and its own, and to download from there. Some ports also need components from Microsoft, AMD or NVIDIA, which are downloaded from their official sources and checked.
- **It doesn't modify the game's files.** It writes only to the port's folder and settings. The menu and the edition packs are optional files placed beside the port.
- **Your saves are never deleted unless you ask.** Restoring a backup always keeps your current saves first.
- **The phone screen** listens only on your local network and has no password: anyone on the same Wi-Fi who knows the address can see the map and mark items, nothing else. You can turn it off in the Map tab.
- Anything that needs administrator rights goes through the Windows prompt, after you click.

## FAQ

**The game closes by itself. What do I do?** Open the **Troubleshooter**, choose *The game closes by itself* and start with the first button: it puts ray tracing on the lightest level the port allows. Play again, and if it still closes, follow the list.

**Can I turn ray tracing off in every port?** Every port has the control in **My game → Quick settings**. VIctory Bogdy has a real *Off* (on recent Radeon cards it uses the lowest preset instead, as its author does, because a full off can hang the card). The other ports have no full off, so VIceStation uses their lowest level and calls it *Minimum*.

**What is VIctory Bogdy V3.2 DELUXE?** A test version by the same author with its own engine, only for AMD Radeon RX 6000 or newer. VIceStation recognises your card and, if it qualifies, offers DELUXE in **Updates**. It needs Resizable BAR on in the BIOS, Windows 11 and about 12 GB free, and the first start prepares the graphics for about 25 minutes. Your saves are kept, and you can go back to the regular version from the history. The author has not tested it on RX 6000 and 7000 cards or on cards with 8 GB.

**What happened to VODKA?** Its developer stopped the project. Since 3.7.0 VIceStation uses its successor, [Vodka Continued](https://git.gtahub.st/ClemEsBot1/vodka-continued), for both NVIDIA RTX and AMD Radeon (one package; Radeon support is experimental, RX 6000 or newer). If you already have VODKA, it still opens, and Updates replaces it with Vodka Continued in the same folder, keeping your saves, settings and shader cache.

**Where does Vodka Continued come from?** Only from git.gtahub.st/ClemEsBot1/vodka-continued, with codefloe.com/ClemEsBot1/vodka-continued as the backup, checked against the published SHA-256. **`vodkacontinued[.]com` is a fake site that spreads malware**, according to the project itself: don't download anything from it.

**Does it include the game?** No. You need your own copy.

**I bought Ultimate or Vintage Vice City on Xbox, but the bonuses don't show up.** Turn on the packs you bought in **My game → Editions bought on Xbox**. Only turn on what you own.

**Will it reach 60 FPS on my PC?** That depends on the card. VIceStation aims for 60 on screen (30 rendered plus 2x frame generation) and learns from each session, but can't promise a number.

**Can I use VIceMenu online?** No. It is for story mode only.

**My antivirus removed a file.** Some antivirus programs distrust game plugins. Restore `VIceMenu.asi` or `ViceHook.dll` from quarantine, or reinstall VIceStation. Everything else works without the menu.

**Where are my settings and backups?** In `%APPDATA%\vice-station`. You can choose another folder for the backups. They are kept across updates and uninstalls.

## From the same author

Each one works on its own.

| | |
|---|---|
| **[VIceMenu](https://github.com/Nicknrss/VIceMenu)** | The in-game menu for story mode. |
| **[VIceTubeRadio](https://github.com/Nicknrss/VIceTubeRadio)** | YouTube Music as a station on the game's radio, with your phone as the remote. Early version, not part of VIceStation yet. |
| **[VIce Codex](https://github.com/Nicknrss/vice-codex)** | The 100% guide that reads your save. In development. |

## How it works

| Part | File |
|---|---|
| Releases of each port | `electron/larp-releases.ts` |
| Install, update and go back | `electron/larp-install.ts`, `electron/larp-backups.ts` |
| Starting each port | `electron/launcher.ts`, `electron/clancy.ts`, `electron/bogdy.ts`, `electron/lmb.ts` |
| Settings of each port | `shared/larp/port-settings.ts`, `electron/game-settings.ts` |
| Ray tracing levels | `shared/raytracing.ts` |
| Best port for the card | `shared/gpu.ts` |
| Recommended setup and auto-tuning | `electron/recommend.ts`, `electron/auto-tune.ts` |
| Troubleshooter | `electron/diagnose.ts`, `electron/symptoms.ts`, `electron/log-scan.ts` |
| Achievements | `electron/achievement-watch.ts`, `electron/save-awards.ts` |
| VIceMenu | `electron/vicemenu.ts`, `native/vicemenu/` |
| Map and phone screen | `shared/map.ts`, `assets/map/` |
| Interface | `src/` |

## Development and tests

```powershell
npm install        # dependencies
npm run dev        # development with reload
npm test           # typecheck, build and all tests, on real Electron
npm run dist       # builds dist/VIceStation-Setup.exe
```

GitHub Actions runs the tests on Windows. How to publish a version: [docs/RELEASING.md](docs/RELEASING.md).

## Credits and license

Made by **[NickNrss](https://github.com/Nicknrss)**. [GPL-3.0](LICENSE).

- **Ports:** [LARP City](https://git.larpcity.xyz/larpcity/larp) by the LarpCity team, [Vodka Continued](https://git.gtahub.st/ClemEsBot1/vodka-continued) by ClemEsBot1 (which carries on skuza's VODKA), [Clancy](https://github.com/ka1qux/clancy-larp) by ka1qux, [VIctory Bogdy](https://victorybogdy.xyz/git/victory-bogdy/victory-bogdy) by ByBogdy and [LARP More Better](https://github.com/larp-more-better/larp-more-better) by its team. VIceStation downloads their official packages without changing them.
- **Map:** tiles and landmarks © [GTADB.ORG](https://map.gtadb.org) and contributors; collectibles, activities, services and regions from the [Open GTA 6 Map](https://github.com/fbritoferreira/gta6), © fbritoferreira and contributors, both [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), stitched and converted by VIceStation ([details](assets/map/LICENSE.txt)). Icons by [Lucide](https://lucide.dev) (ISC).
- **VIceMenu:** a modified build of [bogdy-menu](https://github.com/ByBogdy/bogdy-menu) by ByBogdy, based on Kerosene, on [ViceHook](https://github.com/0x000NULL/vicehook) by 0x000NULL (MIT). Licenses ship in `assets/vicemenu/VIceMenu/licenses`.
- **Achievements from the save:** code ported from Makita Launcher and Save Garage (GPL-3.0), with research by SumoNoir.
- **Edition packs:** [UE + VCC Otter Larp Unlocker](https://github.com/Cupears/ue-vcc-otter-larp-unlocker) by Cupears.

Trademarks and game names belong to their owners.
