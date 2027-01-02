<div align="center">

<img src="assets/icon-256.png" width="112" alt="VIceStation icon">

# VIceStation

**The GTA 6 hub for your PC**

Ten ports, a full 100% guide, mods, multiplayer servers and your saves, in one app.<br>
It picks what runs best on your graphics card, sets it up and starts the game.

[![Download for Windows](https://img.shields.io/badge/Download-Windows%20setup-ff4fa3?style=for-the-badge)](../../releases/latest)
[![Version 4.0](https://img.shields.io/badge/What's%20new-4.0-8a45c4?style=for-the-badge)](CHANGELOG.md)
[![14 languages](https://img.shields.io/badge/Languages-14-3b5be0?style=for-the-badge)](#looks-and-languages)
[![License GPL-3.0](https://img.shields.io/badge/License-GPL--3.0-ff9a4d?style=for-the-badge)](LICENSE)

<img src="docs/images/overview.jpg" width="100%" alt="VIceStation overview: the Play button, the installed ports and the engine in use over the GTA 6 artwork">

<sub>Made by <b><a href="https://github.com/Nicknrss">Nicknrss</a></b></sub>

[Ports](#ports) · [VIce Codex](#vice-codex) · [Mods](#mods) · [Servers](#servers) · [Big Picture](#controller-and-big-picture) · [Install](#install) · [FAQ](#faq)

</div>

> A fan project. Not made or endorsed by the authors of the ports, Rockstar Games, Take-Two or Microsoft. It includes no game files: **you need your own copy of the game.**

**Enjoying it? [Give VIceStation a star](https://github.com/Nicknrss/VIceStation).** It helps more people find it.

## Ports

VIceStation installs, checks, updates, sets up and starts ten ports. Keep several side by side, each in its own folder, and switch in one click: your newest save comes along.

<img src="docs/images/updates.jpg" width="100%" alt="Updates: the port in use, VIceStation and VIce Codex with their versions, and the list of installed ports">

| Port | Engines | Graphics cards |
|---|---|---|
| [LARP City](https://git.larpcity.xyz/larpcity/larp) | Legacy | Radeon, RTX, Intel Arc |
| [Vodka Continued](https://git.gtahub.st/ClemEsBot1/vodka-continued) for NVIDIA and for AMD | Native and Legacy | RTX, Radeon (experimental) |
| [Clancy](https://github.com/ka1qux/clancy-larp) | Native and Legacy | Radeon, RTX, GTX 16, Intel Arc |
| [VIctory Bogdy](https://victorybogdy.xyz/git/victory-bogdy/victory-bogdy) | Native and Legacy | Any supported card (Native: Radeon and NVIDIA) |
| [LARP More Better](https://github.com/larp-more-better/larp-more-better) | Native and Legacy | Radeon, RTX, Intel Arc |
| [Suspect](https://github.com/DKSus17/Suspect) | Native and Legacy | Native: any supported card. Legacy: NVIDIA |
| [Tequila](https://github.com/recompdev/tequila) | Native and Legacy | Radeon, RTX, Intel Arc |
| [Mandy](https://github.com/MandyFR/mandy) | Native and Legacy | DirectX 12 Ultimate cards |
| [Darner](https://git.gtahub.st/TrustNo1/Darner) | Native | DirectX 12 Ultimate cards |

**Have a build that isn't on any download page?** Choose **Import build** and pick the `.zip`, `.7z` or `.rar` file, or its folder. VIceStation recognizes the port and sets it up next to the others. You can also choose the folder it goes to. This is also how you add CNF, a native port with no releases page; your saves and mods move to it by themselves.

**Legacy** is the compatibility mode, and the most tested one. **Native** is newer and turns the game's data into PC files. VIceStation marks the recommended engine for your card, blocks what your PC can't run and says why.

### Which port for my card?

You don't have to choose: VIceStation detects your card and lists the ports in order. For Radeon and RTX, the order comes from player tests on [PortWatch](https://portwatch-vi.xyz) (data from December 31, 2026), looked up for your exact card.

| Your card | Start with | Also good |
|---|---|---|
| **AMD Radeon** (RX 6000 or newer) | Clancy, or Vodka Continued on the RX 9070 XT | VIctory Bogdy, Suspect |
| **NVIDIA RTX** (20 series or newer) | Darner, LARP More Better or Vodka Continued: nearly tied | Suspect, Tequila |
| **NVIDIA GTX 16** | Clancy | VIctory Bogdy, Suspect |
| **Intel Arc** | LARP City | LARP More Better, Clancy |

GTX 16 and Intel Arc have too few tests, so those two follow each author's stated support. Older cards (GTX 10, RX 5000, RX 400/500, Vega) and most integrated graphics lack DirectX 12 Ultimate, and no port supports them.

<table>
<tr>
<td width="50%"><img src="docs/images/ports.jpg" alt="Choosing which port to install"><br><b>What to expect, before you install.</b> An FPS range for your card, a compatibility score and the disk space each port needs. After you play, the FPS measured on your PC takes its place beside it.</td>
<td width="50%"><img src="docs/images/my-game.jpg" alt="My game with quick settings"><br><b>No need for the port's launcher.</b> Ray tracing, upscaler, frame generation, resolution and engine, written straight to the port.</td>
</tr>
<tr>
<td><img src="docs/images/game-settings.jpg" alt="Game settings"><br><b>Every setting of each port</b>, with search, presets and a description of each one.</td>
<td><img src="docs/images/troubleshoot.jpg" alt="Get this PC ready and the Troubleshooter"><br><b>Get this PC ready</b> puts graphics, shaders, Windows and the best port in one place, all optional. Below it, the Troubleshooter explains crashes and fixes them.</td>
</tr>
</table>

**Shaders come before the game.** In Vodka Continued, Tequila and Clancy Native, VIceStation prepares them on its own screen, with percentage and time left. The game opens only when they are ready.

## VIce Codex

The whole [VIce Codex](https://github.com/Nicknrss/vice-codex) runs inside VIceStation, **ticked by your own save**: the 100% guide, missions, secrets, codes, weapons, cars, animals, shops and all 55 achievements. In English and Portuguese.

<img src="docs/images/codex.jpg" width="100%" alt="The VIce Codex cover: 100% guide, achievements, map and missions">

<table>
<tr>
<td width="50%"><img src="docs/images/codex-guides.jpg" alt="Guides page of the VIce Codex cover"><br><b>Guides</b> for missions, secrets, codes, characters, money, shops and more.</td>
<td width="50%"><img src="docs/images/codex-weapons.jpg" alt="Weapons, cars and more"><br><b>Weapons and cars</b>, with where to get each one.</td>
</tr>
<tr>
<td colspan="2"><img src="docs/images/codex-map.jpg" alt="Leonida map"><br><b>A map with more than 11,000 places.</b> Show only what you are looking for and mark what you found. Open it on another monitor, in a small window over the game or on your phone.</td>
</tr>
</table>

- **Achievements unlock on their own**, in every port, from what the game records in your save. A notice appears over the game with the achievement's own picture. Select it to see how to get it.
- **On your phone:** turn on the phone screen in the VIce Codex tab and scan the QR code on the same Wi-Fi. What you mark on one shows up on the other.
- It updates from its own GitHub, from **Updates** or from its tab.

## Mods

<img src="docs/images/mods.jpg" width="100%" alt="Mods tab with community mods, pictures and categories">

- **The community catalogue** from [PortWatch](https://portwatch-vi.xyz), with pictures, categories and the ports each mod was tested on. Those with a ready package install and uninstall in one click.
- **Import your own:** drop a file, a folder or a package and VIceStation puts it where it belongs.
- **Update** one or all of them, keeping your settings.
- **Switch ports and your mods come along**, with a notice on those not yet tested there.
- **[VIceTubeRadio](https://github.com/Nicknrss/VIceTubeRadio)**, YouTube Music as a station on the car radio, is one click away. [VISE](https://github.com/letilav0/VISE), the script loader many mods need, comes along when required.

<table>
<tr>
<td width="50%"><img src="docs/images/vicemenu.jpg" alt="VIceMenu tab"></td>
<td width="50%"><b><a href="https://github.com/Nicknrss/VIceMenu">VIceMenu</a>, our own in-game menu.</b> The same in every port, with one shortcut on the controller: player, honor, weapons, vehicles, characters, teleport, world and radio, with search and favorites. Story mode only. VIceStation also adds <b>Quit game</b> to the pause menu, which closes the game with the controller.</td>
</tr>
</table>

## Servers

<img src="docs/images/servers.jpg" width="100%" alt="Servers tab listing multiplayer servers with players online">

See who is playing multiplayer right now and join from there. Or **open your own server**: VIceStation downloads the open source [VI:MP](https://vimp.app) server, runs it on your PC and shows the address to share, with a short guide.

## Controller and Big Picture

<img src="docs/images/big-picture.jpg" width="100%" alt="Big Picture, the full-screen layout for the TV">

The whole app works with a controller, VIce Codex included. Choose once to hide the mouse or play with the controller only, and VIceStation sets it on every port that supports it. **Big Picture** is the full-screen layout for the TV, and it opens with shotgun blasts.

<table>
<tr>
<td width="50%"><img src="docs/images/big-codex.jpg" alt="VIce Codex in Big Picture"><br><b>VIce Codex on the TV</b>, with guides, search and the map on the controller.</td>
<td width="50%"><img src="docs/images/controls.jpg" alt="Controller test drawing a DualSense"><br><b>A controller test that draws yours:</b> Xbox, DualSense, DualShock 4 or Switch Pro.</td>
</tr>
</table>

## Looks and languages

<table>
<tr>
<td width="50%"><img src="docs/images/overview-light.jpg" alt="Overview in the light Sunset theme"></td>
<td width="50%"><img src="docs/images/colors.jpg" alt="Appearance settings with six palettes"></td>
</tr>
</table>

Six palettes, each in light and dark, and the menu on top or on the side. In English, Português, Español, Français, Deutsch, Italiano, 日本語, 简体中文, 한국어, Русский, Polski, Türkçe, Nederlands and العربية.

## Safe saves

Your saves are backed up before you play and before anything replaces or removes them, grouped by the port version that made them. Restore in one click, checked by SHA-256.

## Install

1. Download **`VIceStation-Setup.exe`** from [Releases](../../releases/latest) and run it. It is not code-signed yet, so Windows may ask you to confirm (*More info → Run anyway*).
2. Follow the assistant: choose the language, point to `Game_Scarlett_Master.exe` in your copy of the game and let VIceStation download a port, or pick a folder where you already have one.
3. Press **Play**. The first start of each port version prepares the shaders and can take 30 to 60 minutes. After that it starts quickly.

**You need** Windows 10 or 11 (64-bit) and one of the cards in the [table above](#which-port-for-my-card).

**Updating from an older version?** VIceStation finds the new one by itself and asks before installing. Your settings, saves and ports stay where they are.

## Privacy and safety

- **No account and no telemetry.** VIceStation goes online for public pages and downloads: the ports, itself, VIce Codex, VIceMenu, mods, the server list and the pictures. Components from Microsoft, AMD or NVIDIA come from their official sources.
- **Checked downloads.** Packages are compared with the SHA-256 published with the release. If something does not match, nothing is installed.
- **It doesn't modify the game's files.** It writes only to the port's folder and settings. The menu, mods and edition packs are optional files placed beside the port.
- **Your saves are never deleted unless you ask.** Restoring a backup always keeps your current saves first.
- **Report a problem** opens the GitHub form filled in, with your user name, email and IP taken out. Nothing is sent until you submit it.
- **The phone screen** is off until you turn it on. It listens only on your local network and needs the key inside the QR code.
- Anything that needs administrator rights goes through the Windows prompt, after you click.

## FAQ

<details>
<summary><b>The game closes by itself. What do I do?</b></summary>

Open the **Troubleshooter**, choose *The game closes by itself* and start with the first button: it puts ray tracing on the lightest level the port allows. Play again, and if it still closes, follow the list.
</details>

<details>
<summary><b>Will it reach 60 FPS on my PC?</b></summary>

That depends on the card. VIceStation aims for 60 on screen (30 rendered plus 2x frame generation) and learns from each session, but can't promise a number.
</details>

<details>
<summary><b>Can I turn ray tracing off in every port?</b></summary>

Every port has the control in **My game → Quick settings**. VIctory Bogdy has a real *Off* (on recent Radeon cards it uses the lowest preset instead, as its author does, because a full off can hang the card). The other ports have no full off, so VIceStation uses their lowest level and calls it *Minimum*.
</details>

<details>
<summary><b>Native or Legacy?</b></summary>

Start with the one VIceStation marks as recommended. The first start of Native takes longer and needs more disk space. You can switch at any time next to **Play** or in **My game**, and your saves follow. For VIctory Bogdy, Native covers V3.2 DELUXE, V3.3 and newer (Radeon RX 6000 or newer) and the NVIDIA edition (GTX 16 and RTX); it needs Windows 11, about 12 GB free and Resizable BAR on in the BIOS.
</details>

<details>
<summary><b>Where did Map and Achievements go?</b></summary>

Into the **VIce Codex** tab, which does more with both. What you had marked on the map comes along, and achievements are at the front of its cover.
</details>

<details>
<summary><b>What happened to VODKA, and where does Vodka Continued come from?</b></summary>

VODKA's developer stopped the project. VIceStation uses its successor, [Vodka Continued](https://git.gtahub.st/ClemEsBot1/vodka-continued). If you still have VODKA, it opens, and Updates replaces it in the same folder, keeping your saves, settings and shader cache.

It comes only from git.gtahub.st/ClemEsBot1/vodka-continued, with codefloe.com/ClemEsBot1/vodka-continued as the backup, checked against the published SHA-256. **`vodkacontinued[.]com` is a fake site that spreads malware**, according to the project itself: don't download anything from it.
</details>

<details>
<summary><b>I bought Ultimate or Vintage Vice City on Xbox, but the bonuses don't show up.</b></summary>

Turn on the packs you bought in **My game → Editions bought on Xbox**. Only turn on what you own.
</details>

<details>
<summary><b>Can I use VIceMenu online?</b></summary>

No. It is for story mode only. If you play as someone else, go back to Jason or Lucia before you save.
</details>

<details>
<summary><b>My antivirus removed a file.</b></summary>

Some antivirus programs distrust game plugins. Restore `VIceMenu.asi` or `ViceHook.dll` from quarantine, or reinstall VIceStation. Everything else works without the menu.
</details>

<details>
<summary><b>Where are my settings and backups?</b></summary>

In `%APPDATA%\vice-station`. You can choose another folder for the backups. They are kept across updates and uninstalls.
</details>

## For developers

```powershell
npm install        # dependencies
npm run dev        # development with reload
npm test           # typecheck, build and all tests, on real Electron
npm run dist       # builds dist/VIceStation-Setup.exe
```

Electron, React, TypeScript and Vite. GitHub Actions runs the tests on Windows. How to publish a version: [docs/RELEASING.md](docs/RELEASING.md).

<details>
<summary><b>Where each part lives</b></summary>

| Part | File |
|---|---|
| Releases of each port | `electron/larp-releases.ts` |
| Install, update and go back | `electron/larp-install.ts`, `electron/larp-backups.ts`, `electron/installed-ports.ts` |
| Starting each port | `electron/launcher.ts`, and `clancy.ts`, `bogdy.ts`, `lmb.ts`, `suspect.ts`, `tequila.ts`, `mandy.ts`, `darner.ts` beside it |
| Native and Legacy | `shared/render-mode.ts`, `electron/render-modes.ts` |
| Shaders before the game | `electron/shader-prep.ts` |
| Settings of each port | `shared/larp/port-settings.ts`, `electron/game-settings.ts` |
| Best port and expected FPS | `shared/gpu.ts`, `shared/fps-estimate.ts`, `shared/portwatch-data.ts` |
| Recommended setup and auto-tuning | `electron/recommend.ts`, `electron/auto-tune.ts` |
| Troubleshooter | `electron/diagnose.ts`, `electron/symptoms.ts`, `electron/pc-checks.ts` |
| Achievements | `electron/achievement-watch.ts`, `electron/save-awards.ts` |
| VIce Codex tab | `electron/codex-main.ts`, `electron/codex-update.ts`, `src/codex/`, `codex/engine/` |
| Mods, VISE and servers | `electron/mods.ts`, `electron/vise.ts`, `electron/servers.ts` |
| VIceMenu | `electron/vicemenu.ts`, `electron/vicemenu-update.ts` |
| Quit game in the pause menu | `native/viceexit`, `electron/exit-row.ts` |
| Interface | `src/` |
</details>

## From the same author

Each one also works on its own.

| | |
|---|---|
| **[VIce Codex](https://github.com/Nicknrss/vice-codex)** | The 100% guide that reads your save. |
| **[VIceMenu](https://github.com/Nicknrss/VIceMenu)** | The in-game menu for story mode. |
| **[VIceTubeRadio](https://github.com/Nicknrss/VIceTubeRadio)** | YouTube Music as a station on the game's radio, with your phone as the remote. |

## Credits and license

Made by **[Nicknrss](https://github.com/Nicknrss)**. [GPL-3.0](LICENSE).

- **Ports:** [LARP City](https://git.larpcity.xyz/larpcity/larp) by the LarpCity team, [Vodka Continued](https://git.gtahub.st/ClemEsBot1/vodka-continued) by ClemEsBot1 (which carries on skuza's VODKA), [Clancy](https://github.com/ka1qux/clancy-larp) by ka1qux, [VIctory Bogdy](https://victorybogdy.xyz/git/victory-bogdy/victory-bogdy) by ByBogdy, [LARP More Better](https://github.com/larp-more-better/larp-more-better) by its team, [Suspect](https://github.com/DKSus17/Suspect) by DKSus17, [Tequila](https://github.com/recompdev/tequila) by recompdev, [Mandy](https://github.com/MandyFR/mandy) by MandyFR and [Darner](https://git.gtahub.st/TrustNo1/Darner) by TrustNo1. VIceStation downloads their official packages without changing them.
- **FPS data, mods catalogue and server list:** [PortWatch](https://portwatch-vi.xyz) and its players.
- **[VIce Codex](https://github.com/Nicknrss/vice-codex)** (GPL-3.0), shipped in `assets/codex`. **Map:** tiles and landmarks © [GTADB.ORG](https://map.gtadb.org) and contributors; collectibles, activities, services and regions from the [Open GTA 6 Map](https://github.com/fbritoferreira/gta6), © fbritoferreira and contributors, both [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), stitched and converted for VIce Codex ([details](assets/codex/app/web/map/LICENSE.txt)).
- **[VIceMenu](https://github.com/Nicknrss/VIceMenu)** (GPL-3.0), a plugin for [ViceHook](https://github.com/0x000NULL/vicehook) by 0x000NULL (MIT). Teleport and honor are adapted from [Bogdy Menu](https://github.com/ByBogdy/bogdy-menu) by ByBogdy, based on [Kerosene](https://github.com/ACDevkit/Kerosene) by ACDevkit (MIT). All licenses ship in `assets/vicemenu/VIceMenu/licenses`; the ViceHook used with CNF has its own in `assets/vicehook`.
- **[VIceTubeRadio](https://github.com/Nicknrss/VIceTubeRadio)** (MIT), based on GTA VI Spotify Radio by c4k3ss, downloaded from its releases.
- **Script loader:** [VISE](https://github.com/letilav0/VISE) by letilav0 (MIT), downloaded when a mod needs it. **Your own server:** [VI:MP](https://vimp.app) (GPL-3.0), downloaded when you open one.
- **Pictures:** game artwork, screenshots and achievement pictures © Rockstar Games. The app downloads them from [gta.wiki](https://gta.wiki) or reads them from your copy of the game; they are not included in the installer.
- **Achievements from the save:** code ported from Makita Launcher and Save Garage (GPL-3.0), with research by SumoNoir.
- **Edition packs:** [UE + VCC Otter Larp Unlocker](https://github.com/Cupears/ue-vcc-otter-larp-unlocker) by Cupears.
- **Lettering and icons:** [Outfit](https://github.com/Outfitio/Outfit-Fonts) (SIL Open Font License 1.1) and [Lucide](https://lucide.dev) (ISC).

Trademarks and game names belong to their owners.
