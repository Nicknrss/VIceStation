/**
 * Catálogo dos avisos e erros que o LARP City e o VODKA escrevem no log, para o Diagnóstico mostrar
 * cada linha traduzida, com o que quer dizer e o que fazer.
 *
 * Fonte: o código do LARP (larpcity/larp) e do VODKA (skuza-oss/vodka), lido em 11/12/2026: as
 * mensagens de tracing::warn!/error!, bail! e as paradas do próprio programa (~870 mensagens), mais o
 * guia docs/troubleshooting-and-crashes.md do LARP. As mensagens foram agrupadas por família (o prefixo
 * que o próprio log usa, como "host pads:", "Aftermath:", "streamed memory:"): cada família é uma
 * entrada. O que não bate com nenhuma cai na família do módulo que escreveu a linha (larp_gpu, larp_hle…),
 * de modo que toda linha de aviso ou erro tenha uma explicação.
 *
 * As linhas do log (play.log, play.log.err, crashes.log) vêm assim, sem as cores:
 *   2026-12-11T18:13:16.065351Z  WARN larp_hle::modules::gameinput: host pads: from XInput, … SDL3.dll not loaded …
 *
 * A ordem importa: a primeira entrada que bate vence (as mais específicas primeiro).
 */
import { T } from './i18n';

/** crash: pode fechar o jogo · problem: algo não funciona ou fica pior · info: pode ignorar. */
export type LogSeverity = 'crash' | 'problem' | 'info';

export interface LogEntryDef {
  id: string;
  severity: LogSeverity;
  /** Testado contra "módulo: mensagem" (o módulo pode faltar). */
  match: RegExp;
  title: () => string;
  text: () => string;
}

const e = (id: string, severity: LogSeverity, match: RegExp, title: () => string, text: () => string): LogEntryDef => ({ id, severity, match, title, text });

export const LOG_CATALOG: LogEntryDef[] = [
  // ---- Fechamento pelo usuário (antes dos padrões genéricos de módulo) ----------------------------
  e(
    'user-shutdown',
    'info',
    /window (closed|close requested|destroyed)|quit requested|exit requested|graceful shutdown|shutdown (requested|initiated|complete)|closing (the )?(game|window|application)/i,
    () => T('O usuário fechou o jogo'),
    () => T('Linha de encerramento pedido pelo usuário (janela fechada ou saída graciosa). Não é erro.'),
  ),
  // ---- Fecham o jogo -------------------------------------------------------------------------------
  e(
    'gpu-unsupported',
    'crash',
    /unsupported GPU|has no mesh shaders|without enhanced barriers|SV_Barycentrics|host ray tracing: needs tier|no DirectX ray tracing/i,
    () => T('A placa de vídeo não tem os recursos que o {port} exige'),
    () => T('O {port} precisa de mesh shaders (Shader Model 6.6), barreiras avançadas e ray tracing em DirectX 12. Placas GTX 10/16, RX 400/500, Vega, RX 5000 e muitas integradas não têm, e não há como contornar.'),
  ),
  e(
    'gpu-no-device',
    'crash',
    /no D3D12 device|D3D12CreateDevice failed|host descriptor heap: not made/i,
    () => T('O DirectX 12 não abriu na placa de vídeo'),
    () => T('O {port} não conseguiu criar o dispositivo DirectX 12. Atualize o driver da placa de vídeo e reinicie o PC; em notebook, deixe o jogo na placa dedicada.'),
  ),
  e(
    'gpu-removed',
    'crash',
    /0x887A000[56]|device[ _-]?removed|DEVICE_HUNG|device hung|removal reason|DRED|TDR/i,
    () => T('A placa de vídeo parou de responder (Device Removed)'),
    () => T('O driver reiniciou a placa no meio do jogo. Em NVIDIA, aplique o perfil de shaders em Diagnóstico; em AMD ou com pouca VRAM, use o perfil Series S, baixe a qualidade das texturas e apague a pasta cache do {port}.'),
  ),
  e(
    'commit-limit',
    'problem',
    /os error 1455|paging file is too small|windows commit limit reached|llvm error: out of memory/i,
    () => T('Acabou a memória virtual do Windows (pagefile)'),
    () => T('O limite de commit do Windows esgotou (erro 1455). Coloque o pagefile no automático, mantenha ~20 GB livres no disco do Windows, feche apps pesados e reinicie o Windows.'),
  ),
  e(
    'dlss-mfg-exception',
    'problem',
    /(unhandled exception|exception)[^\n]*(mfgunlocker|nvngx|sl\.)|(mfgunlocker|nvngx)[^\n]*(exception|failed|crash)/i,
    () => T('O erro veio do DLSS/geração de quadros'),
    () => T('A exceção aponta o caminho do DLSS/Streamline (MFG Unlocker ou NVNGX). Desligue o MFG Unlocker ou a geração de quadros e atualize o driver NVIDIA.'),
  ),
  e(
    'water-target',
    'crash',
    /WaterTarget|no host copy of the texture|no host texture/i,
    () => T('Faltou memória de vídeo, ou o jogo abriu na placa errada'),
    () => T('O jogo não conseguiu copiar uma textura da placa de vídeo. Deixe o larp.exe na placa de alto desempenho, use o perfil Series S e deixe o orçamento de streaming no automático (ou 2500 em placas de 8 a 12 GB).'),
  ),
  e(
    'incomplete-install',
    'crash',
    /no replacement shaders|shader-replace folder does not exist|Extract the full|no game-dir\.txt|game-dir\.txt/i,
    () => T('A instalação do {port} está incompleta'),
    () => T('Faltam pastas ou arquivos do pacote completo (shader-replace, dlss, fsr, game-dir.txt). Reinstale a build FULL pela página Atualizações e inicie o jogo sempre pelo VIceStation.'),
  ),
  e(
    'missing-dll',
    'crash',
    /bound .*: \d+ hle, \d+ host, \d+ title, [1-9]\d* missing|title DLL: mapping failed|LoadLibraryExW\(.*\) failed|could not be loaded|0xC0000135/i,
    () => T('Falta um arquivo DLL para o jogo abrir'),
    () => T('Um DLL do jogo ou do Windows não foi encontrado. Instale o Microsoft Visual C++ 2015-2022 (x64), confira se a pasta do jogo está completa e reinstale o {port} se continuar.'),
  ),
  e(
    'game-missing',
    'crash',
    /no title found|ttdb_graphics|game_scarlett_master\.exe.*(not found|missing)/i,
    () => T('O jogo não foi encontrado ou está incompleto'),
    () => T('O {port} não achou o executável do jogo ou um arquivo dele (como o ttdb_graphics.ttpf). Confira a pasta do jogo em Meu jogo e verifique os arquivos.'),
  ),
  e(
    'title-stopped',
    'crash',
    /title: aborts|title: calls terminate|title: passed an invalid parameter|main thread panicked|title's watchdog|^stall:|: stall:|branch at .* was reached|stopping$/i,
    () => T('O próprio jogo parou com um erro interno'),
    () => T('O jogo encerrou sozinho. O código de saída, em Última vez que o jogo fechou, diz a causa provável; se repetir, reinstalar o {port} do zero mantendo os saves costuma resolver.'),
  ),
  e(
    'code-patch',
    'crash',
    /hook thunk|VirtualProtect|VirtualAlloc|FlushInstructionCache|TLS thunk|rel32|prologue|bytes at .* (are|expected)|import stub|no free page near|clzero|image too large/i,
    () => T('Não deu para preparar o código do jogo na memória'),
    () => T('O {port} ajusta o código do jogo ao abrir, e algo impediu. Coloque as pastas do {port} e do jogo nas exclusões do antivírus, feche overlays e programas de captura, e reinstale o {port}.'),
  ),
  e(
    'out-of-memory',
    'crash',
    /out of memory|commit headroom|system commit|could not be committed|XMemAllocatePhysicalPages|XMemMapPhysicalPages|XMemVirtualAlloc|no free APU|address space/i,
    () => T('Pouca memória no PC (RAM e arquivo de paginação)'),
    () => T('O Windows ficou sem memória para o jogo. Feche navegadores e programas pesados e deixe o arquivo de paginação no automático, num SSD com espaço livre.'),
  ),

  // ---- Atrapalham ----------------------------------------------------------------------------------
  e(
    'vram-tight',
    'problem',
    /no ring of .* on the card|no heap for placed buffers|placed textures:|placed in a (shared )?heap|alias pool|reserved buffer could not be made|physical pages|fed graphics heap|no upload memory|resident graphics pipelines|heap for placed buffers/i,
    () => T('Memória de vídeo no limite'),
    () => T('O {port} teve de improvisar com a memória da placa de vídeo: pode ter travadinhas ou texturas atrasadas. Use o perfil Series S e baixe a qualidade das texturas em Ajustes do jogo.'),
  ),
  e(
    'stream-budget',
    'problem',
    /streamed memory|stream_budget|stream budget|the budget asked for/i,
    () => T('Orçamento de streaming'),
    () => T('O valor de stream_budget não foi aceito ou está apertado. Deixe "default" em Ajustes do jogo › Opções do {port}; valores muito baixos fecham o jogo.'),
  ),
  e(
    'cache',
    'problem',
    /shader cache|pipeline warm manifest|pipeline blobs|dstorage store|driver cache|cache.*(cannot|could not)/i,
    () => T('O cache de shaders não abriu'),
    () => T('O jogo vai preparar os gráficos de novo (primeiro início mais lento, com travadinhas). Confira se o disco tem espaço; se o cache estiver corrompido, apagar a pasta cache do {port} resolve.'),
  ),
  e(
    'archive-zero-reads',
    'problem',
    /archive record was all zeros|request failed:[^\n]*(archive="packs\.rpf"|invalid stored block lengths)/i,
    () => T('O jogo leu um arquivo compactado duas vezes e veio zerado'),
    () => T('A leitura de um registro do packs.rpf voltou só com zeros nas duas tentativas. Verifique os arquivos do jogo e o disco de armazenamento.'),
  ),
  e(
    'files-read',
    'problem',
    /dstorage: opening a file failed|DStorage|opening a file/i,
    () => T('Falha ao ler um arquivo do jogo'),
    () => T('Um arquivo do jogo não abriu. Verifique os arquivos do jogo e se o antivírus não está bloqueando a pasta.'),
  ),
  e(
    'storage',
    'problem',
    /persistent storage|playtime not saved|storage usage|No saves in/i,
    () => T('Não deu para gravar os dados do jogo'),
    () => T('O {port} não conseguiu ler ou gravar a pasta de dados (saves e armazenamento). Confira o espaço livre no disco e se a pasta não é só leitura.'),
  ),
  e(
    'settings-ignored',
    'info',
    /settings\.ini line \d+: unknown key|unknown key `|bindings\.ini line|controls\.ini line|expected Key = Value|key ?binding|keybind|Unknown path field/i,
    () => T('Opção desconhecida num arquivo de ajustes'),
    () => T('Uma linha do settings.ini ou dos controles não existe nesta versão do {port} e foi ignorada. Não causa problema: costuma vir de outra versão ou de outro launcher.'),
  ),
  e(
    'settings-not-applied',
    'problem',
    /frame_settings_mgr_apply|the title's settings are not changed|settings menu:/i,
    () => T('Os ajustes do jogo não foram aplicados'),
    () => T('O {port} não conseguiu aplicar os ajustes nesta versão do jogo: valem os do próprio jogo. Confira se a versão do jogo é a que o {port} suporta.'),
  ),
  e(
    'env-invalid',
    'info',
    /\bLARP_[A-Z0-9_]+\b.*\b(is not|isn't|ignored|clamped|unrecognized|invalid|matched no|neither|expects|outside)\b|is not a switch word/,
    () => T('Valor inválido numa opção do {port}'),
    () => T('Uma variável LARP_… tem um valor que o {port} não entende e foi ignorada ou ajustada. Se você não colocou essa variável, pode ignorar; se colocou, confira o valor.'),
  ),
  e(
    'nv-profile',
    'problem',
    /NvAPI_DRS|NvAPI_Initialize|NVIDIA DXCache|NVIDIA setting|DXCache|nvapi64\.dll is not|driver refused the change|administrator|profile queries|NVIDIA profile|NvMemMapStorage|--mb |--dxcache|NUL-terminated|interior NUL|verbatim path prefix|DOS or UNC|bare executable name|this NVIDIA driver|^\{call\} failed/i,
    () => T('O perfil da NVIDIA não foi aplicado'),
    () => T('A mudança no driver da NVIDIA (memória de shaders) não foi feita. Aplique pelo Diagnóstico, que pede a permissão de administrador; só vale em placas NVIDIA.'),
  ),
  e(
    'streamline',
    'info',
    /Streamline|sl\.interposer|slUpgradeInterface|LARP_FG_BACKEND/i,
    () => T('Geração de quadros pelo Streamline indisponível'),
    () => T('O Streamline (DLSS Frame Generation) não foi encontrado; o {port} segue com a apresentação dele. Em AMD e Intel, escolha o FSR como gerador de quadros em Ajustes do jogo.'),
  ),
  e(
    'dlss',
    'info',
    /\bDLSS\b|\bNGX\b|nvngx|Ray Reconstruction|NVIDIA Image Scaling|MFG Unlocker/,
    () => T('DLSS indisponível ou desligado'),
    () => T('Normal em placas AMD e Intel: use FSR. Em NVIDIA, atualize o driver e confira se a pasta dlss do {port} está completa.'),
  ),
  e(
    'fsr',
    'problem',
    /FSR|FidelityFX|DittoSR|ffx/i,
    () => T('O FSR falhou'),
    () => T('Uma chamada do FSR (upscaler ou geração de quadros) falhou e a imagem pode sair sem ele. Deixe a versão do FSR em "default" em Opções do {port} e confira a pasta fsr.'),
  ),
  e(
    'xess',
    'problem',
    /XeSS|XeFG/i,
    () => T('O XeSS falhou'),
    () => T('O XeSS (Intel) não foi carregado ou falhou. Escolha o FSR como upscaler em Ajustes do jogo.'),
  ),
  e(
    'frame-generation',
    'problem',
    /frame generation|frame generator|MVFG|generated to/i,
    () => T('A geração de quadros parou'),
    () => T('O gerador de quadros foi desligado nesta sessão; o jogo segue sem quadros gerados. Tente outro gerador (FSR) em Ajustes do jogo.'),
  ),
  e(
    'reflex',
    'info',
    /Reflex|low latency|SetSleepMode/i,
    () => T('NVIDIA Reflex indisponível'),
    () => T('O driver não aceitou o modo de baixa latência. Não afeta o jogo; atualize o driver da NVIDIA se quiser usar o Reflex.'),
  ),
  e(
    'hdr',
    'info',
    /HDR|SetColorSpace1|color space/i,
    () => T('HDR indisponível: o jogo fica em SDR'),
    () => T('O monitor ou o Windows não aceitou o HDR nesta sessão. Ligue o HDR nas configurações de vídeo do Windows, se o monitor tiver.'),
  ),
  e(
    'pads',
    'problem',
    /host pads|SDL|DualSense|DualShock|haptics|rumble|adaptive triggers|R2 notch|lightbar|gamepad|XInput|LARP_DS_/i,
    () => T('O controle não tem suporte completo'),
    () => T('O {port} não carregou o suporte completo a controles (como o SDL3.dll na pasta bin). Controles de PlayStation podem não funcionar ou ficar sem vibração; reinstale a build FULL.'),
  ),
  e(
    'mouse-keyboard',
    'info',
    /mouse|keyboard|map cursor|map reticle|virtual HUD/i,
    () => T('Recurso de mouse e teclado desligado'),
    () => T('Uma melhoria de mouse e teclado do {port} não coube nesta versão do jogo e ficou desligada. O jogo segue normal.'),
  ),
  e(
    'audio',
    'problem',
    /audio|APU|Bink|movies|XMA|sound|dsp/i,
    () => T('Problema no áudio'),
    () => T('O jogo pode ficar sem som ou com cortes. Confira o dispositivo de som padrão do Windows e conecte fone ou caixa antes de abrir o jogo.'),
  ),
  e(
    'not-for-build',
    'info',
    /not for this build|another build|differs|hook: |hook: none for this build|not placed: |not installed|left out, nothing placed|weather|loader lock|main module|HUD patch|LARP_HOST_NAME/i,
    () => T('Um extra do {port} não vale para esta versão do jogo'),
    () => T('Uma função extra do {port} (campo de visão, efeitos de tela, clima, veículos…) ficou desligada porque o executável do jogo não é o esperado. O jogo segue normal.'),
  ),
  e(
    'threads',
    'problem',
    /thread placement|recording threads|pipeline workers|no thread|thread did not start|did not start|threads to drain|its thread stopped|panicked/i,
    () => T('Uma tarefa do {port} não iniciou'),
    () => T('Uma tarefa de fundo do {port} não começou ou parou, e o jogo pode ficar mais lento. Feche programas pesados; se repetir, reinicie o PC.'),
  ),
  e(
    'mods',
    'info',
    /mod failed to load|winmm\.dll|\bmods\\|\bmod \d+ of/i,
    () => T('Um mod não carregou'),
    () => T('Um mod ou DLL extra (como um winmm.dll ao lado do larp.exe) não foi carregado. Se você não instalou mods, pode ignorar; se instalou, confira se é compatível com esta versão do {port}.'),
  ),
  e(
    'host-policy',
    'info',
    /outside the host policy|host DLL|media: refused/i,
    () => T('Pedido do jogo bloqueado por segurança'),
    () => T('O jogo pediu uma DLL ou um arquivo que o {port} não libera. É normal e não atrapalha.'),
  ),
  e(
    'not-implemented',
    'info',
    /unimplemented|not implemented|not supported|unknown interface|QueryInterface|API area|GetProcAddress|unknown (page|processing kind)|interface: not known|asked for as an unknown/i,
    () => T('Função do console ainda não traduzida'),
    () => T('O jogo pediu algo do Xbox que o {port} ainda não tem. Quase sempre segue funcionando; se o jogo fechar logo depois, gere o pacote de logs e relate.'),
  ),
  e(
    'debug-tools',
    'info',
    /Aftermath|capture|LARP_RECORD|PIX|dump|loop report|memcheck|write watch|pass recorder|card time zones|input script|startup markers|memory account|premise|send as prepared/i,
    () => T('Ferramenta de depuração'),
    () => T('Mensagem de uma ferramenta de diagnóstico do {port} (relatórios de falha, capturas, gravações). Não muda o jogo; pode ignorar.'),
  ),
  e(
    'updater',
    'info',
    /installation is already in progress|installation or update is already in progress|^Replacing |updater|check for updates|Download from GitHub|already up to date|SHA-256 mismatch|Nothing to apply/i,
    () => T('Atualizador do {port}'),
    () => T('Mensagem do atualizador do próprio {port}. Atualize pelo VIceStation, na página Atualizações.'),
  ),
];

/** O que não bate com nenhuma entrada: pela parte do LARP que escreveu a linha. */
export const LOG_FALLBACKS: LogEntryDef[] = [
  e(
    'gpu-internal',
    'info',
    /^(?:larp|clancy|bogdy)_(gpu|shader|pipeline)\b/,
    () => T('Detalhe interno da tradução gráfica'),
    () => T('O {port} traduz os gráficos do Xbox para o DirectX 12 do PC e avisou de um caso que contornou. Sozinho não atrapalha; se aparecer junto de um fechamento, gere o pacote de logs e relate.'),
  ),
  e(
    'console-internal',
    'info',
    /^(?:larp|clancy|bogdy)_(hle|loader|pe|core|formats|game)\b/,
    () => T('Detalhe interno da emulação do Xbox'),
    () => T('O {port} imita o sistema do Xbox para o jogo e avisou de um caso que contornou. Sozinho não atrapalha.'),
  ),
];

export const LOG_OTHER: LogEntryDef = e(
  'other',
  'info',
  /$^/,
  () => T('Outro aviso do {port}'),
  () => T('Aviso que o VIceStation ainda não conhece. Sozinho não costuma atrapalhar; se o jogo fechar, o pacote de logs ajuda a relatar.'),
);

export function classifyLogLine(module: string | null, message: string): LogEntryDef {
  const text = module ? `${module}: ${message}` : message;
  return LOG_CATALOG.find(x => x.match.test(text)) ?? (module ? LOG_FALLBACKS.find(x => x.match.test(module)) : undefined) ?? LOG_OTHER;
}
