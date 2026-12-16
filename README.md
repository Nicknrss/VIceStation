<p align="center">
  <img src="assets/icon-256.png" width="104" alt="VIceStation">
</p>

<h1 align="center">VIceStation</h1>

<p align="center"><sub>Made by <a href="https://github.com/Nicknrss">Nicknrss</a></sub></p>

<p align="center">
  <b>Install, tune and play <a href="https://git.larpcity.xyz/larpcity/larp">LARP City</a> (plus <a href="https://github.com/skuza-oss/vodka">VODKA</a>, Vodka AMD, <a href="https://github.com/ka1qux/clancy-larp">Clancy</a> and <a href="https://git.gtahub.st/ByBogdy/victory-bogdy">VIctory Bogdy</a>) on Windows, from one app.</b><br>
  The right build for your graphics card, a 60 FPS setup, safe saves, the whole Leonida map, a mod menu and a console-style mode for the couch.
</p>

<p align="center">
  <a href="https://github.com/Nicknrss/VIceStation/releases/latest"><b>⬇ Download for Windows</b></a> ·
  <a href="#whats-new-in-26">What's new</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="#faq">FAQ</a>
</p>

<p align="center">
  <img src="docs/images/overview-xbox.png" width="880" alt="VIceStation">
</p>

> [!IMPORTANT]
> **VIceStation is an independent, unofficial project.** It is not made, maintained or endorsed by the LARP City team, Rockstar Games, Take-Two or Microsoft.
> It downloads LARP City from its [official releases](https://git.larpcity.xyz/larpcity/larp/releases) (and VODKA from [its releases](https://github.com/skuza-oss/vodka/releases)) without changing them, and it ships no game files: you need your own copy of the game.

---

## Contents

- [What is VIceStation?](#what-is-vicestation)
- [What's new in 2.6](#whats-new-in-26)
- [Get started](#get-started)
- [Install and update LARP City](#install-and-update-larp-city)
- [Aim for 60 FPS](#aim-for-60-fps)
- [The Leonida map](#the-leonida-map)
- [VIceMenu, the mod menu](#vicemenu-the-mod-menu)
- [Play with a controller and Big Picture](#play-with-a-controller-and-big-picture)
- [Game settings and controls](#game-settings-and-controls)
- [Saves and backups](#saves-and-backups)
- [Achievements](#achievements)
- [When something goes wrong](#when-something-goes-wrong)
- [Make it yours](#make-it-yours)
- [FAQ](#faq)
- [Privacy and security](#privacy-and-security)
- [For developers](#for-developers)
- [Credits and license](#credits-and-license)

## What is VIceStation?

[LARP City](https://git.larpcity.xyz/larpcity/larp) is an open-source compatibility layer that runs the Xbox Series version of the game on a Windows PC. On its own it is a zip file with command-line scripts, text settings files, a separate build for each graphics card vendor, a new version every few days and a list of error codes to look up when the game closes.

**VIceStation turns all of that into one app with buttons:**

| | |
| --- | --- |
| 📦 **Installs and updates LARP City** | Detects your graphics card, downloads the matching official build, checks it, asks before each update and keeps a backup so you can go back. It also offers [VODKA](https://github.com/skuza-oss/vodka) on NVIDIA RTX, Vodka AMD on Radeon, and [Clancy](https://github.com/ka1qux/clancy-larp) and [VIctory Bogdy](https://git.gtahub.st/ByBogdy/victory-bogdy) on any DirectX 12 Ultimate card. |
| ▶️ **Starts the game** | One **Play** button, Series X or Series S profile, on the monitor you choose, with **Stop** while it runs. |
| 🎯 **Aims for 60 FPS** | A setup built for your card that learns from the frame rate of your sessions. |
| 🗺️ **The whole Leonida map** | 9,700+ collectibles, activities and places, built in, with your progress, on your PC, a second monitor or your phone. |
| 🧪 **VIceMenu** | A single-player mod menu with its own look, controlled from VIceStation and opened in the game with the keyboard or the controller. |
| 🎮 **Controller and Big Picture** | Use the whole app with a controller, or switch to a full-screen console layout for the TV. |
| 💾 **Saves, settings, diagnosis** | Automatic save backups, the F10 settings in plain menus, and crash explanations with one-click fixes. |
| 🎁 **Edition packs you bought** | Bought **Ultimate** or **Vintage Vice City** on Xbox but the bonuses don't show with the PC files? Turn each pack on in **My game** and VIceStation enables it in this install. Off by default; only enable packs you bought. |

What it is **not**: it is not the game (no game files are included or downloaded), it is not LARP City (LARP's program files are never changed) and it is not official.

## What's new in 2.6

| | |
| --- | --- |
| 🩺 **Game errors explained** | Diagnostics reads the logs of your last game and explains every warning and error from LARP and VODKA in your language, with what to do. |
| 🧪 **VIceMenu everywhere** | The menu in the game says VIceMenu, its notifications and labels follow your language, and it only enters the game with it. |
| 🟡 **Gold palette** | Black and gold, Vice City luxury. |
| ⚙️ **Tidier settings** | Settings in tabs (Look, Playing, Controller, My PC, Help), a Sounds section with volume, and the LARP options in Game settings. |
| 🗺️ **The map in your language** | Categories in all 14 languages, and only VIceStation's own Leonida map. |

Everything else, version by version: [CHANGELOG.md](CHANGELOG.md).

## Get started

1. **Download** `VIceStation-Setup.exe` from the [latest release](https://github.com/Nicknrss/VIceStation/releases/latest) and run it.
   The installer is not code-signed yet, so Windows SmartScreen may ask you to confirm (*More info → Run anyway*).
2. **Follow the setup assistant.** Pick your language, point to `Game_Scarlett_Master.exe` from your copy of the game, and let VIceStation download LARP City for your graphics card (or select a folder where you already have it).
3. **Press Play.** The first launch of each LARP version builds the shader cache, which can take 30 to 60 minutes on the start screen. After that it starts quickly.

**You need** Windows 10 or 11 (64-bit) and a graphics card with DirectX 12 Ultimate, which LARP City requires: NVIDIA RTX 20 or newer, AMD RX 6000 or newer, or Intel Arc ([requirements](https://github.com/larpcity/larp)). NVIDIA GTX 10/16, AMD RX 400/500, RX Vega, RX 5000 and most integrated graphics are not supported; VIceStation tells you before you play.

## Install and update LARP City

<p align="center"><img src="docs/images/updates.png" width="760" alt="Updates page"></p>

- **The right build, automatically.** VIceStation detects your graphics card (NVIDIA, AMD or Intel Arc) and downloads the matching **FULL** build. On PCs with integrated and dedicated graphics it recommends the dedicated card's build, and if the two are from different vendors, **Updates** lets you choose. It goes by the graphics cards, never by the processor's name.
- **Already have it?** Select its folder during setup; it goes through the same checks.
- **Nothing unchecked gets installed.** Each download is checked against the SHA-256 published with the release; after extracting, `BUILD.txt` must confirm the build type and vendor and that `larp.exe` is unchanged. If any check fails, nothing is left behind.
- **Updates without losing anything.** When a new version comes out, VIceStation asks **"Do you want to update?"** (or updates on its own, if you prefer). Your saves, controls and options move along, and if the game is open it waits for it to close.
- **Go back in one click.** The version you had is kept in a `Larp backups` folder (only `bin` and the files, about 250 MB; at most 2, each for 30 days), and **Updates → Restore this version** puts it back.
- **Any previous version.** The release history has **Download this version** for each release of your card. Updates then pause on it until you click **Resume updates**.
- **VODKA on NVIDIA RTX.** With an RTX card, VIceStation shows LARP City and [VODKA](https://github.com/skuza-oss/vodka) side by side, each with its version and date, and marks the newest. VODKA goes into its own `VODKA` folder, your saves come along, and its runtimes (Direct3D 12, DLSS, Streamline, FSR…) are installed by VODKA's own `get-runtimes.ps1`. LARP City's folder isn't touched, so you can switch back.
- **Clancy on any DirectX 12 Ultimate card.** [Clancy](https://github.com/ka1qux/clancy-larp) is a LARP-derived port with one package for AMD, NVIDIA and Intel Arc (GTX 16 included). VIceStation installs it into its own `Clancy` folder with your saves, downloads its components straight from Microsoft (Direct3D 12 Agility SDK), AMD (FSR) and, on NVIDIA, NVIDIA (DLSS) — each checked by SHA-256 and digital signature — and takes over the Clancy Launcher: every option it keeps in `launcher.ini` is in **Game settings**, and **Play** starts `clancy.exe` the same way the launcher does.
- **VIctory Bogdy, built for Radeon.** [VIctory Bogdy](https://git.gtahub.st/ByBogdy/victory-bogdy) is a LARP-derived port made for AMD Radeon and experimental on NVIDIA RTX and Intel Arc. VIceStation installs it into its own `VIctory Bogdy` folder with your saves and starts `victory-amd.exe` itself, with the same tuning as the port's launcher. Its whole F10 menu is in **Game settings**.
- **Each port's own options.** **Game settings** lists what the installed port really offers; XeSS, for example, appears on Vodka Nvidia, Vodka AMD and VIctory Bogdy.
- **My game fits the port.** It shows what belongs to the installed port: the commit only for LARP City, "Universal" for Clancy and VIctory Bogdy, and the port's components with a button to download what is missing.
- **Backups by port and version.** Save backups go into a folder per port (`LARP City`, `Vodka Nvidia`, `Vodka AMD`, `Clancy`, `VIctory Bogdy`) and are named after the port and its version, for example `VIceStation-saves-Clancy-v1.9.0-…-manual.zip`. Older backups are still listed and restorable.
- **VIceStation updates itself too,** always asking first.

## Aim for 60 FPS

<p align="center"><img src="docs/images/recommended.png" width="760" alt="Recommended setup with the measured frame rate"></p>

Open **Game settings → Recommended**. VIceStation looks at your graphics card, video memory, RAM and screen, and explains every suggestion.

1. **A level for your card.** Every quality option follows it, and it never goes to Ultra, which costs a lot for little visible gain:

   | Your card | For example | Quality options |
   | --- | --- | --- |
   | Entry level | RTX 3060/4060, RX 6600/7600, most Intel Arc, any card with 6 GB or less | Low |
   | Mid-range | RTX 3070/4070/5070, RX 6800/7700/9060 XT, Arc A770/B580 | Medium |
   | High-end | RTX 4070 Ti/4080/4090/5080/5090, RX 7800 XT/7900/9070 | High |

   The heaviest options (ray tracing, global illumination, volumetrics, soft shadows, simulations) go one step lower, and texture limits follow your video memory.
2. **60 frames on screen.** The game renders 30 and **2x frame generation** fills in the rest (DLSS on RTX 40/50, FSR on other cards). If your last session already ran at a real 60, it stays at 60 without frame generation.
3. **It learns from your sessions.** LARP writes the frame rate and GPU load to `play.log`. Below 30 FPS with the card maxed out, the recommendation goes down one level; with headroom, it goes up one.
4. **Optional: let it tune itself.** Turn on *Adjust automatically after each session*. When the game closes normally, VIceStation reads the session's frame rate, keeps a copy of your settings, writes only what changed and shows **Undo**. It's off unless you turn it on.

> [!NOTE]
> The recommendation keeps `rt_local_shadows` on **Low**. Above Low, LARP draws square blocks in shadows near lamps, indoors and at night ([larpcity/larp#2806](https://github.com/larpcity/larp/issues/2806)).

## The Leonida map

<p align="center"><img src="docs/images/map.png" width="880" alt="The Leonida map with collectibles around Hamlet"></p>

The **Map** tab is a tracker for everything there is to find in Leonida, and it comes ready with VIceStation.

- **9,700+ markers in 60 categories:** collectibles (cocaine flamingos, collectible cards, SCOOP containers, hidden packages, meteorites, treasures…), activities (stunt jumps, races, basketball hoops, shooting ranges…), services and landmarks. **10 regions**, from Vice City and Vice Beach to Port Gellhorn.
- **Readable at a glance.** Each category has its own icon as well as its colour. Hover the map and the region under the pointer lights up with its name.
- **Show only what you are looking for.** The map starts with everything off. Turn on a category, or a whole group with its checkbox, or use **Show all** / **Hide all**. Your choice is kept. Search finds any marker by name or region, even in hidden categories.
- **Your progress.** **Mark as done**, write a note on any marker, and add your own markers with a right-click. Progress is shown per category and overall, and saved on your PC.
- **On another screen.**
  - **Open in a window** puts the map in its own window, on the monitor you pick. With two or more monitors, **Play** can open the game on one and the map on the other.
  - **Second screen on your phone:** open the address shown in the Map tab (or scan its QR code) in your phone's browser, on the same Wi-Fi. What you mark on the phone shows up on the PC right away, and the other way around.
- **Smooth with everything on.** Only what is on screen is drawn, and dragging moves a ready-made picture instead of redrawing thousands of markers.

The built-in map is made from open data: the map image and landmarks from [GTADB.ORG](https://map.gtadb.org), and the collectibles, activities, services and regions from the [Open GTA 6 Map](https://github.com/fbritoferreira/gta6), both under CC BY 4.0. See [Credits](#credits-and-license).

## VIceMenu, the mod menu

<p align="center"><img src="docs/images/vicemenu.png" width="880" alt="VIceMenu tab"></p>

**VIceMenu** is a cheat menu for **single player**: invincibility, super jump, noclip, flying car, infinite ammo, never wanted, vehicles and weapons on demand, time and weather, teleport and much more. It runs inside the game; VIceStation is where you set it up.

- **Put it in the game.** Turn on **Open the mod menu with the game** and it gets in before the intro videos. **Unload** takes it out and undoes what it turned on. The tab shows whether it is in the game.
- **Open it in the game** with **F4**, or with the controller. In the **Controller** tab, pick the combination on big cards (**RB + ←**, the default, **LB + RB**, **L3 + R3** or **View + Menu**), or choose **Make my own** and just press the buttons on your controller.
- **Features that switch on instantly.** The **Features** tab lists everything that can stay on (player, damage proofs, vehicles, weapons, money and police, world, camera…). Flip a switch and, with the game open, it takes effect within seconds; whatever you leave on is on again next time.
- **Values, keys and more.** Speeds, jump height, spawn distances, the menu's own keys and controller buttons, and its language, with the range the author tested next to each value.
- **Its own look in the game.** The menu inside the game shows the **VIceMenu** name in VIceStation's Vice City colours, its notifications say VIceMenu, and it speaks VIceStation's language. Turn off **VIceMenu look in the game** to use the engine's original look.

Under the hood, VIceMenu runs on the **Z-ROX** engine, used with its author's permission. VIceStation starts it hidden (its own window never opens) and talks to it through its settings file.

> [!WARNING]
> Use it in single player only. Z-ROX is an injector, and some antivirus programs block it. If its file disappears, the tab says so: restore it from quarantine, or reinstall VIceStation.

## Play with a controller and Big Picture

<table>
  <tr>
    <td><img src="docs/images/big-picture.png" alt="Big Picture home screen"></td>
    <td><img src="docs/images/big-picture-page.png" alt="A page inside Big Picture"></td>
  </tr>
  <tr>
    <td align="center"><sub>Big Picture home: Play, your journey and a tile for every area</sub></td>
    <td align="center"><sub>Pages open next to a side menu, with Back on B</sub></td>
  </tr>
</table>

Use the whole app with an **Xbox, PlayStation or any controller Windows recognizes**. A bar at the bottom shows the buttons of the controller you are holding.

| Xbox | PlayStation | What it does |
| --- | --- | --- |
| D-pad / left stick | D-pad / left stick | Move; left/right change lists and sliders |
| A | ✕ | Select |
| B | ○ | Back (closes dialogs, returns to the start) |
| LB / RB | L1 / R1 | Previous / next page |
| LT / RT | L2 / R2 | Previous / next tab |
| Y | △ | Play |
| Start | Options | Big Picture on / off |
| Right stick | Right stick | Scroll |

**Big Picture** is a full-screen, console-style layout for the TV, like Steam's. The home screen puts the game and a big **Play** button up front, with your play time, latest achievements and a tile for every area. Pages open next to a fixed side menu:

- **Up and down stay where you are.** Moving through a page never jumps into the side menu; **left** goes to the menu only from the left edge of the page, and **right** takes you back to where you were.
- **The controller comes first.** While you use it, the mouse pointer hides and a mouse resting on the screen doesn't highlight or click anything. Move the mouse and it works again.
- **Navigation sounds.** A short, quiet sound as you move, select, go back and change pages. Turn them off in **Settings › Controller**.
- **Confirmations** (yes/no) work with A and B.

Leave Big Picture with Start, the *Exit Big Picture* tile or **Settings › Controller**, where you can also turn controller navigation off.

## Game settings and controls

<p align="center"><img src="docs/images/game-settings-advanced.png" width="760" alt="Advanced options with presets and search"></p>

- **The F10 menu, without opening the game.** Upscaler (DLSS/FSR), frame generation, Reflex, textures, resolution, HUD and the 81 advanced options, in tabs, each with a control and a translated description.
- **Presets:** Low, Medium, High, Ultra, Game default or *Recommended for this PC*, plus search and a filter for what you changed. Nothing is written until you save.
- **Always in sync** with LARP's `settings.ini`, the same way F10 writes it. **Import and export** in F10's own format, never with paths or machine details.
- **Controls:** keyboard or controller mode, button icons (Xbox, PlayStation or keyboard), mouse sensitivity, key bindings one group at a time, DualSense support and a button-by-button controller test. The same editor works on every port — on VODKA/Vodka AMD it writes the `bindings.ini` your game folder uses.
- **VODKA taken over:** every launch option the VODKA launcher keeps (profile, resolution, VSync, tearing, async compute, dynamic weather, GPU crash diagnostics, DLSS preset/INT8, ray tracing, shader preparation, DualSense input, language, memory budgets, mods and shader-replace folders, MFG Unlocker…) lives in **Game settings**, applied when you play from VIceStation and mirrored to the launcher's own config so the two never fight. VSync is a named option (Screen tab) on LARP City too.

## Saves and backups

<table>
  <tr>
    <td><img src="docs/images/saves.png" alt="Saves"></td>
    <td><img src="docs/images/backups.png" alt="Backups"></td>
  </tr>
</table>

- **Your real saves,** with name, date and size, read straight from the LARP folder.
- **Automatic backup** before each session if your saves changed; manual backups with a note; restore in one click; choose where backups are kept.
- **Safe restores:** backups are checked by SHA-256, your current saves become a safety backup first, and `saves\` and `storage\` always travel together (copying only one makes the game start from scratch).
- **Move saves between PCs** as a `.zip`.

## Achievements

<p align="center"><img src="docs/images/achievements.png" width="760" alt="Achievements (sample data)"></p>

All 55 achievements (1,000 G) with gamerscore, hidden secrets and an unlock notification, each with an original icon. Mark them yourself, or let them unlock automatically from LARP's own records once a LARP version writes them. Everything stays on your PC: nothing goes to the internet or to an Xbox account. While you play, the unlock also appears as a small card over the game (a few seconds after LARP reports it — turn it off in **Settings → Playing**), and when the app opens or you play again it re-reads your save files, so achievements unlocked while VIceStation was closed are caught up too. VIceStation also keeps its own achievement journal from everything it has ever seen, so old unlocks (finishing Chapter 1 when you're already on Chapter 3) are recovered even after the game log rotates — on every port, including VODKA.

## When something goes wrong

<p align="center"><img src="docs/images/troubleshoot.png" width="760" alt="Troubleshooter (sample data)"></p>

- **Crashes explained.** When the game closes with an error, the **Troubleshooter** reads the exit code and LARP's logs, says what happened and offers the fix from LARP's guide in one click: the NVIDIA shader heap, lower texture streaming, the Series S profile, or a clean reinstall that keeps only your saves (for `-2147483645`).
- **Problems caught before you play:** a card without DirectX 12 Ultimate, a missing texture database, the wrong GPU on laptops, VRAM limits, the blocky-shadow setting.
- **Game errors explained.** The last game's logs (LARP and VODKA) are read and every warning or error is explained in your language, with what to do and how often it happened. The ones that can close the game come first.
- **Logs for a bug report** packed with LARP's own `zip-logs`. Check the contents before sharing.

## Make it yours

<table>
  <tr>
    <td><img src="docs/images/overview-vice-city.png" alt="Vice City palette"></td>
    <td><img src="docs/images/overview-sunset-light.png" alt="Sunset palette, light mode"></td>
  </tr>
  <tr>
    <td align="center"><sub>Vice City</sub></td>
    <td align="center"><sub>Sunset, light mode</sub></td>
  </tr>
</table>

- **Six palettes:** Graphite, Vice City, Sunset, Leonida, XBOX and Gold, each in light and dark (colours only, no artwork or fonts from the game).
- **14 languages:** English, Português, Español, Français, Deutsch, Italiano, 日本語, 简体中文, 한국어, Русский, Polski, Türkçe, Nederlands and العربية (right-to-left), including every LARP setting and error message.
- **Discord status:** while you play, your profile shows the game, the session time and your achievements.
- **Stays out of the way:** it minimizes while you play and comes back when the game closes.

## FAQ

<details>
<summary><b>Is this the official LARP City launcher?</b></summary>

No. VIceStation is an independent project. It downloads the official builds from [larpcity/larp](https://git.larpcity.xyz/larpcity/larp/releases) (and VODKA from [skuza-oss/vodka](https://github.com/skuza-oss/vodka/releases)) without changing them.
</details>

<details>
<summary><b>Does it include the game?</b></summary>

No. Neither VIceStation nor LARP City ships game files. You need your own copy, and VIceStation asks where its `Game_Scarlett_Master.exe` is.
</details>

<details>
<summary><b>I bought Ultimate/Vintage on Xbox, but the bonuses don't appear.</b></summary>

LARP runs offline, so it can't confirm an Xbox purchase — the game's store check sees those packs as not owned, even with your Xbox files. In **My game → Editions bought on Xbox**, turn on only the packs you actually bought and install the edition unlocker there (the [UE + VCC Otter Larp Unlocker](https://cupears.github.io/ue-vcc-otter-larp-unlocker/), downloaded and SHA-256-checked by VIceStation). Each pack is its own switch and they apply from the next launch; turn them off any time. Only enable packs you bought on Xbox.
</details>

<details>
<summary><b>Will it reach 60 FPS on my PC?</b></summary>

That depends on your card. VIceStation aims for 60 on screen (30 rendered plus 2x frame generation) and adjusts with each session, but it can't promise a number. Play a few minutes, then check the measured frame rate on the Recommended tab.
</details>

<details>
<summary><b>Do I need to download the map?</b></summary>

No. The Leonida map comes with VIceStation, ready to use.
</details>

<details>
<summary><b>Is VIceMenu safe to use online?</b></summary>

VIceMenu is for single player. Don't use it anywhere other players are involved.
</details>

<details>
<summary><b>My antivirus removed the mod menu.</b></summary>

Mod menus work by injecting into the game, and some antivirus programs flag that. Restore `Z-ROX.exe` from quarantine and allow it, or reinstall VIceStation. Everything else in VIceStation works without it.
</details>

<details>
<summary><b>I see square blocks in the shadows indoors.</b></summary>

That's `rt_local_shadows` above Low, a known LARP issue ([#2806](https://github.com/larpcity/larp/issues/2806)). Open the Troubleshooter and click **Use Low for rt_local_shadows**, then restart the game.
</details>

<details>
<summary><b>My laptop has two graphics cards. Which one does the game use?</b></summary>

The dedicated one. VIceStation recommends the build, settings and diagnosis for it, and before each session sets the Windows high-performance preference for the game. You can turn that off in **Settings**.
</details>

<details>
<summary><b>Windows says the installer is unrecognized.</b></summary>

The installer isn't code-signed yet. Click *More info → Run anyway*. You can compare it with the file attached to the [release](https://github.com/Nicknrss/VIceStation/releases/latest).
</details>

<details>
<summary><b>Where are my settings, backups and map progress?</b></summary>

In `%APPDATA%\vice-station` (the backup folder can be changed). They're kept across updates and uninstalls.
</details>

## Privacy and security

- **No account, no telemetry.** VIceStation goes online only to read the public release lists of LARP City (git.larpcity.xyz, with github.com as a fallback), VIctory Bogdy (git.gtahub.st), VODKA, Vodka AMD, Clancy and VIceStation (github.com pages, not the GitHub API), and to download from there. With VODKA, its own `get-runtimes.ps1` downloads the runtimes from the vendors it lists. With Clancy, VIceStation downloads the same pinned components the Clancy Launcher does (nuget.org for Microsoft's Agility SDK, the AMD and NVIDIA GitHub repositories for FSR and DLSS) and keeps them only if the SHA-256 and the vendor's digital signature match; with VIctory Bogdy on an NVIDIA card, the same goes for DLSS and Streamline, from NVIDIA's GitHub repositories. If the Visual C++ runtime VIctory Bogdy needs is missing, VIceStation downloads Microsoft's installer and runs it only if it is signed by Microsoft. The Xbox edition packs in **My game** download one more pinned, SHA-256-checked package (the Otter Larp Unlocker) only when you click **Install edition unlocker**.
- **It doesn't modify game files** and doesn't run commands from the internet. It runs only the LARP build's own tools (`configure.ps1`, `launch.ps1`, `larp.exe nv-profile`, `zip-logs`; with VODKA, `vodka.exe` and `get-runtimes.ps1`; with Clancy, `clancy.exe` and `clancy.exe nv-profile`; with VIctory Bogdy, `victory-amd.exe` and `victory-amd.exe nvprofile`) and, when you use VIceMenu, its engine. Anything that needs administrator rights goes through the Windows prompt, after you click.
- **The phone second screen** listens on your local network (port 5191 to 5199) only while a map is loaded, with no password: anyone on the same network who knows the address can see the map and mark items, nothing else. Turn it off in the Map tab.
- **Your saves are never deleted unless you ask.** Restoring a backup always keeps your current saves first.

## For developers

Electron + React + TypeScript, packaged with electron-builder (NSIS).

```powershell
npm install        # dependencies
npm run dev        # development with reload (Vite + tsc --watch + Electron)
npm start          # production build and open the app
npm test           # typecheck + build + unit and end-to-end tests on real Electron
npm run dist       # builds dist/VIceStation-Setup.exe
```

| Folder | Contents |
| --- | --- |
| `electron/` | Main process: hardware detection, LARP install and updates, recommendation and auto-tuning, game settings, saves, troubleshooter, launch, map and second screen, mod menu |
| `src/` | React interface: setup assistant, dashboard, map, Big Picture and controller navigation |
| `shared/` | Code for both sides: the F10 settings list (`shared/larp/catalog.ts`), the map pack format (`shared/map.ts`), the mod menu settings (`shared/modmenu.ts`) and its in-game look (`shared/zroxTheme.ts`) |
| `assets/` | Icons, the built-in map pack (`assets/map`) and the mod menu engine (`assets/modmenu`) |
| `tests/` | `node:test` and Playwright driving Electron, with local servers standing in for the release pages |

How to publish a version: [docs/RELEASING.md](docs/RELEASING.md). Project notes: [PROJECT_STATUS.md](PROJECT_STATUS.md).

## Credits and license

- VIceStation is made by [Nicknrss](https://github.com/Nicknrss).
- [LARP City](https://git.larpcity.xyz/larpcity/larp), by the LarpCity team: the compatibility layer that makes all of this possible. VIceStation only downloads, validates and starts the official builds.
- [VODKA](https://github.com/skuza-oss/vodka), by skuza-oss: the RTX fork of LARP City.
- [Clancy](https://github.com/ka1qux/clancy-larp), by ka1qux: the LARP-derived port with one package for every vendor.
- [VIctory Bogdy](https://git.gtahub.st/ByBogdy/victory-bogdy), by ByBogdy: the LARP-derived port built for AMD Radeon.
- **The built-in Leonida map:**
  - map image and landmarks: GTA VI Map Tiles and GTA VI Landmarks Data, © GTADB.ORG and contributors, [map.gtadb.org](https://map.gtadb.org), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/);
  - collectibles, activities, services and region outlines: [Open GTA 6 Map](https://github.com/fbritoferreira/gta6), © fbritoferreira and contributors, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/);
  - category icons: [Lucide](https://lucide.dev), ISC License.
  
  VIceStation stitched the map tiles into one image and converted both datasets to its map format. Details in [`assets/map/LICENSE.txt`](assets/map/LICENSE.txt).
- **Z-ROX**, the engine under VIceMenu, used with its author's permission.
- **UE + VCC Otter Larp Unlocker** v1.0.0, by Cupears ([github.com/Cupears/ue-vcc-otter-larp-unlocker](https://github.com/Cupears/ue-vcc-otter-larp-unlocker)): the offline entitlement module behind the Xbox edition packs in **My game**. VIceStation downloads the pinned release and verifies the SHA-256 of the zip and of each DLL before installing anything.
- VIceStation is released under the [GPL-3.0](LICENSE), the same license as LARP City.

Trademarks and game names mentioned here belong to their respective owners. This project is not affiliated with them.
