<p align="center">
  <img src="assets/icon-256.png" width="104" alt="VIceStation">
</p>

<h1 align="center">VIceStation</h1>

<p align="center"><sub>Made by <a href="https://github.com/Nicknrss">Nicknrss</a></sub></p>

<p align="center">
  <b>The easy way to install, tune and play <a href="https://git.larpcity.xyz/larpcity/larp">LARP City</a> (and <a href="https://github.com/skuza-oss/vodka">VODKA</a> on NVIDIA RTX) on Windows.</b><br>
  One app to get the right build for your graphics card, aim for 60 FPS, protect your saves and play with a controller from the couch.
</p>

<p align="center">
  <a href="https://github.com/Nicknrss/VIceStation/releases/latest"><b>⬇ Download for Windows</b></a> ·
  <a href="CHANGELOG.md">What's new</a> ·
  <a href="#faq">FAQ</a> ·
  <a href="PROJECT_STATUS.md">Project status</a>
</p>

<p align="center">
  <img src="docs/images/overview-xbox.png" width="880" alt="VIceStation with the XBOX palette">
</p>

> [!IMPORTANT]
> **VIceStation is an independent, unofficial project.** It is not made, maintained or endorsed by the LARP City team, Rockstar Games or Microsoft.
> It only downloads LARP City from its [official releases](https://git.larpcity.xyz/larpcity/larp/releases) (and VODKA from [its releases](https://github.com/skuza-oss/vodka/releases)), unmodified, and it ships no game files: you need your own copy of the game.

---

## What is VIceStation?

**VIceStation is a desktop launcher for [LARP City](https://git.larpcity.xyz/larpcity/larp) on Windows.** On NVIDIA RTX cards it can also install and start [VODKA](https://github.com/skuza-oss/vodka), a LARP fork made only for RTX.

LARP City is an open-source project that runs the Xbox Series version of the game on a Windows PC. On its own, it comes as a zip file with command-line scripts (`configure.cmd`, `series-x.cmd`, `series-s.cmd`) and text settings files (`options.ini`, `controls.ini`, `settings.ini`). There is a separate build for each graphics card vendor, a new version every few days, and a list of error codes to look up when the game closes.

VIceStation puts all of that in one app with buttons instead of scripts:

- **Installs LARP City for you.** It detects your graphics card, downloads the matching build from the official releases, checks it, and keeps it up to date. It asks before each update and keeps a backup so you can go back.
- **Starts the game.** One **Play** button, with the Series X or Series S profile, on the same monitor as VIceStation, and a **Stop** button while it runs.
- **Handles the settings.** In-game settings, LARP's options and the controls in plain menus, with recommendations for your PC.
- **Looks after your saves.** Automatic backups before playing, export and import.
- **Explains crashes.** When the game closes with an error, it reads LARP's logs and tells you what happened and how to fix it.
- **Extras.** Achievements, play time, controller navigation and a Big Picture mode for the TV.

What it is **not**:

- **Not the game.** You need your own copy of the game; VIceStation doesn't include or download any game files.
- **Not LARP City.** It doesn't change LARP City's program files: it downloads the official releases as they are and works through the settings files and scripts that come with them.
- **Not official.** It's an independent project by [Nicknrss](https://github.com/Nicknrss), not made or endorsed by the LARP City team.

## Contents

- [What is VIceStation?](#what-is-vicestation)
- [Get started](#get-started)
- [New in 2.5.0](#new-in-250)
- [New in 2.2](#new-in-22)
- [New in 2.1](#new-in-21)
- [New in 2.0](#new-in-20)
- [New in 1.5.1](#new-in-151)
- [New in 1.5.0](#new-in-150)
- [New in 1.2.6](#new-in-126)
- [New in 1.2.0](#new-in-120)
- [Install and update LARP City](#install-and-update-larp-city)
- [Aim for 60 FPS](#aim-for-60-fps)
- [Play with a controller](#play-with-a-controller)
- [Game settings and controls](#game-settings-and-controls)
- [Saves and backups](#saves-and-backups)
- [Achievements](#achievements)
- [When something goes wrong](#when-something-goes-wrong)
- [Make it yours](#make-it-yours)
- [FAQ](#faq)
- [Privacy and security](#privacy-and-security)
- [For developers](#for-developers)
- [Credits and license](#credits-and-license)

## Get started

1. **Download** `VIceStation-Setup.exe` from the [latest release](https://github.com/Nicknrss/VIceStation/releases/latest) and run it.
   The installer is not digitally signed yet, so Windows SmartScreen may ask you to confirm (*More info → Run anyway*).
2. **Follow the setup assistant.** Pick your language, point to `Game_Scarlett_Master.exe` from your copy of the game, and let VIceStation download LARP City for your graphics card (or select a folder where you already have it).
3. **Press Play.** The first launch of each LARP version builds the shader cache, which can take 30 to 60 minutes on the start screen. After that, it starts quickly.

**You need:** Windows 10 or 11 (64-bit) and a graphics card with DirectX 12 Ultimate, which LARP City requires: NVIDIA RTX 20 or newer, AMD RX 6000 or newer, or Intel Arc ([requirements](https://github.com/larpcity/larp)). NVIDIA GTX 10/16, AMD RX 400/500, RX Vega, RX 5000 and most integrated graphics are not supported; VIceStation tells you before you play.

## New in 2.5.0

- **The Leonida map is built in:** open the **Map** tab and it is ready, with 9,700+ markers, 60 categories and 10 regions. Nothing to import.
- **Regions:** hover the map to see the region's name and outline.
- **Icons for every category**, so you can tell markers apart without relying on colour.
- **The map starts empty:** turn categories on one by one or a whole group at once (*Collectibles*, *Activities*…).
- **Much faster** with thousands of markers on.
- **VIceMenu:** the mod menu with its own name and look, in VIceStation and inside the game, with features that switch on instantly and a controller combination to open it (Z-ROX runs underneath, without its window).
- **Big Picture:** the side menu and the mouse no longer steal the focus from the controller (the pointer hides while you use the controller and comes back when you move the mouse), and there are navigation sounds (you can turn them off in Settings).

## New in 2.2

- **Interactive map.** A **Map** tab to track what you have done: zoom and drag, markers by category, filters, search, progress per category, notes and your own markers. Import a map pack (`map.json` + image, folder or `.zip`).
- **Game and map on the monitors you choose.** With two or more monitors, pick on the Overview page where the game opens and where the map window opens when you play.
- **Second screen on your phone.** Open the address (or scan the QR code) from the Map tab on your phone, on the same Wi-Fi, and mark things there. It is open to your local network with no password.
- **Mod menu.** Z-ROX ships with VIceStation: inject it, start it with the game, and edit its keys and values in the **Mod menu** tab.
- **Tab bar** with icons and groups, always on one line.

## New in 2.1

| | |
| --- | --- |
| 🍸 **VODKA for NVIDIA RTX** | With an RTX card, **Updates**, the setup assistant and a one-time prompt at startup show both ports side by side: [LARP City](https://git.larpcity.xyz/larpcity/larp/releases) and [VODKA](https://github.com/skuza-oss/vodka/releases), each with its version and date, and the newest one marked. GTX, AMD and Intel Arc go straight to LARP City. |
| 📦 **VODKA installed the VIceStation way** | Download, SHA-256 check, extraction, its runtimes (Direct3D 12, DLSS, Streamline, FSR) through VODKA's own `get-runtimes.ps1`, then **Play**. Switching ports installs the other one in its own folder and brings your saves. |
| 🔄 **All updates in one place** | **Updates** now covers the game and VIceStation itself, with a summary card for each (version, status, next step), one **Check for updates** for both, and a clear **Stable / Test builds** channel choice. |
| 🌐 **LARP City's new site** | Releases now come from [git.larpcity.xyz](https://git.larpcity.xyz/larpcity/larp/releases), with github.com as a fallback. |

## New in 2.0

| | |
| --- | --- |
| 🎮 **Big Picture, Steam style** | Pages open next to a fixed side menu with every area. Only the content scrolls, the focused item stays centered, and the controller always gets you back to the top. |
| 🕹️ **Controls in tabs** | General, Keyboard and mouse keys (one group at a time), DualSense and Test controller. No more scrolling through every binding. |
| 🏆 **Achievements in a grid** | Cards in two or three columns, with the filters and search pinned at the top. |
| 💬 **Discord status** | While you play, your Discord profile shows **Playing Grand Theft Auto VI** with the session time and your achievements. |

## New in 1.5.1

| | |
| --- | --- |
| 🧹 **Clean reinstall for 0x80000003** | When the game stops with -2147483645, the Troubleshooter offers to reinstall LARP from scratch keeping only your saves. The old version is kept as a backup. |
| 🎛️ **Pick the build on hybrid PCs** | With integrated and dedicated graphics from different vendors, **Updates** asks which build to download and recommends the dedicated card's. |
| ⏪ **Previous versions** | **Updates** lists LARP's releases and lets you download an older one. Updates pause on it until you resume them. |
| 🔎 **Newest build, always** | Reads the first three pages of LARP's releases, so a vendor's newest build isn't missed. |
| 🗂️ **Folders with [brackets]** | Game folders like `Game [v1.0]` work. |
| 🛡️ **Clearer errors** | Failed installs are logged, antivirus blocks are explained, and a missing game DLL is named. |

## New in 1.5.0

| | |
| --- | --- |
| 🔔 **"Do you want to update?"** | When a new version of LARP City or VIceStation comes out, VIceStation asks before installing it. If the window is in the background, Windows shows a notification. |
| 🗂️ **Backups of previous LARP versions** | Every update keeps the version you had, so you can go back in one click if something stops working. Only `bin` and the files (about 250 MB), no shaders and no saves; at most 2, each kept for 30 days. |

## New in 1.2.6

| | |
| --- | --- |
| 🖥️ **Game on VIceStation's monitor** | With more than one monitor, the game opens on the screen VIceStation is on. |
| 🚫 **Unsupported graphics cards** | VIceStation recognizes cards LARP City can't run on (GTX 10/16, RX 400/500, RX 5000, Vega) and says so clearly, in the Troubleshooter, in setup and before you play. |
| 🩺 **Better crash diagnosis** | New rules from real logs: texture streaming stalls, Series S with native DLAA, and a hint about manual `stream_budget`. |
| 🎮 **Big Picture refresh** | The game cover, a live session timer, your latest achievements, the profile and the connected controller. |
| 🖼️ **Game cover** | The Overview and Big Picture show the art from your own copy of the game. |
| ✨ **New logo** | A sharper silver VC mark, in the app and on the icon. |


## New in 1.2.0

| | |
| --- | --- |
| 🎯 **60 FPS target** | A setup built for your card, with frame generation, that learns from the frame rate of your last session. |
| 🔁 **Optional auto-tuning** | When you turn it on, VIceStation adjusts the setup by itself after each session. A copy is kept first, and Undo is one click away. |
| 🎮 **Controller mode** | Use the whole app with an Xbox, PlayStation or any other controller. |
| 🖥️ **Big Picture** | Its own console-style layout, always in full screen, for the TV or the couch. |
| 🎚️ **Presets** | Low, Medium, High or Ultra for every advanced option at once, plus a search box. |
| 🟩 **XBOX palette** | Green and black. |
| 🧱 **Blocky shadows fix** | The Troubleshooter spots the setting behind the square shadows and fixes it. |
| 🌐 **No GitHub API** | Release checks use the regular github.com pages, so there's no more "rate limit reached". |

Full list in the [changelog](CHANGELOG.md).

## Install and update LARP City

<p align="center"><img src="docs/images/onboarding-question.png" width="760" alt="Setup asks whether you already have LARP City"></p>

- **Already have it? Just point to it.** During setup, VIceStation first asks whether LARP City is already on your PC. If it is, you select its folder and VIceStation checks it. If not, it downloads it for you.

- **The right build, automatically.** VIceStation detects your graphics card (NVIDIA, AMD or Intel Arc) and downloads the matching **FULL** build from the official releases. On laptops and PCs with both integrated and dedicated graphics, it recommends the dedicated card's build; if the two are from different vendors, **Updates** lets you choose which one to download. It goes by the graphics cards, never by the processor's name. Before it starts, it shows the free and needed disk space.
- **Nothing unchecked gets installed.**
  - Each download is verified against the SHA-256 published with the release (by GitHub, or in the LARP City release notes and `SHA256SUMS.txt`).
  - After extracting, `BUILD.txt` must confirm the build type and vendor, and that `larp.exe` is unchanged.
  - If any check fails, nothing is left behind.
- **Folders you can find.** Installs go to `Larp AMD`, `Larp NVIDIA` or `Larp Intel Arc`, inside the folder you choose.
- **Updates without losing anything.**
  - When a new LARP version comes out, VIceStation asks **"Do you want to update?"**. You can also let it update on its own, or only show a dot on the Updates menu.
  - New versions are downloaded, validated and installed over your current folder. Your saves, controls and options move along.
  - If the game is open, VIceStation waits for it to close.
- **Any previous version.** The release history in **Updates** has **Download this version** for each release of your card. After installing an older one, updates pause on it until you click **Resume updates**.
- **Go back if an update breaks something.** The version you had is kept in a `Larp backups` folder next to your LARP folder, and **Updates → Restore this version** puts it back.
  - Only the `bin` folder and the files are kept (about 250 MB): no shader cache (several GB, rebuilt by LARP) and no saves (they stay in your installation).
  - At most 2 backups; each one is deleted after 30 days. VIceStation only deletes folders it created itself.
  - Restoring keeps your saves, shader cache, controls and options. The version you are leaving becomes a backup, so you can switch back.
- **Already have LARP?** Select its folder. It goes through the same checks.
- **VODKA on NVIDIA RTX.** [VODKA](https://github.com/skuza-oss/vodka) is a fork of LARP City made only for RTX cards. If VIceStation finds an RTX card, it shows both ports with their latest versions and marks the newest; with a GTX, AMD or Intel Arc card you only see LARP City.
  - VODKA is installed in a `VODKA` folder next to your LARP folder. Your saves (`data\7952987A\saves` and `storage`) come along; LARP City's folder isn't touched, so you can switch back.
  - After extracting, VIceStation runs VODKA's own `scripts\get-runtimes.ps1`, which downloads Direct3D 12, DLSS, Streamline, MFG-Unlocker, FSR and SDL3 from each vendor and checks their hashes and signatures. If that fails, VIceStation tries again before the next launch.
  - **Play** starts `vodka.exe` the same way VODKA's own launcher does, with the Series X or S profile, and keeps its output in `logs\play.log`. Key bindings are set in-game (F10 → Controls); VIceStation's controls editor is for LARP City only.

<p align="center"><img src="docs/images/updates.png" width="760" alt="Updates page"></p>

## Aim for 60 FPS

<p align="center"><img src="docs/images/recommended.png" width="760" alt="Recommended setup with the measured frame rate"></p>

Open **Game settings → Recommended**. VIceStation looks at your graphics card, video memory, RAM and screen, and explains every suggestion it makes.

**1. A level for your card.** Every quality option follows it, and the setup never goes to Ultra, which costs a lot for little visible gain:

| Your card | For example | Quality options |
| --- | --- | --- |
| Entry level | RTX 3060/4060, RX 6600/7600, most Intel Arc, any card with 6 GB or less | Low |
| Mid-range | RTX 3070/4070/5070, RX 6800/7700/9060 XT, Arc A770/B580 | Medium |
| High-end | RTX 4070 Ti/4080/4090/5080/5090, RX 7800 XT/7900/9070 | High |

The heaviest options (ray tracing, global illumination, volumetrics, soft shadows, simulations) go one step lower, and texture limits also follow your video memory.

**2. 60 frames on screen.** The game runs at 30 and **2x frame generation** fills in the rest:
- DLSS frame generation on RTX 40/50 cards;
- FSR frame generation on other cards.

If your last session already ran at a real 60, it stays at 60 without frame generation.

**3. It learns from your sessions.** LARP writes the frame rate and how busy the card is to `play.log`, and VIceStation shows this next to the recommendation.
- If the recommended setup is applied and the game still ran below 30 FPS with the card maxed out, the recommendation goes **down one level**.
- If there was headroom, it goes **up one level**.

**4. Optional: let it tune itself.** Turn on *Adjust automatically after each session*. When the game closes normally, VIceStation:
1. reads that session's frame rate;
2. keeps a copy of your settings;
3. writes only what changed;
4. shows a notice with **Undo**.

It leaves your settings alone after a crash, after a very short session, or once the target is reached. It's off unless you turn it on.

> [!NOTE]
> The recommendation always keeps `rt_local_shadows` on **Low**. Above Low, LARP draws square blocks in shadows near lamps, indoors and at night ([larpcity/larp#2806](https://github.com/larpcity/larp/issues/2806)).

## Play with a controller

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

You can do everything with an **Xbox, PlayStation or any other controller Windows recognizes**: switch pages, change tabs, pick options and play. A bar at the bottom shows the buttons of the controller you're holding.

| Xbox | PlayStation | What it does |
| --- | --- | --- |
| D-pad / left stick | D-pad / left stick | Move between items; left/right change lists and sliders |
| A | ✕ | Select |
| B | ○ | Back (closes dialogs, returns to the Overview) |
| LB / RB | L1 / R1 | Previous / next page |
| LT / RT | L2 / R2 | Previous / next tab |
| Y | △ | Play |
| Start | Options | Big Picture on / off |
| Right stick | Right stick | Scroll |

**Big Picture** is a console-style layout made for the TV. Its home screen puts the game and a large **Play** button up front, shows your play time and achievements, and has a tile for every area. Pages open in full screen next to a fixed side menu with every area, like Steam's Big Picture: press left to reach the menu, and only the page content scrolls, with the focused item kept in the middle of the screen. It always stays in full screen until you leave Big Picture, with Start, the *Exit Big Picture* tile or **Settings → Controller**. You can also turn controller navigation off in Settings.

## Game settings and controls

<p align="center"><img src="docs/images/game-settings-advanced.png" width="760" alt="Advanced options with presets and search"></p>

- **The F10 menu, without opening the game.** The upscaler (DLSS/FSR), frame generation, Reflex, textures, resolution, HUD and the 81 advanced options are organized in tabs. Each one has a button, slider or list, and a translated description.
- **Presets for advanced options.** Choose Low, Medium, High, Ultra, Game default or *Recommended for this PC*. Nothing is written until you save.
- **Search everywhere,** including inside the Advanced tab. A filter shows only what you changed.
- **Always in sync.** Changes go to LARP's `settings.ini` the same way F10 writes them, and changes you make in F10 show up in VIceStation. It asks before you leave with unsaved changes.
- **Import and export** settings in LARP's own F10 format. Paths and machine details are never included.
- **Controls:**
  - keyboard or controller mode, and button icons (Xbox, PlayStation or keyboard);
  - mouse sensitivity and key bindings, one group at a time;
  - DualSense support and a button-by-button controller test.

<p align="center"><img src="docs/images/controls.png" width="760" alt="Controls"></p>

## Saves and backups

<table>
  <tr>
    <td><img src="docs/images/saves.png" alt="Saves"></td>
    <td><img src="docs/images/backups.png" alt="Backups"></td>
  </tr>
</table>

- **Your real saves,** with name, date and size, read straight from the LARP folder.
- **Automatic backup** before each session if your saves changed. You can also make backups with a note, restore with one click and choose where they're kept.
- **Safe restores.**
  - Backups are checked by SHA-256.
  - Your current saves become a safety backup before anything is replaced.
  - `saves\` and `storage\` always travel together; copying only one makes the game start from scratch.
- **Move saves between PCs** as a `.zip`, always with a safety backup first.

## Achievements

<p align="center"><img src="docs/images/achievements.png" width="760" alt="Achievements (sample data)"></p>

- All 55 GTA VI achievements (1,000 G), with gamerscore, hidden secrets and an unlock notification. Each one has an original icon; the official images are not used.
- **Everything stays on your PC.** Nothing goes to the internet or to an Xbox account.
- **Mark them yourself, or let them unlock automatically.** VIceStation reads LARP's own records (`play.log` and `achievements.txt`). Once a LARP version records achievements, they unlock on their own; v1.3.0 doesn't record them yet.

## When something goes wrong

<p align="center"><img src="docs/images/troubleshoot.png" width="760" alt="Troubleshooter (sample data)"></p>

- **Explains crashes.** When the game closes with an error, the **Troubleshooter** reads the exit code and LARP's logs, tells you what happened and offers the fix from LARP's official guide in one click. For example, it can set the NVIDIA shader heap, lower texture streaming or switch to the Series S profile.
- **Recognizes cards LARP City can't run on.** If the log shows LARP turning the card down (no mesh shaders or no enhanced barriers), it says so plainly instead of blaming whatever error came after.
- **Catches problems before you play:**
  - a graphics card without DirectX 12 Ultimate;
  - a missing texture database;
  - the wrong GPU on laptops;
  - VRAM limits;
  - the blocky-shadow setting.
- **Packs logs for a bug report** with LARP's own `zip-logs`. Check the contents before sharing.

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

- **Five palettes:** Graphite, Vice City, Sunset, Leonida and XBOX, each in light and dark. They're colors only, with no artwork, logos or fonts from the game.
- **14 languages:** English, Português, Español, Français, Deutsch, Italiano, 日本語, 简体中文, 한국어, Русский, Polski, Türkçe, Nederlands and العربية (right-to-left). This covers every LARP setting and error message, plus the achievement names and descriptions.
- **Stays out of the way.** It minimizes while you play, comes back when the game closes, and shows a **Stop** button while the game is open.
- **Opens the game where you are.** With more than one monitor, the game starts on the screen VIceStation is on; move VIceStation to another monitor and the next session opens there. You can turn this off in Settings.
- **Updates itself.** When a new version comes out, VIceStation asks whether you want to update; **Update now** downloads it, installs it and reopens the app. Nothing is installed without that click.

## FAQ

<details>
<summary><b>Is this the official LARP City launcher?</b></summary>

No. VIceStation is an independent project. It downloads the official LARP City builds from [larpcity/larp](https://git.larpcity.xyz/larpcity/larp/releases) (and VODKA from [skuza-oss/vodka](https://github.com/skuza-oss/vodka/releases)) without changing them.
</details>

<details>
<summary><b>Does it include the game?</b></summary>

No. Neither VIceStation nor LARP City ships game files. You need your own copy, and VIceStation asks where its `Game_Scarlett_Master.exe` is.
</details>

<details>
<summary><b>Will it reach 60 FPS on my PC?</b></summary>

That depends on your card. VIceStation aims for 60 on screen (30 rendered plus 2x frame generation) and adjusts with each session you play, but it can't promise a number. Play a few minutes, then check the measured frame rate on the Recommended tab.
</details>

<details>
<summary><b>Will it change my settings without asking?</b></summary>

Only if you turn on *Adjust automatically after each session*. It's off by default. When it's on, a copy is kept before every change, and **Undo** restores it.
</details>

<details>
<summary><b>I see square blocks in the shadows indoors.</b></summary>

That's `rt_local_shadows` above Low, a known LARP issue ([#2806](https://github.com/larpcity/larp/issues/2806)). Open the Troubleshooter and click **Use Low for rt_local_shadows**, then restart the game.
</details>

<details>
<summary><b>My laptop has two graphics cards. Which one does the game use?</b></summary>

The dedicated one. VIceStation recommends the build, the settings and the diagnosis for the dedicated card (if the integrated graphics are from another vendor, **Updates** lets you pick that build instead), and before each session it sets the Windows high-performance preference for the game, so it doesn't run on the integrated graphics. You can turn that off in **Settings**; the option only shows up on PCs with both kinds of card.
</details>

<details>
<summary><b>Windows says the installer is unrecognized.</b></summary>

The installer isn't code-signed yet. Click *More info → Run anyway*. You can compare it with the file attached to the [release](https://github.com/Nicknrss/VIceStation/releases/latest).
</details>

<details>
<summary><b>Where are my settings and backups?</b></summary>

In `%APPDATA%\vice-station` (the backup folder can be changed). They're kept across updates and uninstalls.
</details>

## Privacy and security

- **No account, no telemetry.** VIceStation goes online only to read the public release lists of LARP City (git.larpcity.xyz, with github.com as a fallback), VODKA and VIceStation (github.com pages), and to download files from there. It doesn't use the GitHub API. With VODKA, its own `get-runtimes.ps1` downloads the runtimes from NVIDIA, Microsoft, AMD and the other vendors it lists.
- **It doesn't modify game files** and doesn't run commands from the internet. It only runs the LARP build's own tools: `configure.ps1`, `launch.ps1`, `larp.exe nv-profile` and `zip-logs` (with VODKA: `vodka.exe run`, `vodka.exe nvprofile` and `scripts\get-runtimes.ps1`).
  - The one exception is `bin\launch-vicestation.ps1`, a validated copy of `launch.ps1` used only when you pick a button icon style.
  - Anything that needs administrator rights goes through the Windows prompt, and only after you click.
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
| `electron/` | Main process: hardware detection, LARP install and updates, recommendation and auto-tuning, game settings, saves and backups, troubleshooter, game launch |
| `src/` | React interface: setup assistant, dashboard, controller navigation |
| `shared/` | Types and helpers for both sides, including the F10 settings list (`shared/larp/catalog.ts`, from LARP City v1.3.0) |
| `tests/` | `node:test` and Playwright driving Electron, with local servers standing in for the github.com release pages |

How to publish a version: [docs/RELEASING.md](docs/RELEASING.md).

## Credits and license

- VIceStation is made by [Nicknrss](https://github.com/Nicknrss).
- [LARP City](https://git.larpcity.xyz/larpcity/larp), by the LarpCity team: the compatibility layer that makes all of this possible. VIceStation only downloads, validates and starts the official builds.
- [VODKA](https://github.com/skuza-oss/vodka), by skuza-oss: the RTX fork of LARP City.
- The built-in Leonida map: map image and landmarks from [GTADB.ORG](https://map.gtadb.org) (GTA VI Map Tiles and Landmarks Data, CC BY 4.0); collectibles, activities, services and region outlines from the [Open GTA 6 Map](https://github.com/fbritoferreira/gta6) by fbritoferreira and contributors (CC BY 4.0); category icons from [Lucide](https://lucide.dev) (ISC). VIceStation stitched the tiles into one image and converted both datasets to its map format. Details in `assets/map/LICENSE.txt`.
- Z-ROX, the engine under VIceMenu, used with its author's permission.
- VIceStation is released under the [GPL-3.0](LICENSE), the same license as LARP City.

Trademarks and game names mentioned here belong to their respective owners. This project is not affiliated with them.
