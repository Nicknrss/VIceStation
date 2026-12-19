/**
 * Estado global do renderer. A fonte da verdade das configurações é o main process (settings.json);
 * aqui guardamos apenas a cópia mais recente devolvida por ele.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { PORT_BACKUP_DIRS, portBuildName, type AppInfo, type EffectiveTheme, type LarpPort, type Locale, type Settings, type SettingsPatch } from '../../shared/types';
import { createT, matchLocale, type TFunction } from '../i18n';
import { api } from '../api';
import { setSoundVolume } from '../gamepad/sounds';

interface AppState {
  info: AppInfo;
  settings: Settings;
  /** Idioma em uso: o escolhido pelo usuário ou, se ainda não escolheu, o do Windows. */
  locale: Locale;
  systemLocale: Locale;
  theme: EffectiveTheme;
  t: TFunction;
  update(patch: SettingsPatch): Promise<Settings>;
  setSettings(next: Settings): void;
  /** Port e fabricante da build instalada (lidos ao inspecionar a pasta): dão o {port} dos textos. */
  setInstalledBuild(build: { port: LarpPort; vendor: string | null } | null): void;
}

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ info, initial, children }: { info: AppInfo; initial: Settings; children: ReactNode }) {
  const [settings, setSettings] = useState(initial);
  const [theme, setTheme] = useState<EffectiveTheme>('dark');
  const systemLocale = useMemo(() => matchLocale(info.locale), [info.locale]);
  const locale = settings.languageChosen ? settings.language : systemLocale;
  const [installed, setInstalled] = useState<{ port: LarpPort; vendor: string | null } | null>(null);
  const setInstalledBuild = useCallback((b: { port: LarpPort; vendor: string | null } | null) => {
    setInstalled(prev => (prev?.port === b?.port && prev?.vendor === b?.vendor ? prev : b));
  }, []);
  // Sem a pasta inspecionada ainda, vale o port escolhido (ou o LARP City).
  const port = installed?.port ?? settings.larpPort ?? 'larpcity';
  const vendor = installed ? installed.vendor : null;
  const t = useMemo(() => createT(locale, { port: portBuildName(port, vendor), backups: PORT_BACKUP_DIRS[port] }), [locale, port, vendor]);

  useEffect(() => {
    let alive = true;
    void api.getEffectiveTheme().then(v => alive && setTheme(v));
    const off = api.onThemeChanged(setTheme);
    return () => {
      alive = false;
      off();
    };
  }, []);

  // O main aplica o modo ao nativeTheme e emite theme:changed; buscamos de novo para cobrir o caso
  // em que o tema efetivo não muda (ex.: "Seguir o sistema" com o Windows já em escuro).
  useEffect(() => {
    void api.getEffectiveTheme().then(setTheme);
  }, [settings.themeMode]);

  useEffect(() => {
    document.body.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    document.body.dataset.palette = settings.palette;
  }, [settings.palette]);
  useEffect(() => setSoundVolume(settings.soundVolume ?? 50), [settings.soundVolume]);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
  }, [locale]);

  const update = useCallback(async (patch: SettingsPatch) => {
    const next = await api.updateSettings(patch);
    // Aplica o volume já, sem esperar o efeito do render: quem grava e já toca em seguida não pode tocar no volume antigo.
    setSoundVolume(next.soundVolume ?? 50);
    setSettings(next);
    return next;
  }, []);

  const value = useMemo<AppState>(
    () => ({ info, settings, locale, systemLocale, theme, t, update, setSettings, setInstalledBuild }),
    [info, settings, locale, systemLocale, theme, t, update, setInstalledBuild],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useApp fora do AppProvider');
  return ctx;
}
