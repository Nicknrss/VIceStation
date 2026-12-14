# VIceStation — status 2.9.3

## 2.9.3 (2026-12-13)
- **Aviso de conquista sobre o jogo (overlay)** (pedido do usuário): janela transparente sempre por cima (`screen-saver`), sem foco e ignorando o mouse, com o cartão da conquista (nome, "Conquista desbloqueada" via `T()` nos 13 idiomas do main, selo de gamerscore) por ~4,5s em fila. Módulo `electron/overlay.ts` (`overlayPayloads` de `DetectResult.newly`, `toastHtml` escapado e sem script, `overlayRect` no canto da área útil); HTML estático via `data:` URL. Dispara na detecção (`achievement-watch`, varredura de 4s) quando o setting `achievementOverlay` (padrão ligado, Configurações › Jogar) está ligado **e** o jogo está aberto ou a janela minimizada — com o app à vista, quem avisa é o toast interno. Recuperação do que passou batido: leitura do save (`data\7952987A\achievements.txt` + `play.log`) ao abrir, ao jogar de novo, ao fechar e na aba Conquistas; mapear um ID pendente (`achievements:assign`) também mostra o aviso. Testes em `tests/overlay.test.mjs` (payloads/escape/retângulo + preferência de ponta a ponta).
- **Interface adaptável ao port + Controles padronizado + conquistas em todos os ports** (pedido do usuário, ainda na 2.9.3): Meu jogo mostra o nome do port instalado (`PORT_NAMES`, caixa do cartão) e o título "Instalação do port" (`portInstallTitle`, 14 idiomas) em vez de "LARP CITY"/"Instalação do LARP City" fixos. Controles vira editor único (`ControlsEditor`): o cartão só-informativo do VODKA saiu; o mesmo `ControlsInfo` (agora com `port`) é lido/gravado por `electron/controls.ts` com ramo por port — LARP City em `controls.ini`+`menu_style.ini` (como já era), VODKA/RDNA em `bindings.ini` na pasta do jogo (`electron/vodka-bindings.ts`: parse/format no formato do launcher oficial, campos Enabled/Sensitivity/NativeAim/AimSensitivity/InvertY/MenuMouse/Prompts/KeyboardDriving/VehicleAutoCenter/NativeActions/WheelWeaponSwitch/SprintMode, extras preservados, ações de uma tecla só com a última) + `menu_style.ini` para o resto do menu (prompts do VODKA mora no bindings). Catálogo das ações do VODKA em `shared/vodka/controls.ts` (grupos espelhando os do LARP; rótulos por humanização do nome da ação). Validação do patch por port (`validateControlsPatch(patch, port)`). Conquistas: `scanPlayLog` lê também `logs\play.log.err` e o `data\achievements.txt` alternativo, valendo para os três ports (overlay incluso). Testes: ida-e-volta do bindings.ini, leitura/gravação em pasta VODKA falsa, editor na página com fixture VODKA, detecção em pasta de VODKA; expectativas de `vodka.test.mjs` atualizadas para o editor.
- **"Build FULL não encontrada na release escolhida" raro e persistente** (relato do usuário): em `fetchGithubWeb`, uma resposta vazia do `expanded_assets` era gravada no cache por tag (com os arquivos vazios e a mesma data), então a tag perdia a FULL até o `updated` mudar — combinando com release só no GitHub (1.3.1), o install por tag falhava sempre. Correção: leitura sem nenhum arquivo não é gravada (vale a leitura boa anterior, se houver), entrada de cache sem arquivos é relida em vez de reusada (cura caches já envenenados) e o resto do cache descarta entradas vazias. Teste com `emptyAssetsFor` em `tests/_helpers.mjs` + caso em `larp-releases.test.mjs` (vazio uma vez, são na seguinte: a FULL volta e é escolhível).
- **VIceMenu pode fechar o jogo** (relato do usuário): o Diagnóstico agora reconhece a sessão com o menu dentro do jogo (`zrox.log` da sessão com `loaded`, via `modMenuWasInGame` e `DiagnoseContext.modMenuLogFile`/`modMenuAutoStart`) e devolve o diagnóstico `modmenu-crash` antes do genérico, com ações de um clique: desligar o autostart (`disable-modmenu-autostart`) e descarregar (`unload-modmenu`, `unloadModMenu()` em `modmenu-main.ts`). O autostart com `--early` só roda no LARP City (`startModMenuForGame(port)`; nos VODKA o injetor fica só pelo botão, com aviso `modMenuVodkaNote` na aba Mod menu). Caso em `tests/troubleshoot.test.mjs`.
- **O VIceStation assume o launcher do VODKA + VSync + fechamento pelo usuário** (pedidos do usuário, ainda na 2.9.3): as opções de abertura do launcher oficial (`launcher-config.json › launch`/`paths`: console, resolução, clima dinâmico/`weatherFix`, tearing, async compute, DRED, DLSS preset/int8, RT, preparação, budgets, mip bias, sub-render, lazy/pipeline banner/perf overlay, idioma, ultrawide, mods nativos, DualSense (input/triggers/força/luz/haptics), MFG Unlocker, pasta de mods, pasta shader-replace, edições) ganham o cartão `VodkaLaunchCard` na aba de opções do jogo (IPC `vodka-launch:get/set`, com merge e validação por campo; resolução também grava no `settings.ini`, console vira o perfil, edições usam `editions:set`). `readLaunchOptions`/`syncLaunchOptions` em `electron/vodka-bindings.ts` (defaults do launcher; texto preservado). `vodkaCommand` aplica tudo como o `prepare_command` dele (ambiente dos ajustes do catálogo + launch options por cima quando presentes no arquivo — `launchOptionPresent` distingue ausente de `false` —, `LARP_OWNED` unindo toggle do VIceStation e flags do launcher, `--card-budget`, MFG por flag/caminho), e tira do ambiente a lista completa de chaves que ele controla. Controles do VODKA espelham o DualSense também no launch. **VSync**: `sync_interval` rotulado como VSync na aba Tela nos dois ports (1 = todo refresh; espelho `launch.vsync` + env `LARP_VSYNC` no VODKA). **Fechamento pelo usuário**: `classifyExit` em `electron/launcher.ts` (`stopped|user|crash` por código 0, linhas de encerramento no log ou parada pedida), `GameStatus.lastExit.exitKind`, `LastSession.userClosed` (diagnóstico ignora a sessão), sem salto para o Diagnóstico nem frase de erro na Visão geral (`closedByUser`), e família `user-shutdown` (info) no catálogo de log no topo da lista. Testes: `tests/vodka-settings.test.mjs` (espelho, merge, envs, página), `classifyExit` e `userClosed` em `troubleshoot`/`vodka-settings`.
- **Teste do mod menu travava na CI** (timeout 240s/480s, e localmente também): a gravação de combinação depende de timers da página; com a janela fora de vista o Chromium freia os timers e o `seen()` do teste nunca resolvia. A janela passou a ser trazida para frente antes de gravar, o `seen()` ganhou prazo de 90s por botão, e os testes sobem com `VICE_STATION_TEST_DISABLE_THROTTLING=1` (main liga `disable-background-timer-throttling`/`disable-renderer-backgrounding` só com essa env).

## 2.9.0 (2026-12-13)
- **Pacotes de edição do Xbox habilitáveis** (pedido do usuário: quem usa os arquivos do jogo do Xbox relata não ter as vantagens do Ultimate/Vintage que comprou; offline, o xstore do LARP não confirma a compra — `xstore.rs` trata add-on como não comprado, discussão larpcity/larp#1370). Settings `editionUltimate`/`editionVintage` (padrão false, cada um liga sozinho) + cartão em Meu jogo (`EditionsCard` em `src/dashboard/pages/GamePage.tsx`, otimista com volta em falha). Módulo `electron/editions.ts`: Store IDs Ultimate `9PN4LLBR8RCH` / Vintage `9PLVSSH8849X`; grava `bin\mods\durables.txt` (ligado ativo, desligado comentado, IDs extras manuais preservados) e `LARP_OWNED` no `user.env` (merge preserva o resto; builds patcheadas com `owned_ids()` leem, oficiais ignoram); instala o **UE + VCC Otter Larp Unlocker v1.0.0** (github.com/Cupears/ue-vcc-otter-larp-unlocker) com SHA-256 fixado do zip e de cada DLL (`xinput1_4.dll` ao lado do executável + `mods\xstore-durables.dll`; extração com tar.exe), sem tocar no larp.exe (integridade do BUILD.txt segue valendo). Caminhos por port via `larpPaths().port` (`bin\` no LARP City, raiz no VODKA/RDNA). IPC `editions:get/set/install-unlocker/remove-unlocker` (instalar/remover exigem jogo fechado); ao jogar, `ensureEditions` regrava os arquivos (inclusive após atualizar o port) e completa o desbloqueio se faltar, sem bloquear a abertura. Textos nos 14 idiomas (renderer) e 5 mensagens novas do main nos 13 idiomas. Testes em `tests/editions.test.mjs` (regras puras, gravação em pasta falsa, recusa de zip com hash errado via `VICE_STATION_TEST_OTTER_ZIP`, toggles de ponta a ponta). Instalação real do Otter conferida à mão contra o download oficial.

## 2.8.0 (2026-12-12)
- **Terceiro port: Vodka AMD** (`vodka-rdna`, github.com/VGLALALA/vodka-rdna; nomes exibidos: Vodka Nvidia = `vodka`, Vodka AMD = `vodka-rdna`). Pasta "Vodka AMD", pacote `vodka-rdna-win64.zip`, componentes próprios (Shaders+D3D12+FSR+SDL3 via `vodkaRuntimeList` em `electron/vodka.ts`; sem DLSS/Streamline/MFG e sem `nvprofile`), `shader-replace` não exigido no pacote (o get-runtimes baixa). Elegibilidade em `shared/gpu.ts`: `canUseVodkaRdna` (AMD dedicada, não integrada) + `effectivePort` dos três ports. Notícias em `larp-releases.ts` (`vodkaRdnaBase`, cache `vodkaRdnaWeb`, `vodkaRdnaError`; sem espelho próprio). Inspeção/instalação/abertura/backups tratam a família VODKA (`port !== 'larpcity'`) com detalhes por port em `larp.ts`/`larp-install.ts`/`launcher.ts`/`larp-backups.ts` ("Vodka AMD backups"). Interface: `useReleases.rdna`, `PortChoice` filtrando pelos ports com pick, `PortPrompt` generalizado (selo AMD Radeon, `vodkaRdnaPromptSeen`), onboarding e Atualizações com o erro próprio. Passos NVIDIA-only (nvprofile) ficam só no `vodka`.

## 2.6.2 (2026-12-12)
- **Nomes fixos no mapa** (`src/map/MapView.tsx`, pedido do usuário): as regiões ganharam nome em destaque fixo no centroide (`regionCentroid` em `shared/map.ts`, pelo maior anel) em vez de só seguir o mouse; marcadores ganham o nome ao lado do pin com zoom ≥ 2,5× e até 80 na tela (sem sobrepor, via lista de caixas colocadas) e o selecionado sempre. Camada `.mapv-names` em espaço de tela (fora da camada escalada e do canvas, vale nos modos DOM/canvas, janela do mapa e segunda tela); botão **Aa** (`map-names-toggle`, `aria-pressed`, ligado por padrão via `showNames`).

## 2.6.1 (hotfix, 2026-12-12)
- **Detecção de versões novas do LARP City e do VODKA** (`electron/larp-releases.ts`): a 2.6.0 só olhava o Forgejo do LARP City e só ia ao GitHub se ele falhasse — mas a 1.3.1 oficial saiu no github.com com o Forgejo parado na rc.4, então nunca foi vista. Agora cada port consulta **as duas fontes em paralelo** (LARP City: github.com/larpcity/larp + git.larpcity.xyz; VODKA: github.com/skuza-oss/vodka + espelho git.gtahub.st/skuza/vodka, novo `VODKA_FORGE`/`VODKA_MIRROR_REPO` em `shared/types.ts` e env `VICE_STATION_VODKA_FORGE`) e **une por tag** (`mergeReleases`, exportada): o github.com vence na URL/metadados, a outra fonte completa releases e sha256 que só ela tem (pedido do usuário, `sites.txt`); falha de uma fonte só vira erro quando nenhuma responde. `fetchForge` generalizado (repo/port, mensagens do site do VODKA nos 13 idiomas do main, cache `vodkaForgeSums`); link de release do espelho liberado no `shell:open-external`. Testes: caso real da 1.3.1 só no GitHub e do VODKA só no espelho em `larp-releases.test.mjs`.
- **Cópia da versão anterior distingue o port** (`electron/larp-backups.ts`): antes, ao atualizar o VODKA a versão anterior era guardada em "Larp backups" e listada como se fosse do LARP City. Agora o marcador guarda `port` (lido do BUILD.txt da origem, `portOf`), as cópias vão para "VODKA backups" ou "Larp backups" conforme o port, `listBackups` lê as duas pastas e só mostra as cópias da pasta+port atuais (cópias da 2.6.0 sem `port` no marcador têm o port inferido do BUILD.txt da cópia), e a tela de cópias mostra o selo do port em cada uma. Tipo `LarpBackup.port` novo.

## 2.6.0 (pedido do usuário, não publicada até ele aprovar)
- **Opções do LARP** (options.ini) saíram de Meu jogo para a aba `gs-tab-larp` de Ajustes do jogo (`src/components/LarpOptionsCard.tsx`). Meu jogo ficou sem Jogar (só pela Visão geral), sem configuração recomendada e sem importar/exportar (já existem em Ajustes do jogo).
- **Configurações em abas** (`settings-tab-<look|play|pad|system|help>`, dica `settings-tab-hint`; a última aba fica guardada enquanto o app está aberto). Paleta **gold** (`body[data-palette='gold']`).
- **Sons:** cartão `sounds-card` na aba Aparência: `soundVolume` (0–100, padrão 50 = volume de antes; 0 = mudo) vale para `sounds.ts` (`setSoundVolume`/`soundFactor`, posto pelo AppContext) e para o som das conquistas; `navSounds` saiu da aba Controle; som das conquistas (localStorage `vicestation.achievementSound`) também aqui. O Z-ROX não toca som nenhum no jogo (procurado no módulo).
- **Erros do log no Diagnóstico:** `electron/log-catalog.ts` (catálogo tirado das fontes do LARP e do VODKA: ~50 famílias, severidade crash/problem/info, textos via `T()` nos 13 idiomas do main) + `electron/log-scan.ts` (lê o fim de play.log, play.log.err e crashes.log; linhas tracing `WARN|ERROR módulo: mensagem` e `Error: …`; agrupa, conta, 3 exemplos). IPC `diagnosis:log` → cartão `ts-log` (itens `ts-log-<id>`, info escondido até `ts-log-minor`).
- **Mapa só com o pacote do VIceStation** (pedido do usuário): sem importar nem remover pacote (IPC `map:import`/`map:remove-pack` e `MapStore.importPack`/`removeUserPack` removidos). `active()` usa só `bundledDir`; um pacote em `<userData>\map\pack` de versões antigas é ignorado (fica no disco). Categorias e grupos do map.json nos 14 idiomas. As descrições dos marcadores (~6.260 frases, 333 mil caracteres) ainda estão em inglês.
- **VIceMenu:**
  - Botão Injetar agora removido (o usuário não quer o Z-ROX aberto à mão); entra só com "Iniciar com o jogo".
  - Idioma: `ZROX_LANGUAGE` (shared/zroxTheme.ts) liga o idioma do VIceStation ao do Z-ROX (es→es-ES, zh-CN→zh-Hans, nl/ar→en). Mudar o idioma do app grava `language` no Z-ROX settings.txt (`modMenuLanguageChanged`); ao injetar, se o menu ainda está em `en` e o app não, passa para o do app.
  - Textos fixos do movie (`OVERLAY_TEXTS`: MOD MENU, MAIN MENU, SEARCH:, No matches) traduzidos dentro da folga do movie (mesmo tamanho). CJK só com letras que o Z-ROX já usa (a fonte do menu é gerada das letras dos textos de cada idioma: zrox.log "letters needed"), então "SEARCH:" fica em inglês em ja/ko/zh.
  - Nome: `shared/zroxRename.ts` troca no executável inteiro 30 frases com "Z-ROX" por outras do mesmo tamanho em bytes (UTF-8), inclusive o rótulo "Unload Z-ROX" nas 16 tabelas de tradução do Z-ROX e a notificação de entrada "Saved Z-ROX settings restored" (com versão no idioma do menu em `ZROX_NOTICES`). Só bytes de texto mudam (teste confere tamanho; nenhum byte nas .text). Nomes de arquivo não mudam. Strings Rust com tamanho fixo no código (lea + mov edx, len): mesma posição, mesmo tamanho. O título "Z-ROX" de 5 bytes em lang.rs (usado em comparações) não foi trocado; o título do overlay já vem do movie.
  - Z-ROX lê traduções externas (`<idioma> part N.jsonl`, linhas `{"id","en","text"}`; a opção `lang.log_missing` grava `<idioma> to translate.jsonl` com o que falta). Pasta e chave da opção ainda não confirmadas: precisa de teste no jogo.
- Correção do CI da 2.5.1 (gravação da combinação do controle com setInterval em vez de rAF + `data-held` para o teste) incluída.

## 2.5.1 (hotfix, 2026-12-11)
- Pedido do usuário ("bem intuitivo"): aba **Controle** no VIceMenu (`ModMenuPadCombo.tsx`) no lugar do select: cartões RB + ← (pad.menu = none), LB+RB, L3+R3, View+Menu e "Criar a minha" (grava 2–3 botões pela Gamepad API com `data-gamepad-capture="on"`, ignora botões já apertados no começo; nomes do Z-ROX: A B X Y LB RB View Menu L3 R3 D-pad …; gatilhos não). Grava também `start.sw.pad_menu = 1`.
- Quem tinha importado o Mapa-Leonida.zip antes da 2.5 (id `leonida`, sem ícones nem regiões) via letras no mapa: o pacote do usuário tinha prioridade. `MapStore.active()`: se o pacote do usuário tem o mesmo id do que vem com o app, vale o do app (progresso é por id, continua). Outro id importado continua valendo. Teste em map.test.mjs.

## 2.5.0 (pedido do usuário, não publicada; era 2.2.1, o usuário decidiu lançar como 2.5)
- **Regiões:** `pack.regions` ([{id, name, rings}], par-ímpar) validadas em `validatePack`; `indexRegions`/`regionAt` em shared/map.ts. MapView: ao passar o mouse (ou tocar), contorno tracejado (svg na camada) + nome que segue o ponteiro (`data-testid="map-region"`); o cartão usa a região do marcador ou a do ponto.
- **Ícones:** `categories[].icon` = caminhos SVG "d" (grade 24×24, só comandos/números: `PATH_RE`). Sem ícone, inicial. `iconInk` escolhe traço preto/branco pelo contraste. Marcadores próprios: `CUSTOM_ICON` (Lucide map-pin).
- **Filtros:** começam desligados; salvos por pacote em localStorage `vs-map-filters-2` ({packs:{id:[categorias ligadas]}, status}). Caixa por grupo (`map-group-N`), `map-show-all`/`map-hide-all`. A busca procura em tudo e liga a categoria do resultado escolhido. Aviso `map-pick` quando nenhuma categoria ligada tem marcadores.
- **Desempenho:** só desenha o que está na tela; acima de 600 na tela usa canvas (`data-render="canvas"` no viewport) com carimbos por categoria×feito×tamanho e folga de 320 px (arrastar só desloca o canvas por CSS até a folga acabar). Arraste acumulado por quadro (rAF). Lista lateral em useMemo.
- **Big Picture por áreas** (pedido do usuário: subindo a página o foco caía no menu lateral): `nextInZones` em GamepadNav.tsx, usado com o Big Picture, o menu lateral à vista e sem diálogo. Áreas: `.bp-top`, `.bp-rail`, página. Cima/baixo ficam na área; esquerda da página → item ativo do menu (`aria-current`) só se nada mais à esquerda; direita do menu → último item da página (`lastPage`) ou o primeiro à vista. No menu e no topo, cima/baixo não rolam a página.
- **Mapa de Leonida embutido** (pedido do usuário: "não quero importar zip"): o Mapa-Leonida.zip foi extraído em `assets/map` (map.json, map.webp, LICENSE.txt); o instalador já leva a pasta (extraResources → resources\map). O pacote importado pelo usuário tem prioridade. Nos testes, `_helpers.launch` passa `VICE_STATION_MAP_DIR` para uma pasta vazia (os testes partem sem mapa); o teste "Mapa de Leonida que vem com o app" aponta para `assets/map`.
- **VIceMenu** (pedido do usuário, que diz ter autorização do autor do Z-ROX para tudo): aba Mod menu com identidade própria; Z-ROX só como motor (crédito em `modEngine`). Injetor com `windowsHide: true`; IPC `modmenu:settings-window` removido. Aba Funções primeiro, liga/desliga grava na hora (`toggle` em ModMenuPage). `PadOpen` grava `pad.menu` (+ `start.sw.pad_menu = 1`).
  - **Overlay no jogo:** é um movie Scaleform (GFX v10, ~160 KB) dentro do Z-ROX.exe, com código AS3 (Haxe). `shared/zroxTheme.ts` acha o movie pelo conteúdo (`GFX` + `zrox_set`), troca no constant pool do DoABC2 as cores (BANNER_TOP/BOTTOM, ACCENT, ACCENT_DARK, TEXT_DIM, TEXT_DARK, linha 0x2a2a2a) e os textos `Z-ROX` / `Z-ROX  ·  ` por VIceMenu, e encolhe "Invalid date format : " para o movie manter o tamanho exato. As constantes são inline: o branco 0xf2f2f2 (TEXT e HIGHLIGHT) e o painel (pushbyte 0) não mudam. Sem assinatura nem checksum no PE. Não testado dentro do jogo (não rodamos o Z-ROX): se o Z-ROX conferir o movie, desligar `modMenuTheme` volta ao original.
  - `ensureModMenuInstalled` grava a cópia com tema (sha comparado com o esperado); confere uma vez por sessão ao abrir a aba e quando `modMenuTheme` muda. `ModMenuState.theme`: on/off/unsupported.
  - Notificações do próprio Z-ROX no jogo ("Z-ROX is in the game…", "Unload Z-ROX") são strings Rust no código (tamanho fixo): ficam como estão.
- **Mouse x controle** (pedido do usuário): `body[data-input="pad|mouse"]`, posto pelo GamepadNav (controle → pad; mousemove com o cursor em outro lugar da janela (clientX/Y, > 2 px; movementX e screenX vêm zerados no CI), mousedown ou wheel → mouse). No Big Picture com `pad`: `cursor: none` e `pointer-events: none` em `.bp-shell` e `.modal-backdrop`. Os hovers do Big Picture (`.bp-tile`, `.bp-recent-item`, `.bp-rail-item`) só valem com `body:not([data-input="pad"])`: o Chromium nem sempre recalcula o `:hover` do mouse parado (falhou no CI). Testes que clicam depois do controle chamam `wakeMouse(page)` (gamepad.test.mjs).
- **Sons de navegação:** `src/gamepad/sounds.ts` (Web Audio, sem arquivos): move, select, back, page, edge. Setting `navSounds` (padrão true), só no Big Picture. Teste conta `createOscillator`.
- **Pacote Leonida** (fora do app, `N:\VIceStation\Mapa-Leonida.zip`): imagem + lugares do gtadb.org e colecionáveis/atividades/serviços/contornos do fbritoferreira/gta6 (CC BY 4.0), ícones Lucide (ISC). Ainda não embutido no app.


## Resumo
A 2.2.0 (publicada em 2026-12-11) traz o mapa interativo (tracker), a escolha de monitores, a segunda tela no celular, o mod menu Z-ROX e a barra de abas nova.
- **Mapa:** pacote = map.json + imagem (formato e validação em `shared/map.ts`; `validatePack`, `applyAction`, `progressCounts`). `electron/map-store.ts` (`MapStore`): pacote do usuário em `<userData>\map\pack` (importado de pasta ou .zip com tar.exe; só map.json e a imagem são copiados), senão o embutido em `resources\map` (`assets/map`, extraResources; vazio por enquanto). Progresso em `map-progress.json` por id do pacote. Imagem no app pelo protocolo `vsmap://` (CSP do index.html com `img-src vsmap:`).
- **Interface:** `src/map/MapView.tsx` (zoom/arraste por transform, pinça, filtros salvos em localStorage `vs-map-filters`, clique direito cria marcador próprio). Usado na aba Mapa (`MapPage`), na janela do mapa (`index.html#map`, `MapWindow`) e na segunda tela.
- **Monitores:** settings `gameMonitor` (id do monitor do Electron; null = regra antiga `gameOnAppMonitor`) e `mapMonitor` (null = não abre). `MonitorChoice` na Visão geral só com 2+ monitores. Ao jogar: `displayRects` → `startWindowPlacement`; `openMapForGame` abre a janela do mapa maximizada.
- **Segunda tela:** `electron/second-screen.ts`, HTTP em 0.0.0.0:5191..5199, aberta sem senha (escolha do usuário, igual ao Hyrule Tracker). Serve só second.html + assets (Vite multi-página, CSP com `connect-src 'self'`), `/api/state`, `/api/image`, `/api/events` (SSE) e `POST /api/action` (só JSON, até 16 KB; só `done` e `note`). Liga só com mapa carregado e `secondScreen` true. QR por `qrcode-generator` (MIT) no processo principal. Teste: `VICE_STATION_SECOND_SCREEN_PORT`.
- **Mod menu:** Z-ROX 0.2.7 "cyberlixo version" pt-BR (`assets/modmenu/Z-ROX.exe`, sha256 4af45b35…; o zip do usuário trazia também log, store.txt com roupas/pessoas salvas e settings de quem usou: ficaram de fora, a pedido). Copiado para `<userData>\modmenu` (o menu escreve ao lado do exe). `shared/modmenu.ts` lê/escreve o "Z-ROX settings.txt" (só troca valores de language/key/pad/num/start/opt) e lê a situação do `Data\zrox.log`. Setting `modMenuAutoStart` (padrão false) roda `Z-ROX.exe --early` ao jogar. Testes: `VICE_STATION_MODMENU_DIR`. Nunca rodar o injetor nos testes.
- **Barra de abas:** grupos (início, jogo, progresso, sistema) com divisores e ícones do Big Picture; `useNavDensity` em Dashboard.tsx: ícone+nome → só nomes (`tight`) → só ícones (`compact`, a aba aberta mantém o nome).
- **Confirmações com controle** (pedido do usuário: no Big Picture o "sim/não" ao desmarcar conquista só ia com o mouse): todo `window.confirm` virou `askConfirm()` (`src/components/ConfirmDialog.tsx`, `ConfirmHost` no Root), um alertdialog com Sim (foco) e Não (`data-gamepad-cancel`). Testes usam `autoConfirm(page)` de _helpers no lugar de `page.on('dialog')`.
- O Z-ROX.exe só é copiado para a pasta de dados quando a aba Mod menu abre ou o menu é usado (antes era a cada abertura do app).
- **Pendente:** os dados do GTABase (imagem e marcadores). A leitura automática do site foi bloqueada (403 / bloqueio de acesso); o usuário diz ter autorização e deve mandar os arquivos para virar o pacote embutido com crédito.

Resumo da 2.1.0:
A 2.1.0 (pedido do usuário) adiciona o VODKA (github.com/skuza-oss/vodka, fork do LARP só para NVIDIA RTX) e troca o site do LARP City para git.larpcity.xyz.
- **Quem vê o VODKA:** `isRtx`/`canUseVodka`/`effectivePort` em shared/gpu.ts. Só NVIDIA RTX (na build escolhida, inclusive em PC híbrido); GTX, AMD e Intel vão direto para o LARP City, mesmo com `larpPort: 'vodka'` salvo.
- **Escolha:** `PortChoice` (Atualizações e assistente) mostra os dois ports com versão e data, e o selo "Mais recente" pela data de publicação (`newestPort` em shared/versions.ts; as numerações não são comparáveis). `PortPrompt` aparece uma vez na inicialização (`portPromptSeen`) para RTX que ainda não usa o VODKA. Setting `larpPort` (null = LARP City).
- **Releases** (electron/larp-releases.ts): LARP City pela API do Forgejo (`/api/v1/repos/larpcity/larp/releases?limit=50`, uma requisição; sha256 do body ou do SHA256SUMS.txt, guardado em `forgeSums`), com as páginas do github.com/larpcity/larp como reserva. VODKA pelas páginas do github.com/skuza-oss/vodka (mesma leitura sem API). Cada release e asset tem `port`. Cache `larp-releases-web.json` = `{larpWeb, vodkaWeb, forgeSums}` (o formato antigo por tag vira `larpWeb`). Testes: `VICE_STATION_LARP_FORGE`, `VICE_STATION_VODKA_API` (com `VICE_STATION_LARP_API` setado, os dois ficam desligados se não forem dados).
- **Pasta do VODKA:** zip `vodka-win64.zip` com vodka.exe, vodka-launcher.exe, shader-replace\, scripts\get-runtimes.ps1, CHANGELOG.md; sem BUILD.txt. O VIceStation grava BUILD.txt próprio (`VODKA vX - Windows NVIDIA (FULL)`, `Port: vodka`, `vodka.exe SHA-256`), options.ini próprio (frame_rate, stream_budget), game-dir.txt e launcher-config.json (portátil, ao lado do exe; mescla só paths). Pasta `VODKA` ao lado da do LARP; trocar de port = `saves-only`. `inspectLarp` reconhece a pasta sem BUILD.txt (versão do CHANGELOG.md).
- **Componentes:** `installRuntimes` (electron/vodka.ts) roda o get-runtimes.ps1 do pacote com `-Command` (com `-File` a lista vira um texto só e o ValidateSet recusa; conferido com o script real e -WhatIf). Falha não desfaz a instalação; `prepareVodkaLaunch` tenta de novo ao jogar. `VICE_STATION_TEST_VODKA_RUNTIMES=skip` pula.
- **Abrir:** `vodkaCommand` reproduz o `prepare_command` do launcher do VODKA 0.5.5 (env LARP_*, `run <gameDir>\game_scarlett_master.exe --execute --console <perfil> -- -skipToIIS`), saída em logs\play.log. `vodka.exe nvprofile` (0 ok, 2 precisa de admin, 3 nada a fazer; heap fixo de 2 GB) no lugar do nv-profile do LARP.
- **Outros:** recomendação de FG DLSS em toda RTX no VODKA (MFG-Unlocker); Controles mostra a explicação do VODKA (F10 → Controls); Diagnóstico sem zip-logs no VODKA.
- **Atualizações num lugar só** (pedido do usuário): o cartão do VIceStation saiu de Configurações para Atualizações (`src/components/AppUpdateCard.tsx`, com `useAppUpdate`). A página abre com um resumo (`update-overview`): cartões `update-tile-game` e `update-tile-app`, com selo de estado (`*-status`, `data-tone`) e o próximo passo; `check-all-updates` consulta o jogo e o app. Ponto do menu, faixa do topo e pergunta do app levam para Atualizações.
- **Builds de teste à vista** (pedido do usuário): `ReleaseChannel` no começo do cartão do jogo, Estável × Builds de teste, cada um com a versão mais recente que traria (`pickFull`); continua sendo a setting `includePrereleases`. Histórico com 5 releases e "Mostrar todas".
- **Pular a intro** (pedido do usuário): setting `skipIntro` (padrão true), chave `skip-intro` na Visão geral. LARP City: `-Intro` no launch.ps1 quando desligado (só se o script tiver o parâmetro; senão fica no log); VODKA: sem `-skipToIIS` depois do `--`.
- **Não testado de verdade:** abrir o jogo pelo VODKA (o PC de desenvolvimento tem RX 9070 XT). O fluxo é coberto por tests/vodka.test.mjs com zip, get-runtimes.ps1 e servidores falsos.

Resumo da 2.0.1:
A 2.0.1 corrige o EPERM ao atualizar o LARP (relatado pelo usuário: "rename 'N:\larp AMD' -> 'N:\larp AMD (v1.3.1-rc.3 anterior)'").
- Causa, reproduzida: o fs.watch em data\7952987A (vigia do F10 em main.ts) impede o Windows de renomear a pasta-mãe. A vigia na própria pasta não atrapalha, só a de uma subpasta.
- `electron/larp-locks.ts`: `renameLarpDir` solta as vigias registradas (`onReleaseLarpDir`) a cada tentativa e tenta até 8 vezes (~6 s) em EPERM/EBUSY/EACCES; depois lança `FolderInUseError` com mensagem nos 14 idiomas. Usado na instalação/atualização (larp-install.ts) e ao restaurar saves (backups.ts).
- Testes: tests/larp-locks.test.mjs e o teste "Atualizar agora" de install.test.mjs, que agora abre Ajustes do jogo e Controles antes de atualizar. Os testes de instalação precisam do jogo fechado: com um larp.exe real aberto no PC, o app adia a atualização para quando o jogo fechar.

A 2.0.0 (pedido do usuário: juntar Discord, layout e Big Picture e lançar como 2.0) traz:
- **Menos rolagem.** Controles em abas (`ctl-tab-*`; a aba fica em sessionStorage `vice:controls-tab`) com um grupo de teclas por vez (`ctl-group-*`). Conquistas em grade (`.ach-list` com auto-fill de 330 px) e barra de filtros fixa.
- **Big Picture estilo Steam.** Menu lateral fixo (`Rail` em BigPicture.tsx, `data-testid="bp-rail"`); só `.bp-page` rola.
- **Controle nas páginas longas** (GamepadNav.tsx): `scroller()` acha a área que rola; o analógico direito rola essa área (antes mirava `.content`, que não existe no Big Picture). Para cima/baixo, `scrollInstead()` rola meia tela quando o próximo item está fora da área ou longe, e assim dá para voltar ao topo antes de ir para o "Voltar". No Big Picture o foco fica centralizado. A barra `.pad-hints` saiu do direcional.
- Teste novo em gamepad.test.mjs: desce até o fim de Conquistas, volta ao topo, chega no Voltar e no menu, e rola com o analógico.

E o que seria a 1.6.0:
- **Status do Discord (Rich Presence)** em `electron/discord-presence.ts`, sem dependência nova: fala com o Discord aberto no PC pelo pipe local `\\?\pipe\discord-ipc-0..9` (opcode + tamanho em int32 LE + JSON; handshake `{v:1, client_id}`, depois `SET_ACTIVITY`).
  - Enquanto o jogo roda, o perfil mostra "Jogando <nome do aplicativo do Discord>" com o contador da sessão (`status.startedAt`) e "N de 55 conquistas". Atualiza a cada conquista (automática ou manual) e some quando o jogo fecha.
  - O nome vem do aplicativo cadastrado no portal de desenvolvedores do Discord, chamado "Grand Theft Auto VI". O ID fica em `DISCORD_APP_ID` (a variável `VICE_STATION_DISCORD_APP_ID` serve para testar). Sem ID, o recurso fica parado e só registra no log. A imagem grande usa o asset `cover` do aplicativo, se houver.
  - Setting `discordPresence` (padrão ligado), em Configurações → Meu jogo. Sem Discord aberto, tenta de novo a cada 15 s enquanto o jogo roda.
  - Teste `tests/discord-presence.test.mjs` com um Discord falso (`VICE_STATION_DISCORD_PIPE`).

Resumo da 1.5.1:
- **Reinstalação limpa para o código -2147483645 (0x80000003)**, por decisão do projeto: em toda parada com esse código, o Diagnóstico põe "Reinstalar o LARP do zero (ficam só os saves)" como primeira ação (`reinstall-larp`, com confirmação).
  - `runCleanReinstall` (larp-auto-update.ts) baixa a FULL da mesma versão instalada (ou a mais recente, se ela não estiver mais publicada) e chama `installLarp` com `migrateMode: 'saves-only'`. Só vêm `data\7952987A\saves` e `storage`.
  - A versão atual vira cópia em "Larp backups"; o resto da data\ antiga fica em "(vX anterior)", que nunca é apagada.
  - O andamento usa o mesmo estado da atualização automática, com `kind: 'reinstall'` (textos próprios no aviso do topo e em Atualizações).
- **Escolha da build em PC com vídeo integrado + dedicada de fabricantes diferentes** (`buildChoices` e `chosenVariant` em shared/gpu.ts e a setting `larpBuildVendor`, em que null = a recomendada).
  - Atualizações mostra as opções, com a da dedicada marcada como Recomendada; tudo vem das placas de vídeo, nunca do nome do processador.
  - A escolha vale para baixar, instalar, a validação do BUILD.txt e o aviso de build trocada ao jogar.
  - Trocar de fabricante instala a build nova na pasta dela ("Larp AMD"…), ao lado da atual, levando saves, controles e opções; a atual não é tocada.
  - Mesmo fabricante (ex.: Ryzen 5600G + RX 9060 XT) ou uma placa só: não há escolha.
- **Releases pelas 3 primeiras páginas** (`parseReleasesPage`, `RELEASE_PAGES = 3`): o feed releases.atom só traz as 10 últimas, e em 12/2026 eram todas rc da 1.3.1 de NVIDIA, Arc e Linux; a v1.3.1-amd-rc.* estava na página 2 e não aparecia. Cada consulta faz 4 pedidos: /latest e as páginas 1 a 3. O selo "Pre-release" vem da página, e os arquivos de cada tag continuam em cache. Conferido com as páginas reais do GitHub, que não são guardadas no repositório.
- **Versões anteriores:** o histórico de Atualizações lista todas as releases lidas da placa, com "Baixar esta versão" (o InstallLarp abre embaixo dela). Instalar uma versão mais velha que a mais recente grava `larpHoldVersion`. Enquanto a instalada for essa, `runAutoUpdate` fica em `held`, sem pergunta e sem instalação; "Voltar a receber atualizações" (`larp:release-hold`) limpa e procura de novo.
- **DLL do jogo ausente** (log real de 10/12, RX 7600 no Windows 10): o play.log tinha "bound game_scarlett_master.exe: … 4 missing" e "missing amd_fidelityfx_loader_xbox.dll!ffxCreateContext…", e o jogo caía com 0x80000003 dois segundos depois. Nos logs que funcionam esse DLL aparece em "bound" e o exe tem "0 missing". Novo diagnóstico `game-files-incomplete`: vem antes das regras do 0x80000003 e não oferece reinstalar o LARP, porque o arquivo é do jogo.
- **Pasta do jogo com [ ]** (print de usuário: "no game_scarlett_master.exe in D:\…[…]\…"): o configure.ps1 e o launch.ps1 do LARP usam Test-Path sem -LiteralPath, e o PowerShell lê os colchetes como curinga. Reproduzido: Test-Path dá False e -LiteralPath dá True.
  - Com `[`, `]`, `*` ou `?` no caminho, o VIceStation grava o game-dir.txt ele mesmo (UTF-8 com BOM, como o script).
  - O launch-vicestation.ps1 (a cópia que já existia) troca "Test-Path $title" por "Test-Path -LiteralPath $title".
  - Os arquivos do LARP não são alterados. A pasta do próprio LARP com colchetes não foi tratada.
- **Falhas de instalação vão para o log.** Um log de usuário (1.2.5) mostrava vários "Baixando…" sem resultado nenhum. Agora antivírus é reconhecido de duas formas: pela mensagem do tar.exe ("virus"/"potentially unwanted") e pelo bin\larp.exe que some logo depois de extraído. Nos dois casos aparece uma mensagem que aponta para o Histórico de proteção.

Resumo da 1.5.0:
- **Pergunta "nova atualização encontrada, deseja atualizar?"** (`src/components/UpdatePrompt.tsx`), para o LARP City e para o VIceStation. As opções são Atualizar agora, Ver novidades e Agora não; o "Agora não" vale por versão até o app ser aberto de novo. O LARP vem primeiro.
  - LARP: `runAutoUpdate` só instala sozinho se `autoUpdateLarp` estiver ligado e `askBeforeUpdate` desligado. Senão fica em `available`, e o "Atualizar agora" chama `larp:update-now` → `approveAndRun()`, que instala aquela versão (ou espera o jogo fechar).
  - A página Atualizações tem três modos: Perguntar (padrão), Atualizar sozinho e Só avisar.
  - App: "Atualizar agora" chama `updateAndRestart`; a janela mostra o download e o reinício.
  - Configurações → "Perguntar antes de atualizar" controla `askBeforeUpdate`.
  - Aviso do Windows (`Notification`) quando o VIceStation não está à vista. Só no app instalado, uma vez por versão; `setAppUserModelId('com.vicestation.desktop')`.
- **Cópias das versões anteriores do LARP** (`electron/larp-backups.ts`):
  - na atualização, a versão anterior vira `<pasta-mãe>\Larp backups\<pasta> vX (AAAA-MM-DD)`, só com bin\ e os arquivos da raiz, mais o marcador `vicestation-backup.json`. cache\, data\ e logs\ ficam de fora;
  - a pasta antiga é apagada só se todos os arquivos de data\ estiverem na nova com o mesmo tamanho. Senão fica como "(vX anterior)" só com data\, e nunca é apagada;
  - no máximo 2 cópias por pasta do LARP, cada uma por 30 dias; a limpeza roda ao abrir e depois de instalar ou restaurar. Só apaga pastas com o marcador e nunca uma cópia com data\;
  - Restaurar: a versão atual vira cópia antes; cache, data e logs ficam; controls.ini e game-dir.txt seguem e os valores do options.ini são reaplicados. Se der erro, desfaz.
- As pastas "(vX anterior)" de versões antigas do VIceStation não são tocadas.

Resumo da 1.2.6:
- **Jogo no monitor do VIceStation** (`electron/window-place.ts`): o LARP não tem opção nem variável para escolher o monitor; no modo sem borda a janela "cobre o monitor dela". Por isso, logo depois de abrir o jogo, um script PowerShell fixo (Add-Type com EnumWindows/SetWindowPos, sem comando externo) procura a janela do `larp.exe` e a leva ao monitor em que o VIceStation estava. Em tela cheia sem borda, ela passa a cobrir o monitor de destino; janela comum fica centralizada na área de trabalho. Move no máximo 3 vezes e para quando o jogo fecha. Opção `gameOnAppMonitor`, ligada por padrão. Não mexe em arquivos do jogo.
- **Placas sem suporte** (`gpuSupport` em `shared/gpu.ts`): só afirma pelo nome o que é certo, ou seja, famílias sem DirectX 12 Ultimate (GTX 10/16, GTX/GT antigas, RX 400/500, RX 5000, Vega, R5/R7/R9/HD, Intel UHD/Iris). Aparece no Diagnóstico (verificação `gpu-support`), no assistente e numa confirmação antes de jogar (uma vez por sessão do app).
- **Diagnóstico com os logs reais dos usuários:**
  - nova regra `unsupported-gpu` ("unsupported GPU", "skipping adapter without enhanced barriers" ou código 78), antes das outras, porque o log da RX 580 termina num WaterTarget que não é a causa;
  - `+0x2279daa` → `stream-budget-low` e `+0x2219650` → `series-s-native`, com as correções `stream-budget-default` e `upscaler-mode-default`;
  - breakpoint fora do guia com `stream_budget` numérico: sugere `default`, como dica;
  - o `play.log` agora é lido no começo (192 KB) e no fim, sem códigos ANSI.
- **Capa do jogo** (`electron/game-art.ts`): lê `SplashScreenImage` e o maior `*Logo` do `MicrosoftGame.Config` da cópia do usuário. Só aceita nome de arquivo dentro da pasta do jogo, até 12 MB, e entrega como data URL. Aparece na Visão geral e no Big Picture.
- **Big Picture:** capa ao lado do Jogar, tempo da sessão ao vivo, as 4 conquistas mais recentes, perfil, controle conectado e animações (respeitando "reduzir movimento").
- **Crédito "por Nicknrss"** na barra de cima, nas boas-vindas do assistente, no Big Picture, em Configurações → Sobre (com link para o repositório) e no README.
- **Logo novo:** o V em dois tons (a dobra) e o C com brilho; o ícone do app foi refeito (`npm run icon`).
- **Correção:** no tema claro sem paleta, `--accent` era resolvido no `:root` com o branco do tema escuro. Agora é resolvido também no `body`.

Resumo da 1.2.5:
- **Big Picture novo:** layout próprio de console (`src/bigpicture/BigPicture.tsx`). A tela inicial tem o jogo em destaque, o Jogar grande já em foco, a jornada, o relógio e blocos para cada área. As páginas abrem numa moldura em tela cheia, com "Voltar".
- **Assistente pergunta antes:** na etapa do LARP, antes de selecionar ou baixar, aparece "Você já tem o LARP City neste PC?", sem nada pré-escolhido. *Sim* mostra a seleção da pasta e *Não* mostra o download. Se já houver uma pasta configurada, vem marcado *Sim*.
- **Nomes das conquistas no idioma do usuário:** antes só as descrições eram traduzidas. `ACHIEVEMENT_NAMES` e `achievementName()` em `shared/achievement-texts.ts` cobrem os 13 idiomas além do inglês, que usa o original. Valem na página Conquistas, na Visão geral e na notificação. A busca acha pelo nome traduzido e pelo original.
- **Solucionador virou Diagnóstico** (em português e espanhol; os outros idiomas já usavam termos equivalentes). Por dentro, o id da página continua `troubleshoot`.
- **Big Picture sempre em tela cheia:** o processo principal devolve a janela à tela cheia em `leave-full-screen`, `restore`, `show` e `focus`. Só sai saindo do Big Picture.
- **PCs com placa integrada e dedicada:** a regra única `shared/gpu.ts` (`primaryGpu`, `isIntegrated`, `isHybrid`) passou a valer para a build, a recomendação, o diagnóstico, a Visão geral e o assistente.
  - Corrige a build AMD escolhida em notebooks com Ryzen + RTX.
  - Corrige a integrada do Core Ultra ("Intel Arc Graphics"), que era tomada por uma Arc dedicada.
  - A preferência de alto desempenho do Windows passa a ser gravada antes de jogar, para o `larp.exe` e o `Game_Scarlett_Master.exe`. É a opção `preferDedicatedGpu`, ligada por padrão e visível só em PC híbrido.

Resumo da 1.2.0:
A 1.2.0 foca em rodar o jogo bem e em usar o VIceStation pelo controle:
- **Recomendação por nível da placa** (fraca = Baixo, média = Médio, forte = Alto, nunca Ultra; as opções mais pesadas um degrau abaixo), com **meta de 60 FPS na tela** (frame_rate 30 + geração de quadros 2x; DLSS nas RTX 40/50, FSR nas outras).
- **Medição real:** lê as linhas de FPS do `play.log` (mediana da última sessão) e sobe ou desce um nível conforme o resultado.
- **Ajuste automático ao fechar o jogo, opcional** (desligado por padrão), com cópia dos arquivos antes e **Desfazer** (que também desliga o ajuste).
- **Aba Avançado:** busca própria e predefinições Baixo/Médio/Alto/Ultra/Padrão/Recomendado.
- **Modo controle** (Xbox, PlayStation, qualquer controle pela Gamepad API) e **Big Picture** em tela cheia.
- **Paleta XBOX.**
- **Solucionador:** verificação de `rt_local_shadows` acima de Baixo (sombras quadriculadas, larpcity/larp#2806). A recomendação da 1.1.0 sugeria Médio nessa opção em placas de 10 a 12 GB; corrigido.
- **Sem a API do GitHub:** as releases do LARP vêm das páginas comuns do github.com (`releases/latest`, `releases.atom`, `releases/expanded_assets/<tag>`, `releases/tag/<tag>`), com cache por tag. Depois da primeira consulta são só 2 pedidos.
- README reescrito do zero (em inglês).

## Arquitetura
```
electron/   main process (CommonJS compilado por tsc → build/electron)
  main.ts            ciclo de vida, janela (Mica), tema nativo, IPC com verificação de origem
  preload.ts         ponte contextBridge (window.viceStation); roda em sandbox
  settings.ts        settings.json atômico, normalização, importação da 0.2.6
  system.ts          detecção de Windows, CPU, RAM e GPU (VRAM pelo registro)
  game.ts            seleção e verificação do Game_Scarlett_Master.exe
  larp.ts            BUILD.txt, SHA-256 do larp.exe, options.ini e game-dir.txt
  larp-releases.ts   releases do larpcity/larp pelas páginas do github.com (sem API), variantes por nome de pacote, cache por tag e offline
  larp-install.ts    download, SHA-256, extração (tar.exe), validação, migração e instalação
  launcher.ts        configure.ps1 / launch.ps1, estado do jogo e detecção de jogo aberto
  saves.ts           leitura dos saves no formato XGameSave do LARP (somente leitura)
  game-settings.ts   settings.ini do LARP (ajustes do F10): leitura e edição linha a linha, como o próprio LARP
  controls.ts        controls.ini e menu_style.ini do LARP; launch-vicestation.ps1 quando a escolha de ícones exige
  transfer.ts        importar/exportar configurações (formato do F10) e saves (.zip com saves e storage)
  (shared/gpu.ts      placa principal em PC com integrada e dedicada; placas sem DirectX 12 Ultimate)
  recommend.ts       configuração recomendada: nível da placa, meta de 60 FPS, medição do play.log
  perf.ts            FPS e uso da placa medidos pelo LARP (linhas larp_gpu::host do play.log)
  auto-tune.ts       ajuste automático opcional ao fechar o jogo, com cópia e desfazer
  larp-auto-update.ts atualização automática do LARP City na pasta atual
  achievements.ts    conquistas locais (achievements.json): desbloquear, desmarcar, Mítica automática
  achievement-watch.ts leitura do play.log e do achievements.txt do LARP
  play-stats.ts      tempo de jogo das sessões abertas pelo VIceStation
  i18n.ts, i18n-main/ mensagens do processo principal nos 14 idiomas
  larp-backups.ts    cópias leves das versões anteriores do LARP (bin + arquivos), limite 2 / 30 dias, restaurar
  window-place.ts    leva a janela do jogo ao monitor do VIceStation (script PowerShell fixo)
  game-art.ts        capa e arte do jogo pelo MicrosoftGame.Config da cópia do usuário
  diagnose.ts        diagnóstico de fechamentos (código + play.log + crashes.log), verificações preventivas e correções
  backups.ts         backup, restauração com backup de segurança, backup automático antes de jogar
  app-updater.ts     atualização do VIceStation (electron-updater, GitHub Releases)
  logger.ts          log em arquivo com rotação
shared/
  types.ts           tipos e constantes comuns (versão, repositórios, API)
  versions.ts        comparação de versões e escolha da build FULL
  larp/controls.ts   as 40 ações, o perfil Classic PC e os nomes de tecla do controls.ini (LARP v1.3.0)
  achievements.ts    as 55 conquistas do GTA VI (nome, descrição, G, nível, secreta), com as fontes
  achievement-texts.ts descrições das conquistas traduzidas
  locale.ts          escolha do idioma a partir do locale do Windows
  larp/catalog.ts    os 104 ajustes do settings.ini, extraídos do código-fonte do LARP City v1.3.0
src/        interface React (Vite → build/renderer)
  onboarding/        assistente de 6 etapas
  components/        Logo, LaunchButton, LarpPicker/ProfilePicker, InstallLarp, ReleaseNotes
  dashboard/         barra superior e páginas
  i18n/              14 idiomas completos: locales/<lang>.ts (interface) e locales/larp-<lang>.ts (catálogo do LARP), tipados
scripts/render-icon.cjs  gera assets/icon.png (npm run icon)
tests/      node:test + Playwright/Electron; servidor local no lugar das páginas de release do github.com
.github/    CI, release por tag e modelos de issue
```
Dados do usuário: `%APPDATA%/vice-station/` (`settings.json`, `last-session.json`, `achievements.json`, `play-stats.json`, `logs/`, `backups/`).

## Funcionalidades disponíveis
- Assistente de primeira execução: boas-vindas, idioma (sugerido pelo Windows), executável, diagnóstico, compatibilidade (baixar e instalar ou selecionar pasta existente, e perfil) e resumo. Só aparece na primeira vez e pode ser refeito nas Configurações.
- **Instalação do LARP City pelo GitHub:** build FULL escolhida pelo fabricante da GPU (NVIDIA, AMD; Intel Arc só como build de teste), na pasta fixa `Larp AMD` / `Larp NVIDIA` / `Larp Intel Arc` dentro da pasta escolhida, com espaço livre e necessário, progresso, cancelamento, SHA-256 do download e validação do `BUILD.txt` antes de entrar no lugar. Migração opcional de `data\`, `controls.ini`, `game-dir.txt` e valores do `options.ini`. Numa atualização, a versão atual é renomeada para `Larp AMD (vX anterior)`, nunca apagada.
- **Atualizações:** versão instalada × mais recente, novidades da release, histórico, builds de teste opcionais e cache para uso sem internet.
- **Jogar:** inicialização real pelo `bin\launch.ps1` do LARP, com perfil Series X/S, verificação de integridade (SHA-256), `game-dir.txt` automático, detecção de jogo já aberto e estado da sessão.
- Meu jogo: dados da build, integridade, perfil, editor do `options.ini` e `play.log`.
- **Ajustes do jogo:** em abas (Recomendado, Tela, Gráficos, Interface, Sistema, Avançado, Importar e exportar); 22 ajustes de imagem do F10 e 81 **Opções avançadas** (os "untested" do LARP) em 7 grupos, tudo traduzido; controle por tipo (botões, deslizante, lista), busca geral, filtro de alterados, atalhos de grupo, ↺ por ajuste e barra de salvar; edição linha a linha do `settings.ini` (comentários e chaves desconhecidas mantidos, chaves renomeadas reconhecidas, `.bak`), bloqueada com o jogo aberto; `frame_rate` travado porque vem do `options.ini`.
- **Solucionador:** diagnóstico do último fechamento (Device Removed, amdxc64, WaterTarget, ttdb ausente, resolução personalizada, pacote incompleto, ou desconhecido), aberto sozinho quando o jogo fecha com erro; correções com um clique (shader heap NVIDIA por `larp.exe nv-profile` em PowerShell de administrador, Series S, `stream_budget`, GPU de alto desempenho, limpar cache, resolução padrão, `larp.exe zip-logs`); verificação preventiva; oferta da correção NVIDIA antes de jogar.
- Janela minimizada enquanto o jogo roda, restaurada quando ele fecha (opcional). **Botão Parar** com confirmação: fecha normalmente e força só se preciso; não conta como erro.
- **Controles:** modo e ícones (`menu_style.ini`), mouse e direção e teclas com captura e perfis (`controls.ini`), DualSense e teste de controle pela Gamepad API (botões, gatilhos, analógicos, vibração, lista de botões testados).
- **Sincronização com o F10:** `settings.ini`, `controls.ini` e `menu_style.ini` observados; as páginas se atualizam sozinhas.
- Detecção local de Windows, arquitetura, CPU, núcleos e threads, RAM, GPU, fabricante, VRAM e driver.
- Visão geral com o botão Jogar, última sessão, progresso nas conquistas, últimas conquistas, tempo de jogo, último save e backup, versão do LARP, hardware e perfil. O save é criptografado: a porcentagem vem das conquistas.
- Configurações: tema (claro, escuro, sistema) e paleta (Grafite, Vice City, Sunset, Leonida); idioma; hardware com nova detecção; **atualizações do VIceStation** (verificar, baixar, reiniciar e atualizar; verificação ao abrir opcional); logs; refazer o onboarding; versão e pasta de dados.
- **Saves:** saves reais da instalação (nome de exibição, data, tamanho, gravação) e armazenamento do jogo.
- **Backups:** manual com observação, restaurar com backup de segurança, apagar com confirmação, pasta configurável, backup automático antes de jogar com limite de cópias, bloqueio com o jogo aberto.
- **Conquistas locais:** 55 conquistas (1.000 G), cada uma com ícone próprio e descrição traduzida, com resumo, filtros, busca, secretas escondidas até Mostrar, Mítica automática, Desmarcar com confirmação e notificação animada com som opcional. Nada sai do PC.
- **Configuração recomendada:** upscaler, resolução, modo, texturas, Reflex, pipelines, perfil e `stream_budget` pela GPU, VRAM, RAM e tela, com motivo e escolha do que aplicar; nas placas de até 12 GB, também 13 Opções avançadas que mais gastam VRAM (desmarcadas por padrão).
- **Importar/exportar configurações** (formato do F10, sem nada específico da máquina) e **saves** (`.zip`, backup ou pasta, com backup de segurança; cria `data\\7952987A\\saves` numa instalação nova).
- **Alterações não salvas:** ao trocar de página com rascunho em Ajustes do jogo ou em Meu jogo, pergunta Salvar / Cancelar alterações / Continuar editando.
- **Avisos de atualização** do VIceStation e do LARP no topo das páginas e com ponto no menu.
- **Atualização automática do LARP** na própria pasta da instalação atual (ao abrir e a cada 6 h; espera o jogo fechar; desligável), com aviso e progresso; manual também na pasta atual, com "Mudar local".
- Persistência entre sessões e importação automática dos dados da 0.2.6.

## Ainda não implementado
- **Detecção automática das conquistas:** o jogo chama `XblAchievementsUpdateAchievementAsync`, que manda o progresso à Xbox Network. O LARP v1.3.0 não implementa a Xbox Network e não registra essas chamadas (o `larp.exe` não tem nenhuma referência a conquistas), e os saves são criptografados. Por isso o desbloqueio é marcado pelo jogador. Injetar código no jogo ou trocar DLLs dele para detectar está fora de questão.
- Trocar os botões do próprio controle: o LARP v1.3.0 não oferece. O `controls.ini` só liga teclado e mouse aos botões.
- Pacotes UPDATE do LARP: o app sempre instala a build FULL numa pasta nova (o caminho recomendado pelo LARP); não aplica UPDATE sobre uma pasta existente.
- Assinatura digital do instalador (SmartScreen avisa na primeira instalação).
- Ficam no inglês original: as dicas das ações de controle (texto ao passar o mouse) e os nomes das conquistas e das missões, como no jogo.
- Porcentagem de conclusão lida do save: o save é criptografado.
- Mover uma instalação existente do LARP para outra pasta. Hoje "Mudar local" vale para a próxima instalação ou atualização.

## Plano das próximas versões
- Conquistas automáticas de fato dependem da PR larpcity/larp#3313: ela foi aprovada, mas ainda não foi incluída numa versão do LARP. O VIceStation já lê o formato dela. Não abrimos uma PR própria, porque concorreria com essa (regras do `AGENTS.md` §3 do LARP).
- A atualização do app 1.2.6 → 1.5.0 pelo próprio VIceStation (com a pergunta nova) só pode ser conferida de ponta a ponta depois de publicar a 1.5.0.
- O aviso do Windows só aparece no app instalado; não é coberto pelos testes automáticos.
- A causa dos downloads sem resultado no log de usuário da 1.2.5 não foi confirmada: o log daquela versão não registrava falhas. O texto do tar.exe para arquivo bloqueado por antivírus foi coberto só pelo padrão da mensagem do Windows, sem um caso real.
- Na escolha de build, a atualização automática continua seguindo o fabricante da build instalada; trocar de fabricante é sempre pelo botão de instalar. A release não tem o `.blockmap`: o electron-updater cai para o download completo.
- Mover a janela do jogo foi testado com uma janela de teste e com o segundo monitor real deste PC; com o jogo de verdade, ainda falta conferir numa sessão.
- A recomendação e o ajuste automático foram testados com sessões simuladas; o ganho real de FPS no jogo depende de quem jogar e medir (a configuração foi aplicada no PC de teste, RX 9070 XT, e aguarda uma sessão).
- Importar backups de outra pasta e exportar um save isolado.

## Verificação desta entrega
Comandos executados no Windows 11 (build 26300, AMD Radeon RX 9070 XT, dois monitores):
- `npm test`: **169 de 169 passando**. Novos ou alterados na 1.5.1:
  - **releases:** a rc da AMD na página 2 é encontrada, com o selo de teste; a página 4 não é lida; consultas seguintes fazem só /latest + 3 páginas;
  - **versão anterior:** com "Atualizar sozinho", "Baixar esta versão" na v9.8.0 instala com os saves, a v9.9.9 vira cópia, as atualizações ficam paradas (nem pergunta nem reinstala); "Voltar a receber atualizações" volta para a v9.9.9;
  - **DLL do jogo ausente:** log real reduzido → `game-files-incomplete` com o nome do DLL, sem `reinstall-larp`; com "0 missing" vale a regra geral;
  - **pasta com [ ]:** o configure.ps1 do pacote recusa (bug reproduzido); pelo VIceStation o jogo abre, game-dir.txt com BOM, launch-vicestation.ps1 com -LiteralPath e launch.ps1 original intacto;
  - **reinstalação limpa:** BUILD.txt de novo; saves e storage ficaram; settings.ini do F10, controls.ini e cache sumiram; options.ini do pacote; cópia em "Larp backups" com os controles antigos; pasta "(vX anterior)" só com a data\ antiga;
  - **diagnóstico:** 0x80000003 sempre com `reinstall-larp` primeiro (com confirmação); outros códigos sem ela;
  - **antivírus:** pacote sem bin\larp.exe recusado com a mensagem de quarentena, sem deixar nada na pasta;
  - **escolha de build:** Ryzen com gráfico + RTX mostra duas opções, a NVIDIA recomendada e marcada; instalar a NVIDIA, trocar para AMD e instalar põe "Larp AMD" ao lado, com os saves, sem tocar na NVIDIA; voltar à recomendada grava null; uma placa só não mostra a escolha; regras unitárias de `buildChoices`/`chosenVariant`, inclusive escolha inválida ignorada.
- Conferido visualmente: a escolha de build em Atualizações (tema claro).
- Na 1.5.0: **159 de 159**. Novos ou alterados na 1.5.0:
  - **pergunta do LARP:** aparece sozinha; "Agora não" não instala nem pergunta de novo na sessão; ao reabrir, pergunta outra vez; "Atualizar agora" instala com os saves e cria a cópia; Restaurar pela página volta à versão anterior sem mexer nos saves, e a versão deixada vira cópia;
  - **modos do LARP:** "Atualizar sozinho" instala sem pergunta; "Só avisar" mostra só o aviso e não baixa nada;
  - **pergunta do app:** "Agora não" deixa o aviso do topo; "Atualizar agora" baixa e reinicia; com "Perguntar antes" desligado, não há pergunta;
  - **cópias:** só bin e arquivos; cache, logs e a pasta antiga somem quando os saves já estão na nova; saves ausentes ou com tamanho diferente mantêm a pasta antiga só com data\; limite de 2 e 30 dias; pastas sem marcador, de outra instalação ou com saves nunca são apagadas; apagar recusa id fora da lista; restaurar mantém saves, cache, controls.ini e valores do options.ini, e dá para voltar.
- Conferido visualmente: pergunta do VIceStation (tema escuro), Atualizações com os três modos e a lista de cópias (tema claro).
- Na 1.2.6: **152 de 152**. Novos na 1.2.6:
  - **monitor:** com uma janela de teste, janela comum centralizada no outro monitor, tela cheia sem borda cobrindo o monitor de destino, janela já no lugar não é movida, e o segundo monitor real deste PC;
  - **placas:** 12 nomes sem suporte (RX 580, RX 5500 XT, RX 5700 XT, Vega, GTX 1060/1660/970, UHD 630, Iris Xe, R9 390…), 7 com suporte (RTX, RX 6000/7000/9000, Arc, 780M) e desconhecida sem afirmação;
  - **diagnóstico:** "unsupported GPU" com o nome da placa; enhanced barriers ganha do WaterTarget; `+0x2279daa` e `+0x2219650`; breakpoint desconhecido com e sem `stream_budget` manual; verificação `gpu-support` problema/ok/omitida;
  - **capa:** leitura do `MicrosoftGame.Config` com os nomes reais, recusa de caminho fora da pasta, Visão geral e Big Picture;
  - **Big Picture e crédito:** capa, perfil, crédito, conquistas recentes na ordem certa e abrindo a página Conquistas; crédito na barra de cima.
- Os 3 logs reais recebidos (RX 5500 XT, RX 580 e RTX 3060), conferidos fora do repositório: os dois primeiros dão `unsupported-gpu`; o da RTX 3060 (`+0x1330a44`, fora do guia) dá desconhecido com a dica do `stream_budget` 2500 → `default`.
- Conferido visualmente: Big Picture escuro e claro (com e sem conquistas, em inglês), barra de cima, Sobre e boas-vindas com o crédito, ícone novo.
- Na 1.2.5: **136 de 136**. Novos na 1.2.5:
  - **placa principal:** Ryzen integrada + RTX (NVIDIA mesmo com a AMD primeiro na lista), Core Ultra + RTX, UHD + Arc A770, Ryzen 7000 + RX 7800 XT, Radeon 780M integrada, placa única não é híbrido;
  - **híbrido no app:** a build NVIDIA é aceita sem aviso de fabricante; a Visão geral e o Recomendado mostram a RTX, com o aviso de PC híbrido, e DLSS; ao jogar grava a preferência para os dois executáveis (numa chave de teste, não na real); a opção desligada não grava; PC com uma placa não mostra a opção;
  - **conquistas:** os 13 idiomas têm os 55 nomes; em português, a notificação e a lista mostram "Isca no anzol", e a busca acha pelo nome traduzido e pelo original em inglês;
  - **assistente:** a pergunta aparece sem resposta escolhida e sem seleção nem download; *Não* mostra o download; *Sim* mostra a seleção da pasta;
  - **Big Picture:** abre direto no layout próprio em tela cheia, sem o menu da janela normal; Jogar em foco; bloco + A abre a página na moldura; RB troca de página; B volta ao início; tirado da tela cheia por fora, volta sozinho; "Sair do Big Picture" volta à janela normal.
- Na 1.2.0: **129 de 129**. Novos ou alterados na 1.2.0:
  - **recomendação:** nível da placa pelo modelo e pela VRAM; RTX 4060 de 8 GB tudo em Baixo com DLSS FG; RX 9070 XT em Alto com as pesadas em Médio, nunca Ultra, `rt_local_shadows` em Baixo; 60 reais dispensam a geração; desce com 22 FPS e placa cheia só com o recomendado aplicado; sobe com folga; leitura da mediana do `play.log`;
  - **ajuste automático:** desligado não muda nada; ligado, ao fechar uma sessão simulada grava, avisa e o Desfazer restaura os arquivos e desliga; não mexe com erro, sessão curta, medição antiga ou depois de descer;
  - **releases sem API:** estável pela /latest (fora do feed), testes pelo feed, Linux ignorado, cache por tag (2 pedidos na segunda consulta, só a nova na terceira), offline pelo cache; HTML das notas e da lista de arquivos;
  - **Avançado:** busca própria, presets Ultra/Baixo/Padrão gravando no `settings.ini` com `rt_local_shadows` em Baixo e sem chaves que o jogo não lê;
  - **Solucionador:** aviso e correção de `rt_local_shadows`;
  - **controle:** controle simulado troca páginas (RB/LB), abas (RT/LT), foco pelo direcional, A aciona, B volta; PlayStation mostra ✕ ○ △; Start liga e desliga o Big Picture em tela cheia; o teste de botões pausa a navegação e Back+Start encerra; desligar a navegação nas Configurações; paleta XBOX.
- Conferido contra o GitHub real: a consulta sem API achou a v1.3.0 estável e as rc de NVIDIA e Intel Arc, todas com sha256; segunda consulta com 2 pedidos.
- Conferido visualmente (capturas do README): Recomendado com nível e medição, Avançado com presets, Visão geral na paleta XBOX; na 1.2.5, a tela inicial e uma página do Big Picture novo.
- Na 1.1.0: **118 de 118**. Novos ou alterados na 1.1.0:
  - **tradução do processo principal:** toda mensagem `T('…')` do código existe nas 13 tabelas, com os mesmos marcadores e quebras de linha; `T` troca de idioma e cai no português sem tradução;
  - **conquistas:** as 55 têm ícone próprio e descrição nos 13 idiomas; a página mostra a descrição traduzida;
  - **recomendação:** opções avançadas para 6, 8 e 12 GB (nenhuma com 16 GB), todas válidas no catálogo do LARP; na tela vêm desmarcadas, "Marcar as avançadas" marca e aplicar grava no `settings.ini`;
  - **Ajustes do jogo em abas:** abre em Tela; contagem de alterações por aba; busca mostra resultados de todas as abas; Avançado com 81 itens e o grupo Água só com ajustes de água; Importar e exportar com o card de transferência e o reset.
- Auditoria de idioma (todas as páginas em inglês, procurando texto em português): nada na interface; só aparecem linhas do log interno de diagnóstico.
- Conferido visualmente: Visão geral (Grafite, Vice City e Sunset claro), abas de Ajustes do jogo, Recomendado, Conquistas com os ícones, paletas em Configurações.
- Na 1.0.1: **113 de 113** (1.0.1: busca de releases com a lista vazia, pela /latest e pelas tags; leitura do `achievements.txt` e da linha `achievement unlocked`, sem contar duas vezes).
- Na 1.0.0: **108 de 108**. Novos nesta versão:
  - **conquistas automáticas:** leitura das linhas do LARP com cores ANSI e CRLF; nº novo fica pendente, identificado uma vez e depois desbloqueia sozinho; cada evento conta uma vez (desmarcar não é desfeito ao reler o mesmo log); uma conquista não recebe dois números; a Mítica vem junto com a última; na tela, ponto no menu, identificação, notificação e etiqueta "Automática";
  - **Atualizar e reiniciar:** com uma versão nova simulada, um clique baixa e chega a "Reiniciando" (registrado no log); com o jogo aberto, espera ele fechar e então reinicia;
  - **Ajustes do jogo:** botões, deslizante e ↺; busca "reflexo da água" abre as Opções avançadas com o nome traduzido (3 de 81); sem resultado; filtro de alterados; barra de salvar com a contagem;
  - **alterações não salvas:** Continuar editando mantém a página; Cancelar alterações sai sem gravar; Salvar grava o `settings.ini` e sai; o mesmo nas opções de Meu jogo; sem alterações, nada é perguntado;
  - **avisos:** versão nova do VIceStation (simulada nos testes) mostra o aviso em todas as páginas e o ponto em Configurações, e o clique abre as Configurações; LARP com atualização automática desligada mostra o aviso e o ponto em Atualizações;
  - **i18n:** os 14 idiomas com todas as chaves, sem texto vazio e com os mesmos marcadores `{x}` do pt-BR; o catálogo do LARP completo em 13 idiomas (o inglês usa o original), incluindo as 81 Opções avançadas, que conferem com a lista "untested" do LARP;
  - **conquistas:**
    - base com 55 itens, 1.000 G, 28 secretas, ids únicos e uma Mítica;
    - desbloquear grava a data e a origem, e repetir não muda nada;
    - a Mítica é recusada à mão, desbloqueia junto com a última e volta a travar ao desmarcar uma;
    - id desconhecido é recusado; arquivo corrompido é guardado e lido como vazio; entradas inválidas são descartadas;
    - interface: a secreta revela, o desbloqueio mostra a notificação ("10 G – Baited My Tackle") e soma o G, persiste entre aberturas, o filtro funciona e "Desmarcar" volta a 0 G; a última conquista dispara a da Mítica em seguida;
  - **configurações e saves:** ida e volta no formato do F10; arquivo do F10 com valores ruins; recusas; criar `data\\7952987A\\saves`; exportar e importar `.zip`; importar por cima com backup de segurança; só saves sem storage; interface de Saves e de Ajustes do jogo;
  - **recomendação:** quatro máquinas, de NVIDIA de 8 GB a RX 9070 XT, tela fora da lista e sem dados da placa;
  - **instalação:** a atualização manual entra na pasta atual sem perguntar;
  - **atualização automática:** com o LARP v9.9.0 numa pasta chamada `Meu LARP`, o app instala a v9.9.9 sozinho nessa mesma pasta, traz o save, guarda `Meu LARP (v9.9.0 anterior)`, não deixa temporários e mostra o aviso na Visão geral; desligada, nada é baixado.
- Conferido visualmente, em português e alemão: Ajustes do jogo (controles, atalhos, barra de salvar, Opções avançadas), o diálogo de alterações não salvas e o aviso de versão nova; o aviso e o progresso da atualização automática e o resultado; árabe da direita para a esquerda; alemão com textos longos; a página de Conquistas; a notificação a 150 ms (só o círculo) e a 1,3 s (a pílula aberta).
- Conquistas: o `game_scarlett_master.exe` contém `XblAchievementsUpdateAchievementAsyncInternal` e `XblAchievementsUpdateAchievementForTitleIdAsync`, e o `larp.exe` v1.3.0 não tem nenhuma string de conquista. Os arquivos do jogo e do LARP foram só lidos.

- O teste "minimiza ao iniciar…" falhou uma vez numa rodada parcial (já tinha acontecido na 0.7.0) e passou ao repetir e na suíte completa.

Não testado:
- O aviso de versão nova do VIceStation com uma release real: nos testes, a versão nova é simulada.
- A notificação e o som com o jogo aberto: os desbloqueios são feitos na janela do VIceStation.
- Os itens não testados da 0.7.0 continuam valendo: controle físico, ícones dentro do jogo, `nv-profile` numa NVIDIA, Windows 10 e Intel Arc.
