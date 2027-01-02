/**
 * Mods no CNF (4.1.1). Ele não carrega plugins sozinho, mas roda o jogo dentro do próprio cnf.exe, e o ViceHook 0.40.1 ou mais
 * novo sabe achá-lo ali. Quem chama o ViceHook é o carregador dele (github.com/0x000NULL/vicehook, MIT): um xinput1_4.dll ao
 * lado do cnf.exe, que repassa o controle ao do Windows e carrega mods\\ViceHook.dll. Os arquivos ficam em assets/vicehook.
 */
import fs from 'node:fs';
import path from 'node:path';
import { larpPaths } from './larp';

const PROXY = 'xinput1_4.dll';
const HOOK = 'ViceHook.dll';
/** O texto que só o carregador do ViceHook tem. */
const MARK = Buffer.from('ViceHookLoader.log', 'utf16le');
/** E o que só o do preparo tem (native/viceprep). */
const PREP = Buffer.from('VICESTATION_CNF_PREP', 'utf16le');

/** A versão no arquivo de uma DLL: "0.40.1", ou null. */
export function dllVersion(file: string): string | null {
  try {
    const bytes = fs.readFileSync(file);
    const key = Buffer.from('FileVersion\0', 'utf16le');
    const at = bytes.lastIndexOf(key);
    return at < 0 ? null : (/\d+(\.\d+)+/.exec(bytes.toString('utf16le', at + key.length, at + key.length + 60))?.[0] ?? null);
  } catch {
    return null;
  }
}

const atLeast = (a: string, b: string): boolean => {
  const [x, y] = [a, b].map(v => v.split('.').map(Number));
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return true;
};

/** O ViceHook que serve neste port: o que vem com o VIceMenu, ou o de assets/vicehook se no CNF aquele for antigo demais. */
export function hookFor(larpDir: string, menuHook: string, cnfDir: string): string {
  if (larpPaths(larpDir).port !== 'cnf') return menuHook;
  const own = path.join(cnfDir, HOOK);
  const [a, b] = [dllVersion(menuHook), dllVersion(own)];
  return a && b && atLeast(a, b) ? menuHook : own;
}

/**
 * Põe o carregador se há mods para carregar, e o tira se não há. Um xinput1_4.dll que não
 * seja nem o do ViceHook nem o do preparo dos shaders é de outra pessoa: fica onde está. Devolve se os mods vão ser carregados.
 */
export function syncCnfLoader(larpDir: string, cnfDir: string): boolean {
  if (larpPaths(larpDir).port !== 'cnf') return true;
  const to = path.join(larpDir, 'bin', PROXY);
  const from = path.join(cnfDir, PROXY);
  const want = fs.existsSync(path.join(larpDir, 'mods', HOOK));
  const now = fs.existsSync(to) ? fs.readFileSync(to) : null;
  const ours = !!now && (now.includes(MARK) || now.includes(PREP));
  if (now && !ours) return false;
  if (!want) fs.rmSync(to, { force: true });
  else if (!now?.equals(fs.readFileSync(from))) {
    fs.copyFileSync(from, `${to}.new`);
    fs.renameSync(`${to}.new`, to);
  }
  return want;
}

/** Um xinput1_4.dll que o VIceStation pode trocar e tirar: nenhum, ou um dos dois dele. */
export function proxyIsOurs(larpDir: string): boolean {
  try {
    const now = fs.readFileSync(path.join(larpDir, 'bin', PROXY));
    return now.includes(MARK) || now.includes(PREP);
  } catch {
    return true;
  }
}
