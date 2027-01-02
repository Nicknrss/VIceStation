# Changelog

## 4.1.1 (2027-01-02)

- **Saves move between CNF and the other ports by themselves.** They are converted and merged: no save that was already on either side is deleted or replaced, even if you had imported yours from CNF's own menu. When both sides use the same slot for different saves, the one coming in takes an empty slot.
- **CNF runs mods**, with VIceMenu and **Quit game** in the pause menu.
- **Mods follow you from port to port.** The ones not yet tested on the new port come with a notice. A mod you removed from a port does not come back.
- **CNF shaders are prepared before the game opens**, on a VIceStation screen with the progress, muted and behind your other windows. This needs a story save; without one, CNF prepares them inside the game as before.
- **Choose where an imported build goes.** Import build now has a button to pick another folder, and ports in both folders stay on the list.
- **Controller or mouse, one choice for every port**, in Controls. With a controller connected when the game opens, VIceStation hides the mouse pointer from the map and menus. **Controller only** turns keyboard and mouse off too. Without a controller, your settings come back. LARP City, Clancy and Suspect only support Controller only; LARP More Better, Mandy and CNF have no such option.
- The mouse pointer is hidden in all of VIceStation while you use a controller, not only in Big Picture.

## 4.1.0 (2027-01-01)

- **Import your own build.** For builds that have no download page: choose **Import build** in Updates, My game or the first setup, then pick a `.zip`, `.7z` or `.rar` file, or a folder. VIceStation recognizes the port and its version, shows where it will go and what it replaces, and only then copies it. Your original file or folder is not changed.
- It works for every port VIceStation knows. An imported build becomes the port in use, and a build that is already next to your other ports is used where it is.
- **New port: CNF**, with the native engine, for any brand of graphics card. It has no releases page, so Import build is the only way to add or update it.
- CNF keeps its settings, controls and save import in its own menu (F11), and loads neither mods nor VIceMenu. VIceStation opens it, backs up its saves and says so on the pages it can't control.

## 4.0.1 (2027-01-01)

- **Quit game from the pause menu.** Press Start and choose **Quit game**, below Settings. It asks first, waits for an autosave that is being written, and then closes the game. It works with a controller, in the language you use in VIceStation, with VIceMenu on or off.
- It is on by default, unless you play with VIceMenu turned off. Turn it on or off in the VIceMenu tab.
- It doesn't show while [VISE](https://github.com/letilav0/VISE) is installed in the port: the two can't use the pause menu together.

## 4.0.0 (2026-12-31)

VIceStation is now a hub for GTA 6 on PC: ten ports, the whole VIce Codex guide, mods, multiplayer servers and your saves, in a new design. This is everything that changed since 3.7.1.

### Ports
- **Four new ports, ten in total.** [Suspect](https://github.com/DKSus17/Suspect), [Tequila](https://github.com/recompdev/tequila), [Mandy](https://github.com/MandyFR/mandy) and [Darner](https://git.gtahub.st/TrustNo1/Darner) join LARP City, Vodka Continued (NVIDIA and AMD), Clancy, VIctory Bogdy and LARP More Better.
- **Native or Legacy, your choice.** Every port says which engines it has. Where there are two, choose when you install, when you update or at any time, next to Play. The recommended one for your card is marked, engines your PC can't run are blocked with the reason, and your newest saves follow the switch.
- **More native engines:** Clancy, LARP More Better 0.9, and VIctory Bogdy V3.3 and newer, now with its NVIDIA edition too.
- **Ordered by how they run on your card**, from player tests on [PortWatch](https://portwatch-vi.xyz). Each port and engine shows an expected FPS range, a compatibility score and the disk space it needs. After you play, the FPS measured on your PC appears next to it.
- **Several ports side by side.** Every installed port is on the Overview, and one click switches. The newest save comes along, the one it replaces becomes a backup, and a new version of that port is looked up right away.
- **Manage ports from Updates:** install another, update, use or uninstall each one, even the one in use. Each port always gets its own folder, and saves are backed up before anything is removed.
- **Shaders before the game.** Vodka Continued, Tequila and Clancy Native prepare them on a VIceStation screen with percentage and time left, and the game opens only when they are ready. The other engines can only prepare inside the game.
- **Get this PC ready:** recommended graphics, shaders, Windows and the best port in one place. All optional, and the graphics can be undone.
- Vodka Continued: experimental path tracing on NVIDIA RTX with the Legacy engine.

### VIce Codex, in place of Map and Achievements
- **The whole [VIce Codex](https://github.com/Nicknrss/vice-codex) (1.0 beta 2) runs inside VIceStation**, ticked by your newest save: the 100% guide, missions, secrets, codes, map, weapons, cars, tips and achievements. In Portuguese and English.
- **A cover in three pages** (Highlights, Guides, and Weapons, cars and more) that reaches nearly everything in it.
- **Achievements are at the front of the cover**, each with its own picture. Select one on the Overview, in Big Picture or in the notice over the game to see how to get it. A notice shows where they live now.
- **Everything works with a controller:** guides, tabs, search with an on-screen keyboard, and the map.
- Open it on another monitor, in a small window over the game or on your phone. What you marked on the old map and in the standalone VIce Codex comes along.
- It updates from its own GitHub. Check for a new version and install it from Updates, next to VIceStation and the port, or from its own tab.

### Mods
- **A Mods tab** with the community catalogue from [PortWatch](https://portwatch-vi.xyz): pictures, categories, search and the ports each mod was tested on. Those with a ready package install and uninstall in one click.
- **Import your own:** drop a file, a folder or a package and VIceStation puts it where it belongs (zip, 7z, rar, .asi, .luau and .dll).
- **Mod updates**, one or all at once, keeping your settings. Mods you imported are updated from a file.
- [VISE](https://github.com/letilav0/VISE), the script loader many mods need, comes along when required.
- **[VIceTubeRadio](https://github.com/Nicknrss/VIceTubeRadio)** in one click: YouTube Music as a station on the car radio.
- **[VIceMenu](https://github.com/Nicknrss/VIceMenu) 0.5.1, our own menu**, takes the place of the previous one and updates on its own: player, honor, weapons, vehicles, characters, teleport, world, radio, places from the VIce Codex guide, search, favorites and control from your phone.

### Servers
- **See who is playing multiplayer right now**, with search and a platform filter, and join from there.
- **Open your own server.** VIceStation downloads the open source [VI:MP](https://vimp.app) server, runs it on your PC and shows the address to share, with a short guide.

### Design, controller and Big Picture
- **New design, same themes:** softer shapes, new icons and lettering, the game's art, pages that use the whole window and a tab bar that moves. The menu can go on top or on the side.
- **New app icon** with a Vice City sunset.
- **Fewer tabs.** My game holds Installation, Game settings, Updates and What's new. Saves and Backups are one page, and each backup shows the version its saves were made in.
- **Overview:** a chart of your week, a trophy that fills up with your achievements and suggestions worth trying.
- **Big Picture opens with shotgun blasts**, with an original animation and sound. You can turn it off.
- **Controller test drawn like yours** (Xbox, DualSense, DualShock 4 or Switch Pro). Hold B to leave.

### Help
- **What's new** shows what changed after each update, by screen, and stays in My game to see again.
- **Report a problem**, on every page: the GitHub form opens filled in, with your user name, email and IP taken out. Nothing is sent until you submit it.
- **Troubleshooting** also checks the power plan, monitor refresh rate, game drive, Game Mode, memory and battery.
- **A guide** goes through the features on their own pages.
- "Never show this notice again" for update and new port notices, and a one-time question about the Ultimate and Vintage Vice City packs you own.

### Fixed
- The achievement notice stays on top of the game, and no longer depends on finding the game's process.
- Backups made after a port update showed the wrong version. Existing ones are corrected too.
- Leftovers from interrupted downloads are found and removed.
- A port could be installed inside another port's folder.
- Every page opens at its top.
- Leaving the controller test could open Big Picture, and the first button pressed could change pages.
- A port whose site didn't answer held back the notices about the others.

### Removed
- The Map and Achievements pages, now part of VIce Codex, and with them ticking achievements by hand.

### Good to know
- Not tested with the real game yet: Suspect, Tequila, Mandy, Darner, and the native engines of Clancy, LARP More Better and VIctory Bogdy V3.3+. If one gives you trouble, use **Report a problem**.
- VIceMenu's new teleport and honor pages have not been tested in the real game. If you play as someone else, go back to Jason or Lucia before you save, and back up first.
- PortWatch does not separate Native from Legacy, so both engines of a port start from the same player tests.

## 3.7.1 (2026-12-27)

### Fixed
- **VIctory Bogdy downloads work again.** The project moved to [victorybogdy.xyz](https://victorybogdy.xyz/git/victory-bogdy/victory-bogdy) and its previous address stopped answering, so VIceStation only found the backup, which ends at V2.5.0. Versions up to 3.2 are listed, installed and updated from the new address, checked against the published SHA-256. git.gtahub.st stays as the backup.

### Added
- **VIctory Bogdy V3.2 DELUXE, for the cards that can run it.** VIceStation recognises your card: on an AMD Radeon RX 6000 or newer, Updates says it can run DELUXE and installs it; other cards don't see it, and an install request on them is refused. DELUXE has its own native engine and needs Resizable BAR on in the BIOS, Windows 11 and about 12 GB free; the first start takes about 25 minutes.
- **DELUXE runs from VIceStation alone.** No PowerShell 7 or other launcher. Saves, controls and VIceMenu are the ones of your installation, it keeps its own `settings.ini` and shader cache, and Game settings shows the options it has (the new ones stay in F10). The regular version and DELUXE never update into each other; to go back, install the regular version from the history.

### Notes
- VIctory Bogdy's NVIDIA edition is not offered yet.

## 3.7.0 (2026-12-27)

### Changed
- **Vodka Continued takes VODKA's place.** VODKA's developer stopped the project; [Vodka Continued](https://git.gtahub.st/ClemEsBot1/vodka-continued) carries it on. VIceStation now installs, checks, updates, starts and configures it, for NVIDIA RTX and AMD Radeon (experimental). Downloads come from git.gtahub.st, with codefloe.com as the backup, checked against the published SHA-256.
- **Moving from VODKA is one update.** An existing Vodka Nvidia or Vodka AMD folder still opens as before. Updates installs Vodka Continued in the same folder and keeps saves, settings, shader cache and downloaded components. Save backups made under the old names stay in the list.
- **It starts like its own launcher.** Same environment, arguments and automatic resolution for your monitor. The game reads its own `settings.ini`, so what you change with F10 in the game is kept.

### Added
- **All of Vodka Continued's settings (262)**, translated, including the DualSense ones: light bar, triggers, touchpad and button remapping on foot, driving, boating, flying and with the drone.
- **Its launch options:** native renderer (experimental), Resizable BAR, Ray Reconstruction preset, no letterbox, steadier sound, rain fix and extra `LARP_` variables.
- **Its controls:** nitro and aircraft roll and fire keys, sprint mode, gradual throttle on the keyboard, native aim, mouse in menus, bumper yaw and more, written to the same `bindings.ini`.
- **Optional components on demand:** XeSS, Ray Reconstruction, Latewarp and the INT8 DLSS are downloaded when the setting that needs them is on. An outdated MFG Unlocker is replaced.
- **Troubleshooter:** warns about NVIDIA drivers 621 and newer with DLSS frame generation, which Vodka Continued's developers link to far more crashes, and stops the native renderer where it can't run (RX 6000, Windows before 24H2).

## 3.6.1 (2026-12-23)

### Changed
- **Vodka comes from one place: git.vodka.build.** Vodka Nvidia and Vodka AMD are now downloaded only from VODKA's own server ([git.vodka.build/skuza/vodka](https://git.vodka.build/skuza/vodka)), checked against its `SHA256SUMS.txt`. The old sources (github.com/skuza-oss/vodka, the git.gtahub.st mirror and the vodka-rdna fork) are no longer read, and their releases are dropped from the saved list.
- **Vodka AMD is back.** VODKA now publishes one package for NVIDIA RTX and AMD Radeon, so Vodka AMD installs that same official package. Radeon support is experimental and needs an RX 6000 or newer (RDNA 2+); RX 5000, Vega and older cards are no longer offered it. VIceStation fetches the Radeon components with VODKA's own script (Direct3D 12, FSR, SDL3; XeSS optional).
- **Vodka settings follow VODKA 0.9.1.** Game settings for Vodka Nvidia and Vodka AMD were read from VODKA 0.7.5 and the old fork; they now come from 0.9.1, with the new options (HDR levels, frame pacing, raw reflections, neural rendering, texture sharpness, anisotropic filtering, color filter, controller sticks and more).
- **One achievement pop-up in LARP More Better.** LARP More Better has its own achievement pop-up, so with VIceStation's on top you got two. When VIceStation's pop-up is on, it turns LARP More Better's off (`[achievements] toasts = "off"` in `lmb.toml`); LARP More Better still records achievements. Turn VIceStation's pop-up off, or use Compatible launch, and LARP More Better's comes back. A choice you made in LARP More Better's own launcher is kept.

### Fixed
- **Installing the right port when two share a package.** The install request only named the release tag and file, so with Vodka AMD chosen VIceStation could install Vodka Nvidia instead (both use `vodka-win64.zip` with the same tag). It now sends the port too.

## 3.6.0 (2026-12-22)

### Added
- **LARP More Better**, a sixth port. VIceStation installs, checks, updates and starts [larp-more-better](https://github.com/larp-more-better/larp-more-better), brings your saves along and takes over its settings, launch options and controls (`lmb.toml`), keeping everything in the file it doesn't know. On cards that can't run DLSS it starts with FSR.
- **The best port for your card.** Updates and the setup assistant mark it, say why and show a short guide: VIctory Bogdy for Radeon, Vodka Nvidia for RTX, Clancy for GTX 16, LARP City for Intel Arc. It follows the card each port was made for; it is not an FPS measurement.
- **Quick settings in My game.** Ray tracing (Off or Minimum, Light, Full), upscaler, frame generation, resolution, window mode and more, for the installed port, saved at once without opening the port's launcher. Only VIctory Bogdy has a real Off; the others go to the lowest level they allow.
- **Fixes by symptom in the Troubleshooter.** Choose *closes by itself*, *doesn't start*, *slow or stuttering* or *picture looks wrong*. New one-click fixes: ray tracing to the lightest level, and **Stable mode** (that plus frame generation off).

### Changed
- **A simpler Troubleshooter.** The first thing to do is in front, with what it does; the rest comes in order. Codes, steps and log lines are under *Technical details*, and checks without a problem are folded away.
- **VIceMenu is the only menu, in every port.** The older Z-ROX menu and its injector are gone, along with the files VIceStation had installed for it.
- **Vodka AMD is no longer offered.** GitHub disabled its repository after a DMCA notice. An existing installation keeps working.

### Fixed
- **VIceStation opens again after you close it.** Closing the window could leave the app running without a window, and opening it again did nothing.
- **The real port name.** Overview and Big Picture said "LARP City" whatever port was in use. They, and several other texts, now name the installed port.

## 3.5.1 (2026-12-19)

### Fixed
- **VIctory Bogdy crashing after a while on Radeon.** The game closed with a graphics card hang (DXGI_ERROR_DEVICE_HUNG, a page fault in a recently freed heap). VIctory Bogdy's own launcher has a safety net for this hang since 2.6: after a hang with the engine's copy reuse on, the next 3 starts run without it (`BOGDY_COPY_SLAB_REUSE=0`), then it comes back by itself. VIceStation now does the same and shares the official counter file (`logs\gpu-hang-slab-reuse-off.txt`), so the two launchers agree.
- **VIctory Bogdy gets the Radeon tuning of its 2.7 launcher**, not the one copied from 2.4: the nine 2.7 engine switches, AMD's frame generation swap chain with the HUD kept out of it on an RX 9000, and deferred pipeline compilation without extra kept pipelines on cards of 8.5 GB or less.

- **VIceMenu: Music no longer floods the game with errors.** With the Music page open, VIceMenu read the station name the game returns as text, but the game returns a code instead: every frame raised a caught memory error, thousands per session in the game's log. The page now shows the station number and reads nothing it shouldn't.
- **App updates no longer log an error.** The release has no differential update file on purpose; VIceStation now downloads the full installer straight away.

### Changed
- **VIceMenu: Music works with headphones too.** On foot, Skip Song and Station Playing use the station in your headphones; you no longer need to be in a car. Where the next song starts is still up to the game: no known function restarts a song from the beginning.

## 3.5.0 (2026-12-19)

### Fixed
- **Texts name the port you actually use.** Update prompts, automatic update messages, Windows notifications, game settings, controls, saves, Troubleshooter and log explanations always said "LARP City", even with Vodka, Clancy or VIctory Bogdy installed. They now name the exact build: "LARP City AMD", "Vodka Nvidia", "Vodka AMD", "Clancy" or "VIctory Bogdy", with that port's backup folder. VIceStation's own log names the exact build too.
- **Updates shows every port at once.** The page waited for each port's releases one after another, so LARP City and Vodka appeared first and the others only later. All ports are now checked at the same time, the last saved list shows up immediately, and every port your card can run is on screen from the start, marked "checking" until its version arrives.
- **The controller tester no longer moves you around the app.** Opening the tester tab now starts recording the buttons right away, so LB/RB, the d-pad and B test the controller instead of switching tabs and pages. Press Back and Start together (or click Stop testing) to navigate again.
- **Dialogs fit small screens.** A dialog taller than the window (such as the port offer, now listing every port) scrolls instead of pushing its buttons off screen.
- **Vodka starts the way its own launcher does.** A player reported Vodka crashing when started from VIceStation but working from Vodka's own launcher. VIceStation now follows the Vodka 0.8.1 launcher: the MFG Unlocker is loaded only on the cards and frame generation settings where Vodka loads it (never on an RTX 50, never together with DLSS INT8), Vodka AMD never gets DLSS, INT8 or the Unlocker, sub-render threads stay automatic unless you pick 5 to 8, and Rain Fix, XeSS frame generation and TrueKeys compatibility are passed on like Vodka does.
- **Clancy gets everything its launcher passes.** XeSS frame generation, sizes outside the game's own list (2560x1600, your monitor's), anisotropy, AMD texture distance, SDL3 controllers, an older DLSS, native keyboard (TrueKeys) and pipeline wait are now passed like the Clancy 1.10 launcher does.

### Changed
- **The VIceMenu controller shortcut is now RB + d-pad down by default**: one of the few combinations that doesn't clash with the game. If you were on the old default (RB + d-pad left), you're moved to the new one once; a shortcut you picked yourself stays.

### Added
- **Compatible launch** (Settings > Play). Starts the game the way the port's own launcher would: no VIceMenu, mod menu, achievement pop-up or window moving, and no VIceStation-only variables (game settings passed as variables, the Radeon tuning copied from VIctory Bogdy 2.4.0). When the game closes on its own, VIceStation offers **Start in compatible mode** for the next try.
- **VIceMenu: Music.** Shows the station playing in your vehicle and skips to the next song. Picking a specific song isn't possible yet: the game has no known function for it, and the page says so.
- **VIceMenu: Spawner > Special Vehicles.** The unique gang hideout cars that are gone once sold (Gauntlet Hellfire, Zorrusso, Tempesta), spawned armoured (bulletproof tyres, strong body and axles). Each spawn uses the next of the model's factory looks, so the hideout one comes round. **Armor Vehicle You're In** does the same for any car.

## 3.4.0 (2026-12-18)

### Fixed
- **Achievement notifications now show up over the game.** Until now you could hear the unlock sound while playing, but nothing appeared on screen: the notice window sat at a level Windows puts behind a full-screen game, and it always went to the main monitor. It now uses the highest level, comes to the front for every notice and appears on the monitor the game is on. It still never takes focus from the game. (A game in true exclusive full screen lets nothing draw over it; the ports run borderless, where it works.)

### Changed
- **Steam-style notice**: it slides up in the bottom-right corner with the achievement's own icon in its trophy colour, its name and description in your language, and the gamerscore. The Mythic one has its own title.

### Added
- **The order you unlocked them in.** Each unlocked achievement shows its number (#1 is your first) and the date and time you got it. The top of **Achievements** shows your first and your most recent one.
- **Sort the list** by most recent, by the order you unlocked them, or by the game's list order. Your choice is remembered.

## 3.3.2 (2026-12-18)

Hotfix: this version only changes where VIctory Bogdy comes from. Nothing else changed since 3.3.1.

### Changed
- **VIctory Bogdy from its new official site.** VIctory Bogdy now publishes at [git.victorybogdy.com](https://git.victorybogdy.com/victory-bogdy/victory-bogdy/releases), and the old address (git.gtahub.st) stopped at V2.5.0. VIceStation now reads both and joins them by version, with the official site first: V2.6.0 and V2.7.0 show up in **Updates**, and if one site is down the other is enough. The package is still downloaded in parts, joined, and checked against its SHA-256 before anything is extracted.
- The new site serves the files itself, without sending you to a second address, so the "can see the version but can't download it" problem from 3.3.1 should no longer happen when it is the one answering.

## 3.3.1 (2026-12-16)

Hotfix: this version only fixes downloads. Nothing else changed since 3.3.0.

### Fixed
- **"Installation failed: fetch failed" when downloading VIctory Bogdy.** A single connection failure used to cancel the whole download. VIceStation now tries again on its own and continues from where it stopped, and also tries through Windows' own proxy and certificates. This applies to every port and to the components they need.
- **If the download still can't get through, VIceStation says why**: which server did not answer, the reason, and what to try. VIctory Bogdy's files are served from `lucia.st`, a different address from the one that lists the versions, so a provider, DNS or antivirus that blocks only that address lets you see the version but not download it.

## 3.3.0 (2026-12-16)

### Added
- **VIceMenu in every port.** The excellent menu that ships with VIctory Bogdy, made by ByBogdy, is now VIceMenu: same features, VIceStation's name and look, in LARP City, Vodka Nvidia, Vodka AMD, Clancy and VIctory Bogdy. It is on by default and gets in with the game through the ports' own mods folder, with no injector. On VIctory Bogdy it takes the original menu's place and keeps your outfits and settings. Story mode only. You can turn it off in the **VIceMenu** tab. It is new on LARP City, VODKA and Clancy: if something goes wrong there, turn it off and play without it.
- **One controller shortcut for all ports.** Pick how the menu opens (RB + ←, RB + →, LB + RB, L3 + R3) or press your own 2 or 3 buttons. It applies to every port, changes at once with the game open, and if you change it inside the game VIceStation follows. VIceStation warns you when a combination also opens the port's own settings.
- **If the menu can't get in, the game still opens**, and VIceStation tells you why: mods turned off in the port, a file removed by the antivirus, or the error itself.
- **Series X or Series S in plain sight.** The choice is now at the top of **My game**, and a badge on the **Play** button shows which one the game will use.

### Fixed
- **Achievements now unlock on their own, in every port.** VIceStation reads the achievements the game itself records in your story saves, all 54 of them (plus the Platinum-style one for getting them all), and writes `achievements.txt`. The ones you already earned show up the first time you open this version; new ones show up when the game saves. Guesses made by earlier versions are confirmed or undone by what the save says. Saves are only read, never changed.
- **Clancy: settings that had no effect.** Turning the weather fix off in **Game settings**, or picking a frame rate, could be overridden by `launcher.ini` when the game opened. What you choose in Game settings now wins.
- **VIctory Bogdy: Series X or S chosen in My game** could be ignored because of the picture mode. Choosing a console now switches a picture mode made for the other one back to default.

### Changed
- The previous menu (Z-ROX) stays in the VIceMenu tab as a spare, folded away. The two never run together.

## 3.2.1 (2026-12-15)

Hotfix: this version only fixes VIctory Bogdy. Nothing else changed since 3.2.0.

### Fixed
- **VIctory Bogdy can be installed again.** Its GitHub repository is no longer available, so 3.2.0 could not find or download it. VIceStation now gets it from the port's official repository at [git.gtahub.st](https://git.gtahub.st/ByBogdy/victory-bogdy/releases), where the package is published in several parts: it downloads them, joins them and checks the SHA-256 of the whole package before extracting anything.
- **VIctory Bogdy is ready to play after Download and install**, without the port's own launcher: your game folder is registered and the first settings for your card and screen are created right away. If Microsoft's Visual C++ runtime is missing, VIceStation downloads Microsoft's installer, checks its signature and installs it (Windows asks for permission). The port still prepares its shaders the first time you play, which can take a while.

## 3.2.0 (2026-12-15)

### Added
- **VIctory Bogdy, a new port.** [VIctory Bogdy](https://github.com/ByBogdy/victory-bogdy) (ByBogdy/victory-bogdy) is a LARP-derived port built for and tested on AMD Radeon, and experimental on NVIDIA RTX and Intel Arc. Updates and the first-run setup offer it next to the other ports, and a one-time notice tells you your card also runs it. It installs into its own `VIctory Bogdy` folder with your saves; the folder you had is left untouched so you can switch back.
- **It runs from VIceStation alone.** **Play** starts `victory-amd.exe` directly, with the command, environment and Radeon tuning of the port's own launcher and scripts (v2.4.0), without needing that launcher or PowerShell 7. The first run uses the port's own default settings, adjusted to your card and screen. With an NVIDIA card, VIceStation also downloads DLSS and Streamline from NVIDIA, kept only if the pinned SHA-256 and digital signature match.
- **All of its settings.** Every option of its F10 menu is in **Game settings** (picture mode, ultrawide, HDR, FSR version, XeSS, Anti-Lag 2, ray tracing, DualSense, controller buttons and the advanced ones), plus the streaming budget, Radeon tuning, mods and extra variables. **Controls** edits its `bindings.ini`. Backups, troubleshooting, achievements and Xbox edition packs work on it too.

### Fixed
- **XeSS was missing.** Game settings showed LARP City's options on every port, so anything only another port has never appeared, and VIceStation refused to save it. Each port now shows its own options and values: XeSS is available on Vodka Nvidia, Vodka AMD and VIctory Bogdy, together with their other exclusive options (HDR, ray reconstruction, Anti-Lag, frame warp, field of view, crowd and traffic density and more). On VODKA, the XeSS library is downloaded when you choose it. LARP City and Clancy don't offer XeSS themselves.
- On Clancy, the recommended setup could fail to apply, and the frame rate was shown as locked by `options.ini`, a file Clancy doesn't have.
- Troubleshooting now writes the streaming budget where each port reads it; on Clancy it went to a file the port ignores.

## 3.1.0 (2026-12-14)

### Added
- **Clancy, the third port.** [Clancy](https://github.com/ka1qux/clancy-larp) (ka1qux/clancy-larp) is a LARP-derived port with a single package for AMD, NVIDIA and Intel Arc (any DirectX 12 Ultimate card, GTX 16 included). Updates and the first-run setup now offer it next to LARP City, VODKA and Vodka AMD, with its version and date; a one-time notice tells you your card also runs it. It installs into its own `Clancy` folder with your saves, and the LARP City folder is left untouched so you can switch back.
- **VIceStation takes over the Clancy Launcher.** Clancy's package ships without its third-party components; VIceStation downloads them the way the Clancy Launcher does, from the official sources (Microsoft's Direct3D 12 Agility SDK from nuget.org, AMD FSR and, with an NVIDIA card, DLSS from the vendors' GitHub repositories), and keeps each file only if its pinned SHA-256 and the vendor's digital signature match. **Play** starts `clancy.exe` with the same command and environment as the launcher, every option it keeps in `launcher.ini` (window mode, FSR version, streaming budget, audio lock, dynamic weather fix, ray-tracing micromaps, mods, priority, MMCSS, even frame pacing, shader precompile, metrics, extra variables) is editable in **Game settings**, and both read the same file. Troubleshooting runs `clancy.exe nv-profile` for the NVIDIA shader heap.
- **My game adapts to the port.** The commit only appears for LARP City, Clancy shows "Universal", and VODKA, Vodka AMD and Clancy list their components with a **Download components** button for whatever is missing, plus a note that VIceStation replaces the port's launcher.
- **Backups by port and version.** Save backups are now stored in a folder per port (`LARP City`, `Vodka Nvidia`, `Vodka AMD`, `Clancy`) inside the backups folder and named after the port and its version (`VIceStation-saves-Clancy-v1.9.0-…-manual.zip`); the list shows "Clancy v1.9.0" on each one. Backups made before 3.1.0 are still listed and restorable. Previous-version copies of Clancy go to `Clancy backups`.

### Fixed
- Several places treated "not LARP City" as "VODKA"; with a third port they now check the port itself (game settings mirroring, editions, diagnostics, controls).

## 3.0.3 (2026-12-14)

### Added
- **Achievements inferred from your save progress.** When the save already proves progress — you're on Chapter 3 (so Chapters 1 and 2 are done), a story mission is recorded as done, you have a tuned car and $100k+ spent — VIceStation now unlocks the matching achievements even if no log ever reported them, tagged "Inferred from save" in the list (one click relocks if one ever comes out wrong). This sits on top of the journal catch-up from 3.0.1/3.0.2: reported unlocks are recorded, and save-proven progress fills the rest.

## 3.0.2 (2026-12-14)

### Added
- **VIceStation now writes the `achievements.txt` itself, on every port.** The file beside `settings.ini` (`data\7952987A\achievements.txt`, the LARP format: highest percentage per achievement) is now maintained by VIceStation from everything it observes — merged by maximum with whatever the engine itself wrote — instead of depending on the port to record it. On VODKA, which has no such file, it now exists and accumulates your whole history; on current LARP City builds ours is a superset of theirs, so nothing is lost either way. Each session's log is also archived (`logs\archive`) before it rotates, so unlocks from sessions played outside VIceStation are reviewed on the next open instead of vanishing with the rotated log.

## 3.0.1 (2026-12-14)

### Added
- **Achievements you already earned are caught up from your history.** VIceStation now keeps its own achievement journal (the highest percentage seen per achievement, in the same format as LARP's `achievements.txt`) and re-reads it — plus the rotated previous `play.log` — every time it opens, launches the game, closes it, and on the Achievements tab. So an achievement from long ago (finishing Chapter 1 when you're already on Chapter 3) is registered when the mapping is known, and pops as pending when it isn't, instead of vanishing when the log rotates. This matters most on VODKA, which has no `achievements.txt` of its own yet: everything VIceStation has ever seen live is kept forever.

## 3.0.0 (2026-12-14)

### Added
- **The interface adapts to your port, and achievements work on every port.** **My game** now names the installed port (LARP City, Vodka Nvidia or Vodka AMD) instead of always saying LARP City. **Controls** is the same editor on every port — tabs for General, Keys, DualSense and the controller test — writing to each port's own files (`controls.ini` on LARP City, `bindings.ini` in the game folder on VODKA/Vodka AMD, byte-for-byte the format the VODKA launcher uses, with unknown lines preserved). Achievement detection (including the over-game notice) reads the same save/log files on all three ports.
- **VIceStation now runs the VODKA launcher's job.** All of the VODKA launcher's own launch options are available in **Game settings** (profile, resolution, VSync, tearing, async compute, dynamic weather, GPU crash diagnostics, DLSS preset/int8, ray tracing, shader preparation, DualSense input and options, language, memory budgets, mods folder, shader-replace folder, MFG Unlocker) and are applied when you play from VIceStation exactly as its launcher would — mirrored into `launcher-config.json` so the two no longer fight over `settings.ini`. **VSync** is now a named option (Screen tab) on both ports. And closing the game yourself (window/menu) is recorded as **"Closed by the user"** on both ports: it no longer opens an error diagnosis or logs as a crash, even when the teardown returns an error code (common on VODKA).
- **VODKA's own error solutions, in Diagnostics.** The preventive checks now cover what the VODKA launcher's PC Setup checks — Windows pagefile (off/too small/low disk space → error 1455 fixes), outdated NVIDIA driver (< 572.16), hardware GPU scheduling (HAGS), missing game files (`appdata0.rpf`, invalid exe header), foreign shader packs mixed into `shader-replace` (Victory/LarpCity leftovers → black world; one-click removal), controller remappers and overlays running, and RAM/disk minimums. The crash diagnosis also recognizes the VODKA cases: commit-limit/pagefile exhaustion (1455) and DLSS/MFG-Unlocker exceptions, each with its fix. And **log packages now work on VODKA too**: VIceStation bundles the logs and settings itself (the VODKA has no `zip-logs` command).
- **Safer achievement overlay.** The over-game notice window is now created when the game starts (not mid-game) and sits at a lower always-on-top level, so showing an achievement never spikes or steals focus while you play.
- **Save backups are separated by port.** The Backups list now shows only the current port's backups (with a port badge), legacy backups without a recorded port still show everywhere, automatic pruning keeps its limit per install, and restoring another port's backup is refused with an explanation.


## 2.9.3 (2026-12-13)

### Added
- **Achievement notice over the game.** When an achievement is detected while you play (or with VIceStation minimized), a small dark card appears in the corner of the screen — achievement name, "Achievement unlocked" and its gamerscore — without stealing focus from the game. Detection keeps its few-seconds delay (it reads what LARP reports), and it also catches up: VIceStation re-reads your save files (`achievements.txt` and `play.log`) when it opens and when you start playing again, so achievements unlocked while the app was closed are registered, and mapping a pending Xbox ID celebrates it the same way. Turn it off in **Settings → Playing** ("Achievement notice over the game").
- **Fixed: "FULL build not found in the chosen release" (rare).** A single empty reply from GitHub's asset pages used to be cached as if that release had no files, so its FULL build stayed missing until the cache changed. Empty reads are no longer cached (a good previous read still counts), and poisoned cache entries are re-read automatically.
- **If the game closes with VIceMenu inside it, Diagnostics now says so.** When the menu log shows VIceMenu was in the game during the crashed session, the diagnosis names the injector as the suspect and offers one-click fixes: turn off "Open the mod menu with the game" and unload the menu. The menu itself starts exactly as before, on every port — nothing is disabled on its own.


## 2.9.0 (2026-12-13)

### Added
- **Xbox edition packs you bought can now be turned on.** Players with the Xbox game files report that the **Ultimate Edition Upgrade** and **Vintage Vice City Pack** bonuses don't show up, because LARP runs offline and can't confirm an Xbox purchase. In **My game → Editions bought on Xbox** you turn on only the packs you bought (each has its own switch, both off by default): VIceStation records their Store IDs in `bin\mods\durables.txt` and in `LARP_OWNED` in `user.env` (for builds that read it), and installs the **UE + VCC Otter Larp Unlocker** v1.0.0, checked by SHA-256 file by file. Turning a pack off comments its code out again, `larp.exe` is never changed, and Store IDs you added to durables.txt by hand are kept.

## 2.8.0 (2026-12-12)

### Added
- **Vodka AMD for AMD Radeon cards.** AMD users now get the same choice NVIDIA RTX users get: in Updates (and in the first-run assistant) a dedicated AMD card can install and play with **Vodka AMD** (github.com/VGLALALA/vodka-rdna, the AMD fork of VODKA) instead of the LARP City, with its own versions checked on every update — the two VODKA ports are now named **Vodka Nvidia** and **Vodka AMD** wherever they appear. Saves and settings carry over when switching ports, the previous version is kept apart in "Vodka AMD backups", and the first start downloads the replacement shaders and the Direct3D 12, FSR and SDL3 components from their publishers, checked by the package's own script. Integrated AMD graphics stay on the LARP City.

## 2.6.2 (2026-12-12)

### Added
- **Fixed names on the map.** Place names (Vice City, Vice Beach, Hamlet…) are now shown highlighted on the map itself, instead of only following the cursor on hover. Marker names also stay fixed next to their pins when you zoom in (and always for the selected marker), without overlapping each other. The **Aa** button on the map toolbar turns the names off or on; they start on.

## 2.6.1 (2026-12-12)

### Fixed
- **The installed version now updates right after installing a build in another folder** (for example when switching from the NVIDIA build to the AMD build on a hybrid PC). A refresh for the old folder could finish after the new one and leave the previous version on screen until the app was reopened.
- **A VODKA backup is no longer saved as a LARP City version.** The previous version kept on update now goes to "VODKA backups" (VODKA) or "Larp backups" (LARP City), each backup records its port, and the backups list of an installation only shows its own port's copies — with a badge naming the port on each one. Backups made by 2.6.0 are still recognized (their port is read from their BUILD.txt).
- **New LARP City and VODKA versions are found again.** VIceStation now checks every source each port publishes to — github.com **and** the project's own site (git.larpcity.xyz for the LARP City, the git.gtahub.st mirror for VODKA) — and merges the two lists by tag, instead of only asking GitHub when the other site failed to answer. The official LARP 1.3.1 was published on GitHub while the Forgejo still stopped at 1.3.1-rc.4, so 2.6.0 never saw it; a VODKA release published only on the mirror would have had the same problem.

## 2.6.0 (2026-12-11)

### Added
- **Gold palette.** A new colour palette in **Settings › Look**: black and gold, Vice City luxury. Works with the light and dark themes.
- **Game errors explained in Diagnostics.** A new **Errors and warnings from the last game** card reads the logs of the last game (`play.log`, `play.log.err` and `crashes.log` in the LARP folder; VODKA's output goes to `play.log` too). Each warning or error is matched against a catalog built from the LARP and VODKA sources: about 50 known families, from *the graphics card stopped responding* to *settings file key ignored*. Each one shows, in your language, what it means and what to do, with how many times it happened and the original log lines. Problems that can close the game come first; the ones that can be ignored are hidden until you ask.
- **Sounds section.** **Settings › Look › Sounds** has a **volume** slider for VIceStation's own sounds (0 mutes them), a **Test** button, the navigation sounds switch (it used to be under *Controller*) and the achievement sound switch.
- **The map in every language.** Category and group names on the map are now in all 14 languages.

### Changed
- **Settings are split into tabs.** **Look** (theme, colours, language, sounds), **Playing** (what happens when you play), **Controller**, **My PC** and **Help & about**, each with a short line saying what is in it. VIceStation remembers the last tab you opened.
- **LARP options moved to Game settings.** Frame rate, streaming budget and FSR Frame Generation version (`options.ini`) are now in their own **LARP options** tab in **Game settings**, next to the other game settings.
- **My Game is simpler.** It no longer has the **Play** button (play from the **Overview**), the recommended setup or settings import/export (both are in **Game settings**).
- **VIceMenu is VIceMenu in the game too.** With **VIceMenu look in the game** on, the menu's texts say VIceMenu instead of Z-ROX, including the notification when the menu enters the game (*VIceMenu: settings restored*), which is also in the menu's language. The menu's fixed labels (*MOD MENU*, *MAIN MENU*, *SEARCH*, *No matches*) are translated too. Only texts change, each one in place with the same size; file names such as `Z-ROX settings.txt` stay as they are.
- **The VIceMenu language follows VIceStation.** Changing VIceStation's language changes the in-game menu's language too (Dutch and Arabic, which Z-ROX doesn't have, use English).
- **VIceMenu only enters the game with it.** The **Inject now** button is gone: it opened Z-ROX on its own. Use **Start with the game**.
- **Only VIceStation's map.** The map always uses the Leonida map that comes with VIceStation. Importing other map packs is gone, and a pack imported in an older version is ignored (your progress is kept, since it is saved per map).

### Fixed
- **VIceMenu controller combination recording** no longer depends on the window being visible (it could stop recording when the window was in the background).

## 2.5.1 (2026-12-11)

### Changed
- **Choose how to open VIceMenu with the controller, the easy way.** A new **Controller** tab in VIceMenu shows the combinations as big cards with the buttons drawn: **RB + ←** (the default), **LB + RB**, **L3 + R3** and **View + Menu**. Or pick **Make my own**: hold 2 or 3 buttons together on the controller, let go, and confirm. Button names follow your controller (L1/R1 and so on on PlayStation). It replaces the old drop-down list.

### Fixed
- **The map shows its icons and regions.** If you had imported the Leonida map pack (`Mapa-Leonida.zip`) before 2.5, VIceStation kept using that older copy, which had letters instead of icons and no regions, because an imported pack takes priority over the built-in map. Now, when the imported pack is the same map as the built-in one, the built-in (up-to-date) one is used. Your progress is kept. A different map you import still takes priority.

## 2.5.0 (2026-12-11)

### Added
- **The Leonida map comes with VIceStation.** Open the **Map** tab and it is there: no pack to download or import. It has 9,700+ markers in 60 categories (collectibles, activities, services, landmarks…), 10 regions and an icon for every category. It is built from open data, credited in the Map tab and in `resources\map\LICENSE.txt`: the map image and landmarks from [GTADB.ORG](https://map.gtadb.org) and the collectibles, activities, services and region outlines from the [Open GTA 6 Map](https://github.com/fbritoferreira/gta6) (both CC BY 4.0), with [Lucide](https://lucide.dev) icons (ISC). You can still import your own pack, which takes priority; remove it to go back to the built-in map. Your progress is kept.
- **Regions on the map.** Move the mouse over the map to see which region you are in (Vice City, Vice Beach, Hamlet, Port Gellhorn…): its outline lights up and its name follows the pointer. On a phone, tap the map. A marker's card shows its region too. Packs bring their region outlines in `regions` (see `shared/map.ts`).
- **An icon for every category.** Markers, the category list, search results and the marker card show the category's icon, not just its colour, so colour-blind players can tell categories apart by shape. Icons have dark or light lines depending on the colour behind them. Packs bring them in `categories[].icon` (SVG path data on a 24×24 grid); without one, the marker shows the category's first letter.
- **Turn a whole group on or off.** Each group in the list (*Collectibles*, *Activities*…) has its own checkbox, next to **Show all** and **Hide all**.
- **Navigation sounds in Big Picture.** A short, quiet sound when you move with the controller, select, go back or change page, and a softer one when there is nowhere to go. On by default; turn it off in **Settings › Controller** (*Navigation sounds*). The sounds are generated on the fly, with no sound files.
- **VIceMenu: the mod menu now has its own identity.** The *Mod menu* page is now **VIceMenu**. Z-ROX still does the work underneath (credited on the page) but its window never opens: the injector runs hidden and everything is done from VIceStation.
  - **Features** (the first tab) switch on and off straight away, no Save button: with the game open the menu applies them within seconds.
  - **VIceMenu look in the game.** The menu inside the game shows the VIceMenu name and VIceStation's Vice City colours (pink and purple) instead of the Z-ROX title and green. VIceStation installs a copy of Z-ROX.exe with only the menu's title and colours changed; turn **VIceMenu look in the game** off to go back to the original look. If a future Z-ROX version doesn't take it, the original is used.
  - **Open it with the controller.** RB + ← always opens the menu in the game; you can add another combination (L3 + R3, LB + RB or View + Menu), which also turns on controller navigation in the menu.

### Fixed
- **Big Picture: the side menu no longer steals the focus.** Moving up or down a page could jump into the side menu when a menu item happened to be closer than the next thing on the page. The screen now works as three areas (top bar, side menu, page): up and down stay in the area you are in, left leaves the page for the menu only when there is nothing further left on the page (and lands on the page you are in), and right goes back to where you were on the page. Moving up and down the side menu no longer scrolls the page.
- **Big Picture: the mouse no longer gets in the controller's way.** As soon as you use the controller, the mouse pointer disappears and a mouse resting on the screen no longer highlights or clicks anything. Move the mouse (or click, or turn the wheel) and it works as usual again. The tiny "moves" Windows reports when the screen scrolls under a still pointer don't count.

### Changed
- **The map starts with every category off.** Turn on what you are looking for, one by one or a whole group at a time. Your choice is kept per map. Search still looks through everything, and picking a result turns its category on.
- **Much faster with thousands of markers.** Only the markers on screen are drawn. When there are many, they are painted on a single canvas (one stamp per category, reused) instead of one button each, and dragging moves the ready picture instead of redrawing it: with all 9,700+ markers of the Leonida pack on, dragging stays well above 60 frames per second.

## 2.2.0 (2026-12-11)

### Added
- **Interactive map (tracker).** A new **Map** tab: pan and zoom the map (mouse wheel, drag, pinch on touch screens), markers by category, filters (**All**, **Remaining**, **Done**), search by name or region, progress per category and overall, **Mark as done**, a note on each marker, and your own markers (right-click the map). Progress is saved per map pack in `map-progress.json` in VIceStation's data folder.
  - Maps come as packs: a `map.json` plus its image, in a folder or a `.zip` (**Import pack**). See `shared/map.ts` for the format. A pack you import takes priority over one that ships with VIceStation.
  - **Open in a window** puts the map in its own window, on the monitor you pick.
- **Pick the monitors before playing.** With more than one monitor, **Play** on the Overview page gets two choices: the **game monitor** (VIceStation moves the game window there as it opens) and the **map monitor** (the map window opens there, maximized, when the game starts). Leave the map monitor on *Don't open the map* to keep the old behavior.
- **Second screen on your phone.** While a map is loaded, VIceStation serves the map on your local network (port 5191, or the next free one up to 5199). Open the address shown in the Map tab, or scan its QR code, in your phone's browser on the same Wi-Fi: you get the same map, and what you mark on the phone shows up on the PC right away (and the other way around). It is open with no password, like Hyrule Tracker's: anyone on the same network who knows the address can see the map and mark items, nothing else. Turn it off in the Map tab. Nothing listens on the network while no map is loaded.
- **Mod menu (Z-ROX).** A new **Mod menu** tab for Z-ROX, the single-player cheat menu, which now ships with VIceStation (only its program, `Z-ROX.exe`).
  - Shows whether the menu is in the game (read from its log), with **Inject now**, **Unload** and **Z-ROX window** (its own settings window).
  - **Open the mod menu with the game**: when you play, VIceStation starts Z-ROX with `--early`, so the menu gets in before the intros. Off by default.
  - **Keys and values**: edit the menu's keys and controller buttons, values (speeds, jump height…), what is on at start, and its language, right in VIceStation. Z-ROX picks the changes up within seconds while the game runs.
  - Z-ROX is an injector, and some antivirus programs block it. If its file disappears, the tab says so; restore it from quarantine or reinstall VIceStation.

### Changed
- **A tidier tab bar.** Tabs have line icons and are grouped (start, game, progress, system) with a divider between groups. The bar always stays on one line: when the window is narrower, tabs drop their icons, then show only the icon (with the name on hover), while the open tab keeps its name.
- With the controller, RB from Overview now goes to **Map** first.

### Fixed
- **Confirmations work with a controller.** Questions like *Mark this achievement as locked again?*, *Stop the game?*, *Restore this backup?* or the warnings before playing used the Windows dialog, which a controller can't reach, so in Big Picture you had to grab the mouse. They now open inside VIceStation: the D-pad picks **Yes** or **No**, A confirms and B cancels (Enter and Esc on the keyboard).

## 2.1.0 (2026-12-11)

### Added
- **VODKA for NVIDIA RTX cards.** [VODKA](https://github.com/skuza-oss/vodka) is a fork of LARP City made only for RTX cards. When VIceStation finds an NVIDIA RTX card, **Updates** and the setup assistant show both ports side by side, each with its latest version and date, and mark the **newest** of the two. A one-time prompt at startup also offers the choice to RTX users who already have LARP City. With a GTX, AMD or Intel Arc card nothing changes: VIceStation goes straight to LARP City.
  - VODKA is downloaded from its GitHub releases, checked against the published SHA-256 and installed in a `VODKA` folder next to your LARP folder. Your saves come along; the LARP City folder is not touched, so you can switch back at any time.
  - After extracting, VIceStation runs VODKA's own `scripts\get-runtimes.ps1` to download the runtimes it needs (Direct3D 12 Agility SDK, DLSS, Streamline, MFG-Unlocker, FSR, SDL3) from each vendor, with VODKA's hash and signature checks. If it fails, VIceStation tries again before the next launch.
  - **Play** starts `vodka.exe` the same way VODKA's launcher does (Series X or S profile, game folder, data and cache in the VODKA folder), keeps its output in `logs\play.log`, and sets VODKA's NVIDIA driver profile (`vodka.exe nvprofile`). VODKA's own launcher keeps working with the same folders.
  - Updates, clean reinstall, version history, crash diagnosis and the NVIDIA heap fix know about VODKA. On VODKA, the recommendations turn on DLSS frame generation on every RTX card, and **Controls** explains that key bindings are set in-game (F10 → Controls).
  - A VODKA folder extracted by hand can be selected like a LARP folder.

- **Skip the Rockstar intro, or not.** A switch under **Play** on the Overview page. It's on by default, as both ports have always done (`-skipToIIS`). Turned off, the opening videos play before the start screen: LARP City gets `-Intro` and VODKA no longer gets `-skipToIIS`. It applies from the next launch.

### Changed
- **All updates in one place.** VIceStation's own updates moved from **Settings** to **Updates**, next to the game's. The page opens with a summary: one card for the game (LARP City or VODKA) and one for VIceStation, each with its version, a status badge (*Up to date*, *Update available*, *Not installed*, *Ready to install*…) and the next step as a button. **Check for updates** at the top checks both. The update prompt, the banner and the menu dot for a new VIceStation version now lead to **Updates**.
- **Test builds are easier to find.** The game card now starts with a **Release channel** choice, **Stable** or **Test builds**, each showing the newest version it would bring for your card. The summary card says when you're on the test channel. (It used to be a checkbox at the bottom of the release history.)
- The release history shows the 5 most recent releases, with **Show all** for the rest.
- **LARP City's new site.** Releases are now read from [git.larpcity.xyz](https://git.larpcity.xyz/larpcity/larp/releases) with a single request; the SHA-256 of each package comes from the release notes or its `SHA256SUMS.txt`. If the site is down, VIceStation falls back to the github.com pages as before. Links to LARP City's releases and issues point to the new site.

### Fixed
- **Achievements: the page no longer jumps up when you unlock one.** Unlocked achievements are listed first, so the one you had just marked moved to the top of the list and the page scrolled up after it. Now the list keeps its order while the page is open; it's sorted again when you change the filter or come back to the page.

## 2.0.1 (2026-12-10)

### Fixed
- **LARP updates failed with "EPERM: operation not permitted, rename 'N:\Larp AMD' -> 'N:\Larp AMD (v… previous)'".** VIceStation watches `data\7952987A` to follow the changes you make in the F10 menu, and on Windows a folder can't be renamed while something has a folder inside it open. After opening **Game settings** or **Controls**, every LARP update, clean reinstall and save restore failed this way. VIceStation now lets go of that folder before renaming, and retries for a few seconds when another program (an antivirus scan, an Explorer window) holds it for a moment. If the folder stays in use, the message says what to close; nothing is changed.

## 2.0.0 (2026-12-10)

### Added
- **Big Picture, Steam style.** Pages now open next to a fixed side menu with every area of VIceStation, so you can jump anywhere with the D-pad (left reaches the menu from any point of the page) and only the content on the right scrolls.
- **Controls in tabs.** The Controls page is split into **General**, **Keyboard and mouse keys**, **DualSense** and **Test controller**. Key bindings show one group at a time (Movement, Actions, Menus and D-pad, Vehicles, Aircraft), picked from chips at the top, so the page no longer runs several screens long.
- **Achievements in a grid.** The 55 achievements are shown as cards in two or three columns instead of one long list, and the filters and search stay at the top while you scroll.
- **Discord status.** While the game is open, your Discord profile shows **Playing Grand Theft Auto VI**, with the time played in this session and how many achievements you have unlocked (for example "12 of 55 achievements"). It updates when an achievement is unlocked and disappears when the game closes.
  - It works with the Discord app open on the same PC. VIceStation talks to it locally, the same way games do; nothing else is sent anywhere.
  - Turn it off in **Settings → My game → Show on Discord that I'm playing**.

### Fixed
- **Going back up in Big Picture.** On long pages, the controller could take you down but not back up: the right stick tried to scroll an area that doesn't exist in Big Picture, and the D-pad jumped straight to **Back** at the top while the page stayed scrolled down. Now the right stick scrolls the page, and up/down scroll the page in steps when the next item is far away, so you always get back to the top before leaving it. The focused item stays in the middle of the screen.
- The button bar at the bottom (with *Exit Big Picture*) is no longer reached with the D-pad by accident; it still works with the mouse and with Start.
## 1.5.1 (2026-12-10)

### Added
- **Clean reinstall for exit code -2147483645 (0x80000003).** When the game stops with this code, the Troubleshooter now puts **Reinstall LARP from scratch (only saves are kept)** first. VIceStation downloads the FULL build of the installed version again into the same folder and brings over only the saves (`data\7952987A\saves` and `storage`). Options, controls, F10 settings and the shader cache go back to defaults. Nothing is lost: the current version becomes a backup in `Larp backups`, and the rest of the old `data\` folder is kept in `(vX previous)`.
- **Download previous LARP versions.** The release history in **Updates** now lists every release from the first three pages of LARP's releases for your card, each with **Download this version**. Installing an older version keeps your saves, turns the current version into a backup, and pauses update prompts and automatic updates on that version until you click **Resume updates**, so "Update on its own" doesn't undo your choice.
- **Missing game file diagnosis.** When LARP's log shows that `game_scarlett_master.exe` is missing imports (for example `amd_fidelityfx_loader_xbox.dll`), the Troubleshooter says which file is missing from the game folder. It doesn't offer to reinstall LARP, because the file belongs to the game.
- **Choose which LARP build to download on PCs with integrated and dedicated graphics.** When the two are from different vendors (for example a Ryzen with Radeon graphics and an NVIDIA card), **Updates** asks which build to download and marks the dedicated card's build as **Recommended**. The recommendation looks only at the graphics cards, never at the processor's name. Picking another vendor installs that build in its own folder next to the current one, with your saves, controls and options; the current installation isn't deleted.

### Fixed
- **The newest build is found even when it isn't among the last 10 releases.** VIceStation used to read LARP's release feed, which only lists the 10 most recent releases. With several test builds per vendor (NVIDIA, Arc, Linux), the newest AMD build could fall to page 2 and be missed. VIceStation now reads the first three pages of releases.
- **Game folders with brackets in their name** (for example `Game [v1.0]`) no longer fail with "no game_scarlett_master.exe in …". LARP's `configure.ps1` and `launch.ps1` read the brackets as a wildcard. VIceStation now registers the folder itself and starts the game through its own copy of `launch.ps1`; LARP's files aren't changed.
- A LARP installation that fails now always writes the reason to VIceStation's log. Before, a download that didn't finish left no trace.
- If an antivirus (usually Windows Defender) blocks or quarantines LARP files during installation, VIceStation now says so and points to **Windows Security → Protection history**, instead of a generic error.

## 1.5.0 (2026-12-10)

### Added
- **"New update found, do you want to update?"** When VIceStation finds a new version of LARP City or of VIceStation itself, it now asks with a prompt: **Update now**, **See what's new** or **Not now**. "Not now" lasts until VIceStation is opened again. If VIceStation is minimized or in the background (for example, while you play), Windows also shows a notification.
  - For LARP City, the Updates page now lets you choose what happens when a new version comes out: **Ask before updating** (the default), **Update on its own** or **Only let me know**.
  - For VIceStation, **Settings → Ask before updating** turns the prompt on or off.
- **Backups of previous LARP versions.** Every LARP update keeps the version that was installed in a `Larp backups` folder next to your LARP folder, so you can go back if the update breaks something that used to work.
  - Only the `bin` folder and the files are kept (about 250 MB each). The shader cache (several GB, rebuilt by LARP) and the saves are left out.
  - At most 2 backups are kept, and each one is deleted after 30 days. VIceStation only deletes folders it created itself.
  - **Updates → Restore this version** puts a backup back in place. Saves, shader cache, controls and options stay; the version you are leaving becomes a backup, so you can switch back.

### Changed
- An update no longer keeps the whole previous installation as `Larp … (vX anterior)`, which included the shader cache and could take many GB. If some saves from the previous version are not in the new one, that folder is kept with only those saves, and it is never deleted automatically. Folders like that from older VIceStation versions are not touched.

## 1.2.6 (2026-12-10)

### Added
- **The game opens on VIceStation's monitor.** With more than one monitor, the game now starts on the screen VIceStation is on: move VIceStation to monitor 2 and the next session opens there. LARP has no option to pick a monitor, so VIceStation moves the game window right after it appears (borderless full screen covers the new monitor; a regular window is centered on it). It never touches the game files. On by default; you can turn it off in Settings.
- **Unsupported graphics cards are recognized.** LARP City needs DirectX 12 Ultimate (mesh shaders, shader model 6.6, ray tracing and enhanced barriers). NVIDIA GTX 10/16, AMD RX 400/500 (Polaris), RX 5000 (RDNA 1), RX Vega and most integrated graphics don't have it, and no setting can change that. VIceStation now says so:
  - in the Troubleshooter, as a check before you play and as the diagnosis when LARP turns the card down in `play.log`;
  - in the setup assistant, next to the detected card;
  - once per session, before Play, with the option to open the game anyway.
- **New Troubleshooter rules from real crash logs:**
  - a game stall at `+0x2279daa` points to a manual `stream_budget` that is too low, with a one-click fix back to `default`;
  - a stall at `+0x2219650` points to the Series S profile with native 1920x1080 DLAA, with a one-click fix for the upscaler mode;
  - for other game stalls with a manual `stream_budget`, it suggests trying `default` (as a hint, not as the confirmed cause).
- **Game cover.** The Overview and Big Picture show the cover and artwork from your own copy of the game (read from its `MicrosoftGame.Config`, never copied or sent anywhere).
- **Big Picture:** the game cover next to Play, a live timer while the game is open, your four latest achievements (select one to open the Achievements page), the active profile, the connected controller (Xbox or PlayStation) and smoother page transitions.
- Credit to the author, **Nicknrss**, in the top bar, the setup welcome screen, Big Picture and **Settings → About**.

### Changed
- **New logo.** The VC mark now has a folded, two-tone V and a brushed silver C, closer to the original artwork; the app icon was redrawn to match.

### Fixed
- The Troubleshooter blamed the wrong thing on cards LARP turns down: a RX 580 log ends with a `WaterTarget` error, which is only a consequence. The card is now named as the cause.
- The Troubleshooter now also reads the start of `play.log`, where LARP writes which graphics card it picked; before, only the end of long logs was read.
- In the light theme without a palette, Big Picture icons and some highlights were drawn in white and almost invisible.

## 1.2.5 (2026-12-10)

### Changed
- **A brand-new Big Picture mode.** It is now its own console-style layout instead of the regular window made bigger:
  - a home screen with the game up front, a large **Play** button that has focus from the start, your play time, achievements and sessions, a clock and the game status;
  - large tiles for every area of VIceStation, plus **Exit Big Picture**;
  - each page opens in a full-screen frame with its title and a **Back** button (B on the controller).
- **Setup asks first whether you already have LARP City.** Before selecting a folder or downloading anything, the setup asks "Do you already have LARP City on this PC?". *Yes* shows the folder picker, *No* shows the download. Nothing is preselected.
- **Achievement names in your language.** Until now only the descriptions were translated. The names now follow the app language too, in all 14 languages, on the Achievements page, the Overview and the unlock notification. Search finds an achievement by its translated name or its original English name.
- In Portuguese and Spanish, the **Solucionador** page is now called **Diagnóstico**.
- **Big Picture always stays in full screen.** If something takes the window out of full screen (F11, Win+arrow keys, coming back after the game), it goes back on its own. You leave full screen only by leaving Big Picture.

### Fixed
- **PCs with an integrated and a dedicated graphics card** (laptops, Ryzen processors with graphics, Intel Core Ultra):
  - VIceStation could pick the integrated card and download the wrong LARP build. For example, on a laptop with Ryzen graphics and an RTX card it asked for the AMD build. The dedicated card now always wins: for the build, the recommendation, the Troubleshooter and what the Overview shows.
  - The integrated graphics of Intel Core Ultra processors ("Intel Arc Graphics") were mistaken for a dedicated Arc card.
  - Before each session, VIceStation now sets the Windows high-performance graphics preference for the game (`larp.exe` and `Game_Scarlett_Master.exe`), so it doesn't run on the integrated card. Before, this only happened if you clicked it in the Troubleshooter. You can turn this off in Settings; the option only appears on PCs with both kinds of card.
  - The Recommended tab says which card the recommendation is for.

## 1.2.0 (2026-12-10)

### Added
- **A recommended setup for your PC, with a 60 FPS target.**
  - VIceStation rates the graphics card by model (or by video memory when the model is unknown): entry level puts every quality option on Low, mid-range on Medium and high-end on High. It never picks Ultra, which costs too much for what it gives. The heaviest options (ray tracing, global illumination, volumetrics, soft shadows, simulations) go one step lower, and texture limits also follow the video memory.
  - **60 frames on screen:** the game runs at 30 and 2x frame generation fills in the rest (DLSS frame generation on RTX 40/50, FSR on other cards). If your last session already ran at 60 for real, it stays at 60 without frame generation.
  - **It learns from your sessions:** LARP writes the frame rate and how busy the card was to `play.log`. VIceStation reads it and shows it in the Recommended tab. If the recommended setup is already applied and the game still ran below 30 FPS with the card full, the recommendation goes down one level; with headroom to spare, it goes up one.
  - All 40+ advanced quality options are now part of the recommendation and start checked, folded into one group so the list stays short.
- **Optional automatic adjustment after each session** (off by default, in the Recommended tab). When the game closes normally, VIceStation reads that session's frame rate, recalculates and writes only what changed. It keeps a copy first and shows a notice with **Undo** on any page; Undo restores the previous files and turns the option off. It does nothing after a crash, after a session too short to measure, or when the target is already met, and after going down a level on its own it does not go back up on its own.
- **Advanced tab:** its own search box, presets that change every quality option at once (Low, Medium, High, Ultra, Game default) and a "Recommended for this PC" button. Nothing is written until you save.
- **Controller mode.** Use VIceStation with only an Xbox, PlayStation or any other controller Windows recognizes: the D-pad or left stick moves between items, A selects, B goes back, LB/RB switch pages, LT/RT switch tabs, Y plays, the right stick scrolls, and left/right change values in lists and sliders. A bar at the bottom shows the right buttons for the controller you are holding (A/B/Y or ✕/○/△). It pauses when the window is not in focus and while you test buttons on the Controls page (Back + Start together stops that test).
- **Big Picture mode:** Start (or the button in Settings) opens VIceStation in full screen with a larger interface made for the controller.
- **XBOX color palette:** green and black. Only colors, no logo or artwork.
- **Troubleshooter check for blocky shadows.** Above Low, `rt_local_shadows` makes LARP draw square blocks in shadows near lamps, indoors and at night (larpcity/larp#2806, still open). The Troubleshooter warns about it and sets it back to Low with one click, and the recommendation always keeps it on Low.

### Changed
- **No more GitHub API.** Without signing in, the GitHub API allows only 60 requests an hour, and every LARP release check used up to 8. VIceStation now reads the regular github.com pages instead (the latest-release link, the releases feed and each release's file list, which includes the SHA-256 used to validate downloads). Each release that was already read is kept, so after the first check only 2 pages are requested.
- The 1.1.0 recommendation suggested Medium for `rt_local_shadows` on 10 to 12 GB cards, which brings back the blocky shadows. That was wrong and is fixed.

### Fixed
- A few Troubleshooter actions and the install folder dialog title were still in Portuguese in every language.

## 1.1.0 (2026-12-10)

> Release notes are in English from this version on. Earlier entries stay in Portuguese.

### Fixed
- **Downloading LARP City works again.** The release list of larpcity/larp on GitHub now comes back empty, even though v1.3.0 is still published (it only shows up through the tag link), so new VIceStation users could not download LARP. VIceStation now also asks GitHub for the latest release and, when the list is empty, looks up the version tags one by one (non-version tags are skipped). Tested against the real GitHub API: v1.3.0 shows up with its AMD and NVIDIA packages and the hashes used for validation.
- **Everything is really translated now.** Error messages, troubleshooting checks and results that came from the app core were still in Portuguese in every language; all 201 of them are now translated into the 14 languages, and a test checks that every message in the code exists in every language. Numbers in messages use the chosen language's format.

### Added
- **Game settings in tabs:** Recommended, Display, Graphics, Interface, System, Advanced and Import and export, each with an icon and a count of unsaved changes, instead of one long page. The 81 advanced options are split into Textures, Shadows, Lighting and effects, Ray tracing, Water, World and detail, and Other. Search still looks through every tab. The last tab you used stays open.
- **The recommended setup now covers the advanced options too.** On cards with up to 12 GB of VRAM, VIceStation recommends one step down on the advanced settings that use the most video memory: texture limits and streaming, ray tracing, vehicles in high detail and water reflection (each step depends on 6, 8 or 12 GB). With 16 GB or more, the game's own default stays. LARP marks these options as untested, so they are listed apart and start unchecked; one click checks them all.
- **A livelier Overview:**
  - achievement progress (count, G earned and a progress ring);
  - your latest achievements;
  - play time and number of sessions;
  - when the game last saved and when the last backup was made;
  - the last session in the header.
  
  The game save is encrypted, so the completion percentage of the save itself cannot be read. The Overview says so and shows achievement progress instead of an invented number. Play time counts only sessions launched through VIceStation, starting with this version.
- **Color palettes** in Settings: Graphite (the original look), Vice City (neon pink and cyan), Sunset (orange and purple) and Leonida (sea teal and golden sand). Each one has a light and a dark version that follow the light/dark mode, so Sunset with Light gives you Sunset Light. These are only colors inspired by the game's mood: no artwork, logo or font from the game is used.
- **An icon for every achievement:** 55 original drawings, each hinting at the achievement (a fish for the fishing ones, a vault for the bank heists, a bowling pin, a UFO…). The frame color follows the trophy tier. They also show up in the unlock notification. These are not the official images.
- **Achievement descriptions translated** into the 13 languages besides English. Achievement and mission names stay in the original English, because they are titles from the game and VIceStation does not make up unofficial localized names.

### Changed
- **Automatic achievements read the format of the LARP proposal** larpcity/larp#3313 (issue #3188), which is approved but not in a release yet. VIceStation reads `data\7952987A\achievements.txt` and the `achievement unlocked id=<n>` line in `play.log`. Each achievement counts once even if it shows up in both, and an achievement you unchecked does not come back when the same file is read again. The previous format is still accepted.
- "Reset all settings" moved to the Import and export tab.
- The README is now in English.

## 1.0.1 (não publicada; incluída na 1.1.0)

### Corrigido
- **Download do LARP voltou a funcionar.** A lista de releases do larpcity/larp no GitHub passou a vir vazia, embora a v1.3.0 continue publicada (só aparece pelo link da tag). Por isso, quem estava instalando o VIceStation agora não conseguia baixar o LARP. Agora o VIceStation também consulta a release mais recente e, quando a lista vem vazia, as tags de versão uma a uma, ignorando as que não são versão. Testado contra o GitHub real: a v1.3.0 aparece com os pacotes AMD e NVIDIA e os hashes para validação.

### Alterado
- **Conquistas automáticas no formato da proposta oficial do LARP.** Já existe uma proposta aprovada no LARP City, ainda não incluída numa versão (larpcity/larp#3313, issue #3188), que guarda o progresso das conquistas. O VIceStation passa a ler:
  - o arquivo `data\7952987A\achievements.txt`;
  - a linha `achievement unlocked id=<n>` do `play.log`.
  Cada conquista conta uma vez, mesmo que apareça nos dois. Uma conquista desmarcada não volta ao reler o mesmo arquivo. O formato anterior continua aceito.

## 1.0.0 (2026-12-09)

### Destaques finais
- Atualização do VIceStation: "Reiniciar e atualizar" baixa, instala sem o assistente e reabre o app; com o jogo aberto, espera ele fechar.
- Conquistas automáticas: o VIceStation lê o play.log do LARP (linhas "achievement: progress reported"). Um número novo do jogo é identificado uma vez pelo jogador; depois desbloqueia sozinho (origem "Automática"). Exige uma versão do LARP que registre as conquistas (patch proposto ao LARP; a v1.3.0 ainda não registra).

### Adicionado
- **Conquistas** (a aba deixa de ser só um aviso): as 55 conquistas do Grand Theft Auto VI no Xbox Series X|S, que somam 1.000 G, com estas regras:
  - **tudo local:** o progresso fica em `achievements.json`, na pasta de dados do VIceStation, e nada vai para a internet nem para a conta Xbox;
  - **o jogador marca o que conquistou.** O LARP City v1.3.0 não avisa o PC quando o jogo desbloqueia uma conquista: o jogo chama `XblAchievementsUpdateAchievementAsync`, que manda o progresso para a Xbox Network, e o LARP não implementa a Xbox Network nem registra essas chamadas no log. Cada desbloqueio guarda a origem (`manual` ou `auto`), para uma detecção automática futura entrar sem mudar o formato;
  - a **Mítica** ("Vice Got a Price!") se desbloqueia sozinha quando as outras 54 são desbloqueadas, e volta a travar se alguma for desmarcada;
  - as **28 secretas** ficam escondidas até você clicar em Mostrar;
  - resumo com gamerscore, contagem e porcentagem; filtros, busca e "Desmarcar" com confirmação;
  - **notificação animada no estilo dos consoles:** o círculo surge, a pílula se abre com "Conquista desbloqueada · 10 G – Nome" e depois se recolhe; a Mítica tem destaque próprio. O som é sintetizado na hora e pode ser desligado. Ícones e som são do VIceStation; nenhum logo, som ou arte da Microsoft ou da Rockstar é usado;
  - a lista (nomes, descrições, G e secretas) foi conferida em duas fontes públicas independentes ([gta.wiki](https://gta.wiki/w/Achievements_and_Trophies_in_GTA_VI) e [GamesFuze](https://gamesfuze.com/gta-6-wiki/achievements/)). Não é dado oficial. Os nomes e as descrições ficam no inglês original.
- **Configuração recomendada para o PC** (Ajustes do jogo e Meu jogo): lê a placa de vídeo, a VRAM, a RAM e a tela e propõe upscaler, resolução, modo do upscaler, texturas, Reflex, pipelines na memória, perfil Series X/S e `stream_budget`, cada um com o motivo. Nada muda até você aplicar, e você escolhe quais aplicar.
- **Importar e exportar configurações** (Ajustes do jogo): gráficos do F10, opções de menu e controles num `.ini`, no mesmo formato do F10 → Export settings do LARP. Pastas, caminhos e orçamentos de memória da máquina nunca entram. Na importação, o que foi pulado aparece com o motivo, e os arquivos anteriores ficam em `.bak`.
- **Importar e exportar saves** (Saves): exporta `saves\` e `storage\` juntos num `.zip`. Importa de `.zip`, de backup do VIceStation ou de pasta, sempre com backup de segurança antes. Numa instalação nova, sem a pasta `data\`, a página oferece importar e cria `data\7952987A\saves`.
- **O LARP City se atualiza sozinho, na pasta atual.** Ao abrir o VIceStation e a cada 6 horas, ele procura uma versão nova do LARP para o fabricante da build instalada:
  - se houver, baixa e instala **na própria pasta da instalação atual**, mesmo que ela tenha outro nome (ex.: `Meu LARP`), com os saves, o `controls.ini` e as opções;
  - passa pelas mesmas verificações da instalação manual: SHA-256 do download e `BUILD.txt`. Se algo falha, a instalação atual fica como estava;
  - a versão anterior é renomeada para `<pasta> (vX anterior)`, nunca apagada;
  - com o jogo aberto, espera ele fechar; o botão Jogar fica bloqueado durante a atualização;
  - sem internet, não instala nada a partir de dados salvos;
  - mostra um aviso no topo das páginas, com progresso, e dá para cancelar em Atualizações;
  - pode ser desligado em Atualizações ("Atualizar o LARP City automaticamente"), e vem ligado.

  A atualização manual também entra na pasta atual, sem perguntar. "Mudar local" instala em outra pasta, que passa a ser a do LARP.
- **14 idiomas completos:** espanhol, francês, alemão, italiano, japonês, chinês simplificado, coreano, russo, polonês, turco, holandês e árabe passam de parciais a 100%. Isso vale para a interface e para o catálogo do LARP: nomes e descrições dos 23 ajustes principais, opções, grupos, 45 ações de controle e nomes de teclas. O árabe usa layout da direita para a esquerda. Um teste confere todas as chaves e os marcadores `{x}` de cada idioma.

- **Ajustes do jogo mais interativos:**
  - cada ajuste tem o controle que combina com ele: botões para poucas opções (Desligado/Ligado, Baixo/Médio/Alto/Ultra), controle deslizante para escalas (gamma, exposição, distâncias) e lista para o resto (resolução, idioma, upscaler);
  - busca em todos os ajustes, pelo nome traduzido, pelo nome original ou pela chave;
  - filtro "Alterados", atalhos para cada grupo com a contagem de alterações e um botão ↺ em cada ajuste para voltar ao padrão do jogo;
  - o que mudou fica destacado, e uma barra fixa embaixo mostra quantas alterações faltam salvar, com Salvar e Descartar.
- **Alterações não salvas:** ao sair de Ajustes do jogo ou das opções de Meu jogo sem salvar, o VIceStation pergunta: **Salvar alterações**, **Cancelar alterações** ou **Continuar editando**. Se salvar falhar (por exemplo, com o jogo aberto), você continua na página, que mostra o erro.
- **Avisos de atualização:** quando há versão nova do VIceStation, aparece um aviso no topo de todas as páginas e um ponto em Configurações. Com a atualização automática do LARP desligada, a versão nova do LARP também aparece num aviso e com um ponto em Atualizações.
- **Opções avançadas traduzidas:** os 81 ajustes que o LARP marca como "untested" passam a se chamar **Opções avançadas** e têm nome e descrição nos 14 idiomas. O aviso de que o próprio LARP não os testou continua. O grupo que se chamava "Avançado" (NVAPI CVV e pipelines na memória) virou "Memória e driver", para não confundir.

### Alterado
- As telas "não implementado" foram removidas: não sobrou nenhuma.

## 0.7.0
### Adicionado
- **Botão Parar** na Visão geral e em Meu jogo, quando o jogo está aberto, inclusive se ele foi aberto por fora do VIceStation. Pede confirmação, primeiro pede para o jogo fechar (como o X da janela) e só força o encerramento se ele não fechar em 8 segundos. Um jogo fechado pelo Parar não conta como erro: o Solucionador não abre.
- **Controles** (página nova), com as mesmas opções do F10 → Controles:
  - **modo de controle** (automático, só teclado e mouse, só controle) e **ícones dos botões no jogo** (automático, Xbox, PlayStation ou teclas do teclado);
  - mouse e direção: sensibilidade, inverter o eixo vertical e a roda, dirigir pelo teclado, câmera do veículo;
  - **teclas do teclado e mouse**: clique em Alterar e aperte a tecla ou o botão do mouse; também dá para pôr mais de uma tecla por ação ou deixar a ação sem tecla. Perfis Classic PC e Modern PC. Editar uma tecla torna o perfil "Personalizado", como no F10;
  - DualSense e DualShock 4: gatilhos adaptáveis, força, barra de luz, vibração háptica e ganho;
  - **teste de controle**: botões, gatilhos e analógicos ao vivo. Cada botão fica verde depois de apertado, para conferir se todos funcionam, e há um teste de vibração.

  Os arquivos são gravados como o LARP grava: `controls.ini` linha a linha, com comentários e apelidos de tecla, e `menu_style.ini` em ordem alfabética. A cópia anterior fica em `.bak`. A lista de ações e de teclas vem do código-fonte do LARP City v1.3.0.
- **Mudanças feitas no F10 aparecem no VIceStation.** O VIceStation acompanha `settings.ini`, `controls.ini` e `menu_style.ini`, e as páginas Ajustes do jogo e Controles se atualizam sozinhas, inclusive com o jogo aberto (aí só mostram; para editar pelo VIceStation, feche o jogo).
- **Atualizações:** com o LARP em dia, o botão principal passa a ser **Procurar atualizações**, com a data da última verificação e o resultado ("Nenhuma versão nova"). Reinstalar fica como opção secundária.

### Corrigido
- **Ícones dos botões escolhidos no F10 não valiam.** O `launch.ps1` oficial fixa `LARP_PROMPTS=auto` no ambiente, e o ambiente vence a escolha do menu. Quando um estilo é escolhido, o VIceStation abre o jogo por `bin\launch-vicestation.ps1`, uma cópia do `launch.ps1` sem essa única linha, refeita a cada abertura e apagada ao voltar para "Automático". Vale o mesmo para os gatilhos adaptáveis desligados (`LARP_DS_TRIGGERS`). O `launch.ps1` original não é alterado.
- O Solucionador reconhece "device removed" também com os códigos `0x887A0006` e `0x887A0001` e escrito com espaço, como aparece no `crashes.log` real.
- `settings.ini` gravado em UTF-16 passa a ser lido, como o LARP lê.

### Conquistas
Continuam fora, agora com o motivo verificado e mostrado na aba:
- o LARP City v1.3.0 não implementa a Xbox Network, então os eventos de conquista que o jogo envia não chegam a lugar nenhum que o VIceStation consiga ler;
- os saves do jogo são criptografados, com entropia de 8 bits por byte, então também não dá para tirar estatísticas deles;
- desbloquear conquistas na conta Xbox a partir do LARP não é feito.

## 0.6.0
### Adicionado
- **Ajustes do jogo** (página nova): as configurações do menu F10 do LARP City, gravadas no `data\7952987A\settings.ini` da instalação. São 22 ajustes de imagem organizados em grupos e em português, com descrição e quando cada um vale ("na hora", "recria a imagem" ou "na próxima abertura"):
  - upscaler (DLSS, FSR, DittoSR), modo e nitidez;
  - geração de quadros (2x a 6x), gerador (DLSS, FSR, MVFG, DittoSR) e NVIDIA Reflex;
  - resolução, detalhe das texturas, TAA, desfoque de movimento, gamma, exposição, HUD, primeira pessoa e outros;
  - os 81 ajustes que o próprio LARP marca como "não testados" ficam numa seção recolhida, com aviso e busca.

  O arquivo é editado como o F10 faz: só a linha alterada muda, os comentários e as chaves desconhecidas são mantidos, as chaves antigas renomeadas são reconhecidas e a versão anterior fica em `settings.ini.bak`. A edição fica bloqueada com o jogo aberto. `frame_rate` aparece travado, porque o `launch.ps1` usa o valor do `options.ini` (Meu jogo). A lista de ajustes vem do código-fonte do LARP City v1.3.0.
- **Solucionador** (página nova), baseado no guia de erros comuns do LARP City:
  - **Último fechamento:** quando o jogo fecha com erro, o VIceStation lê o código de saída, o `play.log` e o `crashes.log`, identifica o problema e abre o Solucionador sozinho. Problemas reconhecidos:
    - `-2005270523` / `0x887A0005` (Device Removed);
    - `-1073741819` no `amdxc64.dll` (RX 9060 XT, 9070 e 9070 XT);
    - `-1073740791` WaterTarget (GPU errada ou sem VRAM);
    - `-2147483645`: falta o `ttdb_graphics.ttpf`, ou resolução personalizada;
    - "no replacement shaders" (pacote incompleto).
  - **Correções com um clique:**
    - **shader heap NVIDIA:** abre um PowerShell de administrador que roda `larp.exe nv-profile --mb 1024` em placas de até 10 GB ou `--mb 2048` acima disso, e depois confere o resultado no driver;
    - perfil Series S e `stream_budget` 2500 ou 2000;
    - preferência de GPU de alto desempenho do Windows para o `larp.exe`;
    - limpar o cache de shaders (com confirmação);
    - voltar a resolução ao padrão;
    - pacote de logs pelo `larp.exe zip-logs`.
  - **Verificação preventiva:** confere o shader heap NVIDIA, a VRAM com o perfil e o `stream_budget`, PCs com duas placas de vídeo e o banco de texturas do jogo, antes de o jogo fechar.
  - **Antes de jogar:** numa placa NVIDIA com o shader heap ainda no padrão do driver, o VIceStation oferece a correção antes de iniciar (uma vez por sessão; cancelar inicia o jogo normalmente).
- O VIceStation **minimiza ao iniciar o jogo** e volta quando o jogo fecha, mostrando o resultado. Pode ser desligado em Configurações → Meu jogo.

### Alterado
- A instalação do LARP City vai sempre para uma pasta de nome fixo: **`Larp AMD`**, **`Larp NVIDIA`** ou **`Larp Intel Arc`**. Ao atualizar, a versão atual é renomeada para `Larp AMD (v1.3.0 anterior)`; nada é apagado, e se a troca falhar a pasta original volta ao lugar. Uma pasta com esse nome que não seja uma instalação do LARP é recusada.
- Logo e tela inicial: "VIceStation · LAUNCHER" no lugar de "LARP CITY LAUNCHER".
- Abaixo de 1500 px de largura, a barra superior esconde os ícones para os 9 itens caberem numa linha.

### Corrigido
- O workflow de release criava duas releases para a mesma tag, com só o `.blockmap` anexado. Agora o electron-builder só gera os arquivos, e a release é criada uma vez pelo `gh`, com as notas do CHANGELOG.

## 0.5.0
Primeira versão publicada no GitHub (github.com/Nicknrss/VIceStation). Inclui tudo da 0.2.9, que não chegou a ser publicada.

### Adicionado
- **Saves:** lista os saves reais da instalação do LARP City (`data\7952987A\saves`) no formato do próprio LARP: nome de exibição, nome interno, data, tamanho, arquivos e número da gravação, além do tamanho do armazenamento do jogo (`storage\`). Somente leitura.
- **Backups:**
  - backup manual com observação, num `.zip` da pasta `7952987A` inteira (`saves\` e `storage\` juntos, como o LARP exige), conferido e registrado com SHA-256;
  - restaurar com um clique: confere o SHA-256, cria antes um backup de segurança dos saves atuais, extrai numa pasta temporária e só troca depois de validar (com volta atrás se a troca falhar);
  - apagar backup com confirmação;
  - pasta dos backups configurável (padrão `%APPDATA%\vice-station\backups`), com espaço livre;
  - **backup automático antes de jogar**, só quando os saves mudaram desde o último, mantendo os N mais recentes desse tipo (3 a 50; padrão 10). Backups manuais e de segurança nunca são apagados automaticamente;
  - backups e restauração bloqueados com o jogo aberto.

### Alterado
- O nome do app passa a ser **VIceStation** em todo lugar (janela, interface, instalador `VIceStation-Setup.exe`, atalhos, README). A pasta de dados continua `%APPDATA%\vice-station`, agora fixada no código, então nenhuma configuração se perde.
- Repositório renomeado para `Nicknrss/VIceStation`; a atualização automática do app usa as releases dele.

### Corrigido
- Testes estáveis no GitHub Actions: arquivos de teste em série, caminhos temporários completos (o runner usa nomes curtos 8.3) e espera pelo efeito do clique.
- Tamanhos abaixo de 1 MB apareciam como "0 MB".

## 0.2.9 (não publicada)
### Adicionado
- **Baixar e instalar o LARP City.** O VIceStation consulta as releases oficiais de `github.com/larpcity/larp`, identifica a placa de vídeo (NVIDIA, AMD ou Intel Arc) e oferece a build **FULL** certa. O usuário escolhe a pasta de instalação, com espaço livre e espaço necessário mostrados antes. A instalação:
  - baixa para uma pasta temporária no mesmo disco, com progresso e botão Cancelar;
  - confere o SHA-256 do arquivo com o publicado pelo GitHub;
  - extrai com o `tar.exe` do Windows e valida o `BUILD.txt` (FULL, fabricante esperado, SHA-256 do `larp.exe`, arquivos obrigatórios);
  - só então move para `<pasta>\LarpCity <versão> <fabricante>` e passa a usar essa instalação;
  - em qualquer falha ou cancelamento, apaga os temporários e não altera nada.
- **Migração de saves e configurações:** ao instalar uma versão nova, copia `data\`, `controls.ini`, `game-dir.txt` e os valores do `options.ini` da instalação atual. A instalação anterior não é alterada.
- **Página Atualizações funcional:** versão instalada × mais recente para a sua placa, novidades da release, histórico com links para o GitHub, opção de mostrar builds de teste e dados guardados para uso sem internet.
- Onboarding: na etapa Compatibilidade, escolha entre **Baixar e instalar** e **Já tenho instalado**.
- **Atualização do próprio VIceStation** (electron-updater + GitHub Releases de `Nicknrss/VIceStation`). Em Configurações: versão atual, Verificar agora, novidades, progresso do download e Reiniciar e atualizar. A verificação ao abrir pode ser desligada, e nada é baixado nem instalado sem confirmação.
- Arquivos do repositório no GitHub: README com capturas de tela, LICENSE (GPL-3.0), workflows de CI e de release (gera `VIceStation-Setup.exe` e `latest.yml` a partir de uma tag `vX.Y.Z`), modelos de issue e `docs/RELEASING.md`.
- Suporte a builds Intel Arc no `BUILD.txt` e na recomendação de build.

### Corrigido
- Páginas internas (Meu jogo, Atualizações, Conquistas, Backups, Saves e Configurações) ficavam presas à esquerda em tela cheia; agora ficam centralizadas, com o título alinhado aos cartões.
- O cabeçalho do onboarding mostrava o nome da etapa sempre em inglês.

## 0.2.8
### Adicionado
- **Iniciar o jogo de verdade.** O botão Jogar (Visão geral e Meu jogo) executa o `bin\launch.ps1` oficial do LARP City com o perfil escolhido (`-SeriesS` para Series S). Antes de iniciar, o app:
  - lê o `BUILD.txt` e confere o SHA-256 real do `bin\larp.exe`; se não conferir, não inicia;
  - confirma que o `Game_Scarlett_Master.exe` existe;
  - grava o `game-dir.txt` executando o `bin\configure.ps1 -GameDir`, quando ele falta ou aponta para outra pasta;
  - verifica se o jogo já está aberto (`larp.exe` ou `game_scarlett_master.exe`);
  - avisa se a build é de outro fabricante que não o da placa de vídeo.
- Estado do jogo em tempo real (em execução, aberto por fora, última sessão com duração e código de saída) e falhas imediatas do `launch.ps1` mostradas com a mensagem do script.
- Nova etapa **Compatibilidade** no onboarding (6 etapas): build recomendada pelo fabricante da GPU, seleção e validação da pasta do LARP e escolha do perfil. Series S é recomendado para placas de 6 a 12 GB de VRAM, como indica o README do LARP.
- **Meu jogo**: versão, fabricante, pacote FULL/UPDATE, commit e integridade da build; `game-dir.txt`; perfil; editor do `options.ini` (`frame_rate`, `stream_budget` e `fsr_fg_version` nas builds AMD) com validação idêntica à do `launch.ps1`, comentários preservados e cópia `options.ini.bak`; visualização do `logs\play.log`.
- **Nova identidade visual**: monograma "VC" minimalista inspirado no logotipo oficial, na barra superior, nas boas-vindas e na Visão geral, com acabamento prateado que acompanha os temas claro e escuro.
- **Ícone do app** (janela, barra de tarefas, executável e instalador), gerado por `npm run icon` a partir do mesmo desenho.
- Instalador com o nome `VIceStation-Setup.exe`, atalhos na área de trabalho e no menu Iniciar e preservação dos dados do usuário na desinstalação.

### Corrigido
- A barra de navegação quebrava em duas linhas em janelas de 1240 px.

## 0.2.7
### Corrigido
- **Painel "morto" ao reabrir o app (cenário B).** Na 0.2.6, `renderer.js` chamava `openDashboard()` → `navigate()` antes de declarar `const pageKeys`; o `ReferenceError` interrompia o script e os cliques da navegação, do tema e o acompanhamento do tema do Windows nunca eram registrados. A inicialização foi reescrita: o estado `onboarding.completed` gravado pelo main process é a única fonte da verdade, e a tela (assistente ou painel) é derivada dele.
- Concluir o onboarding grava primeiro e só então troca de tela; se a gravação falhar, o erro aparece no assistente em vez de uma tela vazia.
- VRAM detectada corretamente acima de 4 GB (lida de `HardwareInformation.qwMemorySize` no registro; o `AdapterRAM` do WMI é limitado a 4 GB).
- Fabricante da GPU identificado pelo ID PCI (VEN_10DE/VEN_1002/VEN_8086), não só pelo nome.
- Traduções de "Backups" em vários idiomas diziam "Backups e saves"; as páginas agora são separadas.

### Alterado
- Migração para **React 19 + TypeScript + Vite**. Estrutura: `electron/` (main process), `src/` (interface), `shared/` (tipos comuns).
- Configurações saíram do `localStorage` do renderer para `%APPDATA%/vice-station/settings.json`, gravado pelo main process com escrita atômica. Um arquivo corrompido é preservado como `settings.corrupt-<data>.json`.
- **Importação automática dos dados da 0.2.6** (idioma, executável, tema, hardware e conclusão do onboarding), incluindo a conversão do formato antigo das informações de hardware.
- CSS consolidado: as camadas de patches 0.2.1–0.2.5 viraram um único arquivo com variáveis de tema. O tema escolhido passa para `nativeTheme`, então o Mica acompanha o tema claro ou escuro. Sem Mica (Windows 10), é usado um fundo grafite sólido.
- O seletor de idioma mostra a porcentagem traduzida dos idiomas parciais.

### Adicionado
- Log de diagnóstico em `%APPDATA%/vice-station/logs/vice-station.log` (rotação em 1 MB), com erros do main process, do renderer e das chamadas IPC.
- Configurações: tema (claro, escuro ou sistema), idioma, informações do sistema com nova detecção, visualização dos logs e abertura da pasta, refazer o onboarding e informações da versão.
- Meu jogo: verifica se o executável salvo ainda existe, permite alterá-lo e mostrá-lo na pasta.
- Segurança: `sandbox`, `contextIsolation`, verificação de origem em cada handler IPC, CSP no build de produção, navegação externa bloqueada, instância única.
- Tela de erro (ErrorBoundary) com registro no log e botão para recarregar.
- Testes de ponta a ponta com Playwright no Electron real (`npm test`).

## 0.2.6
- Corrigida e simplificada a transição do assistente para o painel principal.
- A inicialização com configuração já concluída reutiliza o mesmo fluxo de abertura do painel.
- Persistência local das informações detectadas do sistema entre sessões.
- Versão exibida no rodapé e nas páginas internas alinhada para 0.2.6.

## 0.2.5
- Corrigida a transição da configuração inicial para o painel principal.
- O painel agora abre mesmo quando o marcador de versão salvo é de uma versão anterior.
- Corrigido o layout de largura do painel: removida a coluna vazia reservada para uma barra lateral inexistente.
- Adicionado tratamento de falhas ao atualizar a visão geral, evitando que um erro secundário bloqueie a abertura do app.

## 0.2.4
- Reforçada a validação do executável: caminho absoluto, resolução do caminho real, nome esperado, arquivo regular e tamanho mínimo.
- A validação agora devolve o caminho canônico e informa explicitamente que não verifica licença nem integridade completa.
- Detecção de GPU agora consulta nome, memória reportada, driver e identificador PnP (os dados extras ficam disponíveis para etapas futuras).
- Corrigido o modo de aparência “Seguir o sistema”, com preferência persistente e atualização quando o tema do Windows muda.
- Páginas de Atualizações, Conquistas, Backups e Saves agora explicam suas limitações individualmente, sem sugerir que as funções já existem.
- Adicionada opção para refazer o assistente inicial nas Configurações.
- Corrigidos os marcadores de versão visíveis para 0.2.4.
