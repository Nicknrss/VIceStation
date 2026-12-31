//! O VIce Codex sem janela, para a aba do VIceStation. O leitor de saves, as metas, as marcações, o celular e os
//! consoles são os arquivos do próprio app (src-tauri/src), compilados como estão.
//!
//! Um JSON por linha. Entra {"id", "cmd", "args"}; sai {"id", "ok"} ou {"id", "error"}, e avisos {"event", "payload"}.
//! Fecha sozinho quando a entrada fecha: não sobra nada aberto se o VIceStation cair.

#[path = "../../src-tauri/src/completion.rs"]
mod completion;
#[path = "../../src-tauri/src/consoles.rs"]
mod consoles;
#[path = "../../src-tauri/src/finished.rs"]
mod finished;
#[allow(dead_code)]
#[path = "../../src-tauri/src/net.rs"]
mod net;
#[path = "../../src-tauri/src/phone.rs"]
mod phone;
#[path = "../../src-tauri/src/save.rs"]
mod save;
#[path = "../../src-tauri/src/shown.rs"]
mod shown;
#[path = "../../src-tauri/src/state.rs"]
mod state;
#[path = "../../src-tauri/src/store.rs"]
mod store;

use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use state::{Cache, Settings, State as View};
use std::io::{BufRead, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};

struct App {
    settings: Mutex<Settings>,
    cache: Mutex<Cache>,
    file: PathBuf,
    station_dir: PathBuf,
    images: PathBuf,
    store: store::Store,
    saves: AtomicU64,
}
impl App {
    fn home(&self) -> &Path {
        self.file.parent().unwrap()
    }
}

fn view(app: &App) -> View {
    let settings = app.settings.lock().unwrap().clone();
    state::build(settings, &app.station_dir, app.home(), &mut app.cache.lock().unwrap())
}

/// Desfaz o encodeURIComponent (usado pelo celular).
fn decode_url(s: &str) -> String {
    let b = s.as_bytes();
    let (mut out, mut i) = (Vec::with_capacity(b.len()), 0);
    while i < b.len() {
        let code = (b[i] == b'%').then(|| b.get(i + 1..i + 3)).flatten().and_then(|h| std::str::from_utf8(h).ok()).and_then(|h| u8::from_str_radix(h, 16).ok());
        out.push(code.unwrap_or(b[i]));
        i += if code.is_some() { 3 } else { 1 };
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn run(handle: &AppHandle, cmd: &str, args: &Value) -> Result<Value, String> {
    let app = handle.state::<App>();
    let helper = handle.state::<consoles::Helper>();
    let text = |k: &str| args[k].as_str().map(str::to_string);
    let need = |k: &str| text(k).ok_or(format!("falta {k}"));
    let out = |v: Result<Value, serde_json::Error>| v.map_err(|e| e.to_string());
    match cmd {
        "get_state" => out(serde_json::to_value(view(&app))),
        "search_saves" => {
            state::ports(true);
            out(serde_json::to_value(view(&app)))
        }
        "set_settings" => {
            let settings: Settings = serde_json::from_value(args["settings"].clone()).map_err(|e| e.to_string())?;
            store::write(&app.file, &serde_json::to_vec_pretty(&settings).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
            *app.settings.lock().unwrap() = settings;
            app.saves.fetch_add(1, Ordering::Relaxed);
            out(serde_json::to_value(view(&app)))
        }
        // a imagem vai pelo disco: o VIceStation a entrega à tela
        "game_art" => {
            let art = state::station(&app.station_dir).and_then(|s| s.game_exe).and_then(|e| state::game_art(&e));
            let Some(bytes) = art else { return Ok(Value::Null) };
            let file = app.images.join("game-art");
            store::write(&file, &bytes).map_err(|e| e.to_string())?;
            Ok(json!(file))
        }
        "image" => {
            let url = need("url")?;
            let mime = net::image(&url, &app.images).ok_or("imagem indisponível")?.1;
            let name: String = Sha256::digest(url.as_bytes()).iter().map(|b| format!("{b:02x}")).collect();
            Ok(json!({ "file": app.images.join(name), "mime": mime }))
        }
        "fetch_text" => net::text(&need("url")?).map(Value::String),
        "console_start" => consoles::start(handle, app.home(), &need("which")?, text("host")).map(|_| Value::Null),
        "console_pick" => {
            consoles::pick(&helper, &need("user")?);
            Ok(Value::Null)
        }
        "console_cancel" => {
            consoles::cancel(&helper);
            Ok(Value::Null)
        }
        "console_forget" => {
            consoles::cancel(&helper);
            consoles::forget(app.home(), &need("which")?);
            out(serde_json::to_value(view(&app)))
        }
        "store_get" => out(serde_json::to_value(app.store.all())),
        "store_put" => {
            let done = app.store.put(&need("key")?, args["rev"].as_u64().ok_or("falta rev")?, args["value"].clone())?;
            // outra janela do Codex pode estar aberta
            let _ = handle.emit("store-changed", ());
            out(serde_json::to_value(done))
        }
        "phone_info" => out(serde_json::to_value(phone::info(handle))),
        "phone_set" => phone::set(handle, args["on"] == true).and_then(|i| out(serde_json::to_value(i))),
        _ => Err("comando desconhecido".into()),
    }
}

/// Avisa quando o jogo grava um save, ou quando o VIceStation troca de port ou anota uma conquista.
fn watch(handle: AppHandle) {
    let app = handle.state::<App>();
    let mut last = None;
    loop {
        let settings = app.settings.lock().unwrap().clone();
        let now = Some(state::signature(&settings, &app.station_dir, app.home()));
        if last.is_some() && now != last {
            app.saves.fetch_add(1, Ordering::Relaxed);
            let _ = handle.emit("saves-changed", ());
        }
        last = now;
        std::thread::sleep(Duration::from_secs(3));
    }
}

fn say(v: &Value) {
    let mut out = std::io::stdout().lock();
    if writeln!(out, "{v}").and_then(|_| out.flush()).is_err() {
        std::process::exit(0);
    }
}

/// vicecodex-engine <tela> <recursos> <pasta própria> <pasta do VIceStation> <cache de imagens>
fn main() {
    let dirs: Vec<PathBuf> = std::env::args_os().skip(1).map(PathBuf::from).collect();
    let [web, resources, home, station_dir, images] = dirs.try_into().unwrap_or_else(|_| {
        eprintln!("uso: vicecodex-engine <tela> <recursos> <pasta própria> <pasta do VIceStation> <imagens>");
        std::process::exit(2)
    });
    let handle = AppHandle::new(resources, web, Box::new(|event, payload| say(&json!({ "event": event, "payload": payload }))));
    let file = home.join("settings.json");
    let settings = std::fs::read(&file).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default();
    handle.manage(consoles::Helper::default());
    handle.manage(phone::Phone::default());
    handle.manage(App { settings: Mutex::new(settings), cache: Mutex::default(), store: store::Store::open(home.join("progress.json")), saves: AtomicU64::new(1), file, station_dir, images });
    phone::resume(&handle);
    let watched = handle.clone();
    std::thread::spawn(move || watch(watched));
    for line in std::io::stdin().lock().lines().map_while(Result::ok) {
        let Ok(ask) = serde_json::from_str::<Value>(&line) else { continue };
        let handle = handle.clone();
        std::thread::spawn(move || {
            let id = ask["id"].clone();
            say(&match run(&handle, ask["cmd"].as_str().unwrap_or_default(), &ask["args"]) {
                Ok(v) => json!({ "id": id, "ok": v }),
                Err(e) => json!({ "id": id, "error": e }),
            });
        });
    }
    consoles::cancel(&handle.state::<consoles::Helper>());
}
