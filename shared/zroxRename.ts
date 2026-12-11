/**
 * Troca o nome Z-ROX por VIceMenu nos textos que aparecem no jogo (e na janela do Z-ROX, que o VIceStation não mostra).
 * Cada frase é trocada por outra do mesmo tamanho em bytes, no lugar: nada no executável muda de posição.
 * Nomes de arquivo (Z-ROX settings.txt, zrox.log) não mudam: o menu os usa.
 */
/** Frases do menu no jogo com o nome Z-ROX e a mesma frase com VIceMenu, no mesmo tamanho em bytes (UTF-8). */
export const ZROX_RENAMES: ReadonlyArray<readonly [string, string]> = [
  ["Z-ROX: some saved settings could not be restored; see zrox.log", "VIceMenu: some saved settings were not restored; see the log  "],
  ["Run Z-ROX.exe again to load a new version.", "Load it again from VIceStation's Mod menu."],
  ["start Z-ROX.exe --settings. Or edit Z-ROX settings.txt next to Z-ROX.exe; the menu takes it within seconds.", "VIceStation, Mod menu tab, VIceMenu settings. Changes saved there reach the menu within a few seconds.     "],
  ["Every switch off, as when Z-ROX first loads,", "Every switch off, as if VIceMenu just began,"],
  ["Data\\music next to Z-ROX.exe (made when switched on)", "Data\\music in VIceMenu's folder (made when it is on)"],
  ["Saved Z-ROX settings restored", "VIceMenu: settings restored  "],
  ["Z-ROX could not remember this option; see zrox.log", "VIceMenu could not keep this option; see zrox.log "],
  ["Current settings saved; restored next time Z-ROX loads", "Current settings saved; VIceMenu restores them later  "],
  ["Z-ROX unloaded", "VIceMenu off  "],
  ["Z-ROX must be in the game before they play: start Z-ROX.exe --early first.", "VIceMenu must be in the game before they play: load it with the game first"],
  ["Unload Z-ROX", "VIceMenu off"],
  ["Z-ROX cannot move this vehicle type", "VIceMenu can't move this vehicle   "],
  ["Z-ROX: the menu can't be shown in this game build", "VIceMenu: the menu can't be shown in this build  "],
  ["{} could not be written in this program's folder. Move Z-ROX to a folder you can write to.", "{} could not be written in this program's folder. Move VIceMenu to a folder you can write."],
  ["{} built into Z-ROX;", "{} in VIceMenu;     "],
  ["卸载 Z-ROX", "卸VIceMenu "],
  ["卸載 Z-ROX", "卸VIceMenu "],
  ["Descargar Z-ROX", "Quitar VIceMenu"],
  ["Descarregar Z-ROX", "Desligar VIceMenu"],
  ["Выгрузить Z-ROX", "Закрыть VIceMenu "],
  ["Décharger Z-ROX", "Fermer VIceMenu "],
  ["Z-ROX entladen", "VIceMenu aus  "],
  ["Scarica Z-ROX", "Esci VIceMenu"],
  ["Wyładuj Z-ROX", "Bez VIceMenu  "],
  ["Z-ROX をアンロード", "VIceMenu OFF            "],
  ["Z-ROX 언로드", "VIceMenu OFF   "],
  ["Z-ROX'u kaldır", "VIceMenu kapat "],
  ["Z-ROX अनलोड करें", "VIceMenu अनलोड          "],
  ["Gỡ Z-ROX", "VIceMenu  "],
  ["Lepas Z-ROX", "VIceMenu   "],
];

/**
 * As notificações do menu no idioma dele (linha language do Z-ROX settings.txt), no lugar das de ZROX_RENAMES.
 * Mesmo tamanho em bytes; o que sobra vira espaço no fim (não aparece). Sem entrada: fica a versão em inglês.
 */
export const ZROX_NOTICES: Record<string, ReadonlyArray<readonly [string, string]>> = {
  "pt-BR": [
    ["Saved Z-ROX settings restored", "VIceMenu: ajustes restaurados"],
    ["Z-ROX unloaded", "VIceMenu saiu "],
    ["Current settings saved; restored next time Z-ROX loads", "Ajustes salvos; o VIceMenu os restaura na próxima vez"],
  ],
  "es-ES": [
    ["Saved Z-ROX settings restored", "VIceMenu: ajustes restaurados"],
    ["Z-ROX unloaded", "Sin VIceMenu  "],
    ["Current settings saved; restored next time Z-ROX loads", "Ajustes guardados; VIceMenu los repone la próxima vez"],
  ],
  "fr": [
    ["Saved Z-ROX settings restored", "VIceMenu : réglages repris  "],
    ["Z-ROX unloaded", "VIceMenu off  "],
    ["Current settings saved; restored next time Z-ROX loads", "Réglages enregistrés ; VIceMenu les reprendra       "],
  ],
  "de": [
    ["Saved Z-ROX settings restored", "VIceMenu: Optionen geladen   "],
    ["Z-ROX unloaded", "VIceMenu aus  "],
    ["Current settings saved; restored next time Z-ROX loads", "Einstellungen gespeichert; VIceMenu lädt sie wieder  "],
  ],
  "it": [
    ["Saved Z-ROX settings restored", "VIceMenu: opzioni riprese    "],
    ["Z-ROX unloaded", "VIceMenu off  "],
    ["Current settings saved; restored next time Z-ROX loads", "Opzioni salvate; VIceMenu le riprende al riavvio      "],
  ],
  "pl": [
    ["Saved Z-ROX settings restored", "VIceMenu: ustawienia wczytane"],
    ["Z-ROX unloaded", "Bez VIceMenu  "],
    ["Current settings saved; restored next time Z-ROX loads", "Zapisano ustawienia; VIceMenu wczyta je ponownie      "],
  ],
  "ru": [
    ["Saved Z-ROX settings restored", "VIceMenu загружен    "],
    ["Z-ROX unloaded", "VIceMenu off  "],
    ["Current settings saved; restored next time Z-ROX loads", "Сохранено; VIceMenu вернёт это      "],
  ],
  "tr": [
    ["Saved Z-ROX settings restored", "VIceMenu ayarları yüklendi "],
    ["Z-ROX unloaded", "VIceMenu off  "],
    ["Current settings saved; restored next time Z-ROX loads", "Ayarlar kaydedildi; VIceMenu sonra geri yükler       "],
  ],
};

const enc = new TextEncoder();

function replaceAll(out: Uint8Array, from: Uint8Array, to: Uint8Array): number {
  if (from.length !== to.length) throw new Error('rename: lengths differ');
  let n = 0;
  outer: for (let i = out.indexOf(from[0]); i >= 0 && i + from.length <= out.length; i = out.indexOf(from[0], i + 1)) {
    for (let j = 1; j < from.length; j++) if (out[i + j] !== from[j]) continue outer;
    out.set(to, i);
    i += from.length - 1;
    n++;
  }
  return n;
}

/**
 * Devolve uma cópia do Z-ROX.exe com o nome VIceMenu nos textos (e as notificações no idioma do menu, se houver).
 * Recusa um executável em que alguma frase não esteja (outra versão do Z-ROX).
 */
export function applyZroxRenames(exe: Uint8Array, zroxLanguage?: string): Uint8Array {
  const out = new Uint8Array(exe);
  const local = new Map(ZROX_NOTICES[zroxLanguage ?? ''] ?? []);
  for (const [from, to] of ZROX_RENAMES) {
    if (!replaceAll(out, enc.encode(from), enc.encode(local.get(from) ?? to))) throw new Error(`rename: "${from}" not found`);
  }
  return out;
}
