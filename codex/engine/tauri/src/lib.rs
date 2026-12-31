//! O mínimo do Tauri para compilar o código do VIce Codex sem janela: estado, avisos, pasta de recursos e os arquivos da tela.

use serde::Serialize;
use std::any::{Any, TypeId};
use std::collections::HashMap;
use std::ops::Deref;
use std::path::PathBuf;
use std::sync::{Arc, RwLock};

type Shared = &'static (dyn Any + Send + Sync);
type Send_ = Box<dyn Fn(&str, serde_json::Value) + Send + Sync>;

struct Inner {
    managed: RwLock<HashMap<TypeId, Shared>>,
    resources: PathBuf,
    web: PathBuf,
    send: Send_,
}
#[derive(Clone)]
pub struct AppHandle(Arc<Inner>);

pub struct State<T: 'static> {
    held: &'static T,
}
impl<T> Deref for State<T> {
    type Target = T;
    fn deref(&self) -> &T {
        self.held
    }
}

impl AppHandle {
    pub fn new(resources: PathBuf, web: PathBuf, send: Send_) -> Self {
        Self(Arc::new(Inner { managed: RwLock::default(), resources, web, send }))
    }
    /// Vive até o programa terminar.
    pub fn manage<T: Send + Sync + 'static>(&self, value: T) {
        self.0.managed.write().unwrap().insert(TypeId::of::<T>(), Box::leak(Box::new(value)));
    }
    pub fn asset_resolver(&self) -> Assets {
        Assets(self.0.web.clone())
    }
}

pub struct Paths(PathBuf);
impl Paths {
    pub fn resource_dir(&self) -> Result<PathBuf, ()> {
        Ok(self.0.clone())
    }
}

pub trait Manager {
    fn path(&self) -> Paths;
    fn state<T: Send + Sync + 'static>(&self) -> State<T>;
}
impl Manager for AppHandle {
    fn path(&self) -> Paths {
        Paths(self.0.resources.clone())
    }
    fn state<T: Send + Sync + 'static>(&self) -> State<T> {
        let held = self.0.managed.read().unwrap().get(&TypeId::of::<T>()).copied().and_then(|v| v.downcast_ref::<T>()).expect("estado não registrado");
        State { held }
    }
}

pub trait Emitter {
    fn emit<S: Serialize>(&self, event: &str, payload: S) -> Result<(), serde_json::Error>;
}
impl Emitter for AppHandle {
    fn emit<S: Serialize>(&self, event: &str, payload: S) -> Result<(), serde_json::Error> {
        (self.0.send)(event, serde_json::to_value(payload)?);
        Ok(())
    }
}

pub struct Asset {
    pub mime_type: String,
    pub bytes: Vec<u8>,
}
pub struct Assets(PathBuf);
impl Assets {
    /// Um arquivo da tela. Só nomes simples: nada de sair da pasta.
    pub fn get(&self, path: String) -> Option<Asset> {
        let clean = path.split('/').all(|p| !p.is_empty() && !p.starts_with('.') && p.chars().all(|c| c.is_ascii_alphanumeric() || "-_.".contains(c)));
        if !clean {
            return None;
        }
        let mime = match path.rsplit('.').next()? {
            "html" => "text/html; charset=utf-8",
            "js" => "text/javascript",
            "css" => "text/css",
            "json" | "webmanifest" => "application/json",
            "webp" => "image/webp",
            "png" => "image/png",
            "jpg" => "image/jpeg",
            "svg" => "image/svg+xml",
            "woff2" => "font/woff2",
            "txt" => "text/plain",
            "xml" => "application/xml",
            _ => return None,
        };
        Some(Asset { mime_type: mime.into(), bytes: std::fs::read(self.0.join(path)).ok()? })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn assets_stay_in_the_folder() {
        let dir = std::env::temp_dir().join(format!("vicecodex-assets-{}", std::process::id()));
        std::fs::create_dir_all(dir.join("web/a")).unwrap();
        std::fs::write(dir.join("out.json"), "x").unwrap();
        std::fs::write(dir.join("web/a/in.json"), "x").unwrap();
        let get = |p: &str| Assets(dir.join("web")).get(p.into()).is_some();
        let got = [get("a/in.json"), get("../out.json"), get("a/../../out.json"), get("a\\in.json"), get("C:/x.json"), get("")];
        std::fs::remove_dir_all(&dir).unwrap();
        assert_eq!(got, [true, false, false, false, false, false]);
    }
}
