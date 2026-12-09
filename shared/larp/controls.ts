/**
 * Controles de teclado e mouse do LARP City (controls.ini e F10 → Controles), extraídos de
 * github.com/larpcity/larp, tag v1.3.0: crates/larp-hle/src/modules/gameinput/mouse.rs
 * (CONTROLS, CLASSIC_PRESET e parse_vk). LARP City: GPL-3.0. Gerado automaticamente.
 *
 * Os nomes do controls.ini seguem os botões do controle (ex.: `sprint` envia o A do Xbox, que no
 * esquema Default do jogo é pular); por isso o rótulo de cada ação vem do próprio LARP.
 */
export interface LarpControlDef {
  key: string;
  aliases: string[];
  label: string;
  about: string;
  /** Tecla padrão embutida (sem controls.ini). */
  default: string;
}

export const LARP_CONTROLS: LarpControlDef[] = [
  {
    "key": "move_up",
    "aliases": [
      "moveup"
    ],
    "label": "Move forward / Gas",
    "about": "Move forward on foot. Gas in a vehicle only with Keyboard driving on (Vehicle section; applies after a restart); otherwise LMB.",
    "default": "W"
  },
  {
    "key": "move_down",
    "aliases": [
      "movedown"
    ],
    "label": "Move backward / Brake",
    "about": "Move backward on foot. Brake/reverse in a vehicle only with Keyboard driving on (Vehicle section; applies after a restart); otherwise RMB.",
    "default": "S"
  },
  {
    "key": "move_left",
    "aliases": [
      "moveleft"
    ],
    "label": "Move left / Steer left",
    "about": "Strafe left on foot, or steer left in a vehicle.",
    "default": "A"
  },
  {
    "key": "move_right",
    "aliases": [
      "moveright"
    ],
    "label": "Move right / Steer right",
    "about": "Strafe right on foot, or steer right in a vehicle.",
    "default": "D"
  },
  {
    "key": "sprint",
    "aliases": [
      "a"
    ],
    "label": "Jump / Confirm (A)",
    "about": "Default game layout: jump on foot, confirm in menus, handbrake in vehicles.",
    "default": "Shift"
  },
  {
    "key": "jump",
    "aliases": [
      "x"
    ],
    "label": "Melee (X)",
    "about": "Default game layout: melee on foot and contextual actions.",
    "default": "Space"
  },
  {
    "key": "reload",
    "aliases": [
      "b"
    ],
    "label": "Crouch / Back (B)",
    "about": "Default game layout: crouch on foot and go back in menus.",
    "default": "R"
  },
  {
    "key": "enter_vehicle",
    "aliases": [
      "y"
    ],
    "label": "Enter / Hijack (Y)",
    "about": "Xbox Y: enter, hijack, or exit vehicles.",
    "default": "F"
  },
  {
    "key": "interact",
    "aliases": [],
    "label": "Interact (D-pad Right)",
    "about": "Context interact action (also drives D-pad Right).",
    "default": "E"
  },
  {
    "key": "weapon_wheel",
    "aliases": [
      "lb"
    ],
    "label": "Weapon wheel (LB)",
    "about": "Left bumper: hold to open the weapon/item wheel.",
    "default": "Tab"
  },
  {
    "key": "cover",
    "aliases": [
      "rb"
    ],
    "label": "Cover / Next inventory (RB)",
    "about": "Take cover on foot, switch inventory panels while holding the wheel key, fire from vehicles.",
    "default": "Q"
  },
  {
    "key": "crouch",
    "aliases": [
      "ls"
    ],
    "label": "Sprint / Horn (LS)",
    "about": "Default game layout: sprint on foot, horn in vehicles.",
    "default": "Ctrl"
  },
  {
    "key": "look_behind",
    "aliases": [
      "rs"
    ],
    "label": "Look behind (RS)",
    "about": "Right stick click: look behind you. An unassigned middle click also sends this input.",
    "default": "C"
  },
  {
    "key": "focus",
    "aliases": [],
    "label": "Focus / Special (LS+RS)",
    "about": "Presses LS + RS together in one button (CapsLock, Mouse4, Mouse5, or any key).",
    "default": "CapsLock"
  },
  {
    "key": "menu",
    "aliases": [
      "start"
    ],
    "label": "Pause / Menu (Start)",
    "about": "Open the pause menu.",
    "default": "Esc"
  },
  {
    "key": "view",
    "aliases": [
      "back",
      "select"
    ],
    "label": "Camera / View (Back)",
    "about": "Cycle camera distance or view mode.",
    "default": "V"
  },
  {
    "key": "dpad_up",
    "aliases": [
      "dpadup"
    ],
    "label": "D-pad Up (Phone)",
    "about": "D-pad Up: phone / menu up.",
    "default": "Up"
  },
  {
    "key": "dpad_down",
    "aliases": [
      "dpaddown"
    ],
    "label": "D-pad Down",
    "about": "D-pad Down: character switch / menu down.",
    "default": "Down"
  },
  {
    "key": "dpad_left",
    "aliases": [
      "dpadleft"
    ],
    "label": "D-pad Left",
    "about": "D-pad Left: context action / menu left.",
    "default": "Left"
  },
  {
    "key": "dpad_right",
    "aliases": [
      "dpadright"
    ],
    "label": "D-pad Right",
    "about": "D-pad Right: interact / menu right.",
    "default": "Right"
  },
  {
    "key": "shoot_key",
    "aliases": [
      "rt"
    ],
    "label": "Shoot fallback (RT)",
    "about": "Keyboard fallback for Right Trigger (LMB always fires/accelerates).",
    "default": "X"
  },
  {
    "key": "aim_key",
    "aliases": [
      "lt"
    ],
    "label": "Aim fallback (LT)",
    "about": "Keyboard fallback for Left Trigger (RMB always aims/brakes).",
    "default": "Z"
  },
  {
    "key": "handbrake",
    "aliases": [],
    "label": "Driving handbrake (A)",
    "about": "Vehicle handbrake when keyboard_driving=1 (yields to X in Cinematic Camera for Auto Drive).",
    "default": "Space"
  },
  {
    "key": "right_stick_mouse",
    "aliases": [
      "rightstickmouse"
    ],
    "label": "Mouse -> Right stick",
    "about": "Hold under LARP_MOUSE_CAMERA=direct to steer the 360-degree Right Stick with mouse (minigames).",
    "default": "Alt"
  },
  {
    "key": "walk",
    "aliases": [],
    "label": "Walk (hold)",
    "about": "Hold to walk slowly: the left stick is shortened to walk_scale (LARP_WALK_SCALE, 0.4). Unbound unless set here or by LARP_WALK_KEY.",
    "default": "none"
  },
  {
    "key": "horn",
    "aliases": [],
    "label": "Horn (in vehicle)",
    "about": "Hold to sound the horn while driving (presses LS; needs keyboard_driving). Replaces that key's on-foot action in a vehicle. Unbound by default.",
    "default": "none"
  },
  {
    "key": "radio_wheel",
    "aliases": [],
    "label": "Radio / vehicle menu (in vehicle)",
    "about": "While driving (keyboard_driving): D-pad Left, which is radio on foot and the indicator / vehicle menu at the wheel. Replaces that key's on-foot action in a vehicle. Unbound by default.",
    "default": "none"
  },
  {
    "key": "headlights",
    "aliases": [],
    "label": "Headlights (in vehicle)",
    "about": "While driving (keyboard_driving): toggles headlights (presses X; also duck if held). Replaces that key's on-foot action in a vehicle. Unbound by default.",
    "default": "none"
  },
  {
    "key": "left_stick_drag",
    "aliases": [],
    "label": "Puzzle drag: left stick (hold)",
    "about": "For left-stick puzzles, hold the binding and move the mouse. Releasing it centers the stick. Classic PC uses Mouse4.",
    "default": "none"
  },
  {
    "key": "right_stick_drag",
    "aliases": [],
    "label": "Puzzle drag: right stick (R icon)",
    "about": "When a puzzle shows the R stick icon, hold R or Mouse5 and move the mouse. Releasing it centers the stick. The binding can be changed here.",
    "default": "none"
  },
  {
    "key": "flight_throttle_up",
    "aliases": [
      "flightthrottleup"
    ],
    "label": "Aircraft: throttle up / climb",
    "about": "Pilot seat only: plane throttle, helicopter climb (Right Trigger). Replaces the key's normal action while flying. Unbound by default (Classic PC profile: W, Num+).",
    "default": "none"
  },
  {
    "key": "flight_throttle_down",
    "aliases": [
      "flightthrottledown"
    ],
    "label": "Aircraft: throttle down / descend",
    "about": "Pilot seat only: plane brake / reverse, helicopter descend (Left Trigger). Unbound by default (Classic PC profile: S, Num-).",
    "default": "none"
  },
  {
    "key": "flight_yaw_left",
    "aliases": [
      "flightyawleft"
    ],
    "label": "Aircraft: yaw left (X)",
    "about": "Pilot seat only: yaw / rudder left (sends X, the game's aircraft scheme). Unbound by default (Classic PC profile: A, Num7).",
    "default": "none"
  },
  {
    "key": "flight_yaw_right",
    "aliases": [
      "flightyawright"
    ],
    "label": "Aircraft: yaw right (B)",
    "about": "Pilot seat only: yaw / rudder right (sends B, the game's aircraft scheme). Unbound by default (Classic PC profile: D, Num9).",
    "default": "none"
  },
  {
    "key": "flight_pitch_down",
    "aliases": [
      "flightpitchdown"
    ],
    "label": "Aircraft: pitch forward (nose down)",
    "about": "Pilot seat only: left stick forward. Unbound by default (Classic PC profile: Num8, I).",
    "default": "none"
  },
  {
    "key": "flight_pitch_up",
    "aliases": [
      "flightpitchup"
    ],
    "label": "Aircraft: pitch back (nose up)",
    "about": "Pilot seat only: left stick back (lift off / climb). Unbound by default (Classic PC profile: Num5, K).",
    "default": "none"
  },
  {
    "key": "flight_roll_left",
    "aliases": [
      "flightrollleft"
    ],
    "label": "Aircraft: roll left",
    "about": "Pilot seat only: left stick left. Unbound by default (Classic PC profile: Num4, J).",
    "default": "none"
  },
  {
    "key": "flight_roll_right",
    "aliases": [
      "flightrollright"
    ],
    "label": "Aircraft: roll right",
    "about": "Pilot seat only: left stick right. Unbound by default (Classic PC profile: Num6, L).",
    "default": "none"
  },
  {
    "key": "flight_fire",
    "aliases": [
      "flightfire"
    ],
    "label": "Aircraft: fire (RB)",
    "about": "Pilot seat only: fire the aircraft's weapons (sends RB, the game's aircraft scheme). Unbound by default (Classic PC profile: Space, Num0).",
    "default": "none"
  },
  {
    "key": "flight_gear",
    "aliases": [
      "flightgear"
    ],
    "label": "Aircraft: landing gear (L3)",
    "about": "Pilot seat only: landing gear (sends Left Stick click). Unbound by default (Classic PC profile: G).",
    "default": "none"
  }
];

/** Chaves de atalho fora do F10 que o LARP também lê como teclas. */
export const LARP_EXTRA_BINDINGS = ['melee', 'confirm', 'cancel', 'pause', 'map'];

/** O perfil "Classic PC" (padrão): as teclas que ele grava no controls.ini. */
export const LARP_CLASSIC_PRESET: [string, string][] = [["move_up", "W"], ["move_down", "S"], ["move_left", "A"], ["move_right", "D"], ["walk", "G"], ["sprint", "SPACE"], ["jump", "B"], ["crouch", "SHIFT"], ["reload", "CTRL"], ["enter_vehicle", "F, E"], ["interact", "none"], ["weapon_wheel", "TAB"], ["cover", "Q, MOUSE3"], ["look_behind", "C"], ["focus", "CAPSLOCK"], ["confirm", "ENTER"], ["cancel", "BACKSPACE"], ["view", "V, M"], ["menu", "ESC"], ["pause", "P"], ["map", "none"], ["dpad_up", "UP, T"], ["dpad_down", "DOWN"], ["dpad_left", "LEFT"], ["dpad_right", "RIGHT"], ["aim_key", "Z"], ["shoot_key", "X"], ["handbrake", "SPACE"], ["right_stick_mouse", "ALT"], ["horn", "G"], ["radio_wheel", "Q"], ["headlights", "H"], ["left_stick_drag", "MOUSE4"], ["right_stick_drag", "R, MOUSE5"], ["flight_throttle_up", "W, NUMADD"], ["flight_throttle_down", "S, NUMSUBTRACT"], ["flight_yaw_left", "A, NUM7"], ["flight_yaw_right", "D, NUM9"], ["flight_pitch_down", "NUM8, I"], ["flight_pitch_up", "NUM5, K"], ["flight_roll_left", "NUM4, J"], ["flight_roll_right", "NUM6, L"], ["flight_fire", "SPACE, NUM0"], ["flight_gear", "G"]];

/** Nomes de tecla aceitos (além de letras e números e de 0xNN). */
export const LARP_KEY_NAMES: string[] = ["MOUSE1", "MOUSE2", "MOUSE3", "MOUSE4", "MOUSE5", "SPACE", "SHIFT", "LSHIFT", "RSHIFT", "CTRL", "LCTRL", "RCTRL", "ALT", "LALT", "RALT", "TAB", "ENTER", "ESC", "BACKSPACE", "UP", "DOWN", "LEFT", "RIGHT", "CAPSLOCK", "INSERT", "DELETE", "HOME", "END", "PAGEUP", "PAGEDOWN", "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12", "NUM0", "NUM1", "NUM2", "NUM3", "NUM4", "NUM5", "NUM6", "NUM7", "NUM8", "NUM9", "NUMMULTIPLY", "NUMADD", "NUMSUBTRACT", "NUMDECIMAL", "NUMDIVIDE", "MINUS", "EQUALS", "COMMA", "PERIOD", "SLASH", "SEMICOLON", "LBRACKET", "RBRACKET", "BACKSLASH", "GRAVE", "QUOTE"];
