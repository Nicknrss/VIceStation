const { app, BrowserWindow, nativeTheme, ipcMain, dialog } = require('electron');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs/promises');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const execFileAsync = promisify(execFile);
const GAME_EXE = 'Game_Scarlett_Master.exe';

async function ps(command) {
  const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile','-NonInteractive','-Command', command], { timeout: 12000, windowsHide: true });
  return stdout.trim();
}
async function detectSystem() {
  if (process.platform !== 'win32') return {
    os: `${os.type()} ${os.release()} (${os.arch()})`,
    cpu: `${os.cpus()[0]?.model || 'Não identificado'} · ${os.cpus().length} threads lógicas`,
    ram: `${Math.round(os.totalmem() / 1024 ** 3)} GB`, gpu: 'Não identificado automaticamente'
  };
  const [osInfo, cpuInfo, gpuInfo] = await Promise.allSettled([
    ps("$x=Get-CimInstance Win32_OperatingSystem; $r=Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion'; [pscustomobject]@{Caption=$x.Caption;ProductName=$r.ProductName;DisplayVersion=$r.DisplayVersion;Version=$x.Version;Build=$r.CurrentBuildNumber;Arch=$x.OSArchitecture}|ConvertTo-Json -Compress"),
    ps("$x=Get-CimInstance Win32_Processor | Select-Object -First 1; [pscustomobject]@{Name=$x.Name;Cores=$x.NumberOfCores;Logical=$x.NumberOfLogicalProcessors}|ConvertTo-Json -Compress"),
    ps("Get-CimInstance Win32_VideoController | Select-Object Name,AdapterRAM,DriverVersion,PNPDeviceID | ConvertTo-Json -Compress")
  ]);
  let o={}; let c={};
  try { o=JSON.parse(osInfo.value || '{}'); } catch {}
  try { c=JSON.parse(cpuInfo.value || '{}'); } catch {}
  const ramBytes = Number((await ps('[int64](Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory').catch(()=>os.totalmem())));
  let gpus = [];
  if (gpuInfo.status === 'fulfilled' && gpuInfo.value) {
    try { const parsed = JSON.parse(gpuInfo.value); gpus = Array.isArray(parsed) ? parsed : [parsed]; } catch { gpus = [{ Name: gpuInfo.value }]; }
  }
  const gpuNames = gpus.map(g => g.Name).filter(Boolean);
  return {
    os: `${(Number(o.Build || 0) >= 22000 ? 'Windows 11' : (o.ProductName || o.Caption || 'Windows'))}${o.DisplayVersion ? ' ' + o.DisplayVersion : ''} · ${o.Version || os.release()} (build ${o.Build || ''}) · ${o.Arch || os.arch()}`,
    cpu: `${c.Name || os.cpus()[0]?.model || 'Não identificado'} · ${c.Cores || '?'} núcleos / ${c.Logical || os.cpus().length} threads lógicas`,
    ram: `${Math.round(ramBytes / 1024 ** 3)} GB`,
    gpu: gpuNames.length ? gpuNames.join(' / ') : 'Não identificado automaticamente',
    gpuDetails: gpus.map(g => ({ name: g.Name || 'GPU', vramGB: Number(g.AdapterRAM) > 0 ? Math.round(Number(g.AdapterRAM) / 1024 ** 3) : null, driver: g.DriverVersion || null, deviceId: g.PNPDeviceID || null })),
    physicalCores: Number(c.Cores) || null, logicalCores: Number(c.Logical) || os.cpus().length
  };
}
function createWindow() {
  const win = new BrowserWindow({
    width: 1240, height: 820, minWidth: 960, minHeight: 680,
    backgroundColor: '#00000000',
    backgroundMaterial: 'mica',
    visualEffectState: 'active',
    title: 'Vice Station', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  win.loadFile(path.join(__dirname, 'index.html'));
}
app.whenReady().then(() => {
  ipcMain.handle('theme:system', () => nativeTheme.shouldUseDarkColors ? 'dark' : 'light');
  ipcMain.handle('app:locale', () => app.getLocale());
  ipcMain.handle('game:choose-exe', async () => {
    const result = await dialog.showOpenDialog({ title: `Selecione ${GAME_EXE}`, properties: ['openFile'], filters: [{ name: 'Executável do jogo', extensions: ['exe'] }] });
    if (result.canceled || !result.filePaths[0]) return null;
    const selected = path.resolve(result.filePaths[0]);
    if (path.basename(selected).toLowerCase() !== GAME_EXE.toLowerCase()) return { ok: false, path: selected, message: `Arquivo incorreto. Selecione exatamente ${GAME_EXE}.` };
    return { ok: true, path: selected, folder: path.dirname(selected), message: 'Executável correto selecionado.' };
  });
  ipcMain.handle('game:inspect-exe', async (_event, exePath) => {
    try {
      if (typeof exePath !== 'string' || !path.isAbsolute(exePath)) return { ok: false, message: 'Caminho do executável inválido.' };
      if (path.basename(exePath).toLowerCase() !== GAME_EXE.toLowerCase()) return { ok: false, message: `O arquivo precisa se chamar ${GAME_EXE}.` };
      const canonicalPath = await fs.realpath(exePath);
      const stat = await fs.stat(canonicalPath);
      if (!stat.isFile() || stat.size < 1024) return { ok: false, message: 'O arquivo não parece ser um executável válido ou está vazio.' };
      if (path.basename(canonicalPath).toLowerCase() !== GAME_EXE.toLowerCase()) return { ok: false, message: 'O caminho real do arquivo não corresponde ao executável esperado.' };
      return { ok: true, size: stat.size, path: canonicalPath, message: `${GAME_EXE} localizado. Nome, caminho e existência foram verificados; a integridade completa ainda não foi validada.` };
    } catch { return { ok: false, message: 'Não foi possível acessar o executável selecionado.' }; }
  });
  ipcMain.handle('system:detect', () => detectSystem());
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
