# VIceStation — status 0.7.0

## Resumo
A 0.7.0 traz a página **Controles**, com modo, ícones dos botões, mouse, teclas com captura, DualSense e teste de controle. Traz também o botão **Parar**, a sincronização com o F10 (o que muda no jogo aparece no VIceStation) e o botão Procurar atualizações. Ela corrige a escolha de ícones, que nunca valia com o `launch.ps1` oficial. Conquistas foram investigadas e continuam fora, com o motivo explicado na aba.

## Arquitetura
```
electron/   main process (CommonJS compilado por tsc → build/electron)
  main.ts            ciclo de vida, janela (Mica), tema nativo, IPC com verificação de origem
  preload.ts         ponte contextBridge (window.viceStation); roda em sandbox
  settings.ts        settings.json atômico, normalização, importação da 0.2.6
  system.ts          detecção de Windows, CPU, RAM e GPU (VRAM pelo registro)
  game.ts            seleção e verificação do Game_Scarlett_Master.exe
  larp.ts            BUILD.txt, SHA-256 do larp.exe, options.ini e game-dir.txt
  larp-releases.ts   API de releases do larpcity/larp, variantes por nome de pacote, cache offline
  larp-install.ts    download, SHA-256, extração (tar.exe), validação, migração e instalação
  launcher.ts        configure.ps1 / launch.ps1, estado do jogo e detecção de jogo aberto
  saves.ts           leitura dos saves no formato XGameSave do LARP (somente leitura)
  game-settings.ts   settings.ini do LARP (ajustes do F10): leitura e edição linha a linha, como o próprio LARP
  controls.ts        controls.ini e menu_style.ini do LARP; launch-vicestation.ps1 quando a escolha de ícones exige
  diagnose.ts        diagnóstico de fechamentos (código + play.log + crashes.log), verificações preventivas e correções
  backups.ts         backup, restauração com backup de segurança, backup automático antes de jogar
  app-updater.ts     atualização do VIceStation (electron-updater, GitHub Releases)
  logger.ts          log em arquivo com rotação
shared/
  types.ts           tipos e constantes comuns (versão, repositórios, API)
  versions.ts        comparação de versões e escolha da build FULL
  larp/controls.ts   as 40 ações, o perfil Classic PC e os nomes de tecla do controls.ini (LARP v1.3.0)
  larp/catalog.ts    os 104 ajustes do settings.ini, extraídos do código-fonte do LARP City v1.3.0
src/        interface React (Vite → build/renderer)
  onboarding/        assistente de 6 etapas
  components/        Logo, LaunchButton, LarpPicker/ProfilePicker, InstallLarp, ReleaseNotes
  dashboard/         barra superior e páginas
  i18n/              14 idiomas (pt-BR e en completos)
scripts/render-icon.cjs  gera assets/icon.png (npm run icon)
tests/      node:test + Playwright/Electron; servidor local no lugar da API do GitHub
.github/    CI, release por tag e modelos de issue
```
Dados do usuário: `%APPDATA%/vice-station/` (`settings.json`, `last-session.json`, `logs/`, `backups/`).

## Funcionalidades disponíveis
- Assistente de primeira execução: boas-vindas, idioma (sugerido pelo Windows), executável, diagnóstico, compatibilidade (baixar e instalar ou selecionar pasta existente, e perfil) e resumo. Só aparece na primeira vez e pode ser refeito nas Configurações.
- **Instalação do LARP City pelo GitHub:** build FULL escolhida pelo fabricante da GPU (NVIDIA, AMD; Intel Arc só como build de teste), na pasta fixa `Larp AMD` / `Larp NVIDIA` / `Larp Intel Arc` dentro da pasta escolhida, com espaço livre e necessário, progresso, cancelamento, SHA-256 do download e validação do `BUILD.txt` antes de entrar no lugar. Migração opcional de `data\`, `controls.ini`, `game-dir.txt` e valores do `options.ini`. Numa atualização, a versão atual é renomeada para `Larp AMD (vX anterior)`, nunca apagada.
- **Atualizações:** versão instalada × mais recente, novidades da release, histórico, builds de teste opcionais e cache para uso sem internet.
- **Jogar:** inicialização real pelo `bin\launch.ps1` do LARP, com perfil Series X/S, verificação de integridade (SHA-256), `game-dir.txt` automático, detecção de jogo já aberto e estado da sessão.
- Meu jogo: dados da build, integridade, perfil, editor do `options.ini` e `play.log`.
- **Ajustes do jogo:** 22 ajustes de imagem do F10 em grupos e em português, 81 "não testados" numa seção recolhida com busca; edição linha a linha do `settings.ini` (comentários e chaves desconhecidas mantidos, chaves renomeadas reconhecidas, `.bak`), bloqueada com o jogo aberto; `frame_rate` travado porque vem do `options.ini`.
- **Solucionador:** diagnóstico do último fechamento (Device Removed, amdxc64, WaterTarget, ttdb ausente, resolução personalizada, pacote incompleto, ou desconhecido), aberto sozinho quando o jogo fecha com erro; correções com um clique (shader heap NVIDIA por `larp.exe nv-profile` em PowerShell de administrador, Series S, `stream_budget`, GPU de alto desempenho, limpar cache, resolução padrão, `larp.exe zip-logs`); verificação preventiva; oferta da correção NVIDIA antes de jogar.
- Janela minimizada enquanto o jogo roda, restaurada quando ele fecha (opcional). **Botão Parar** com confirmação: fecha normalmente e força só se preciso; não conta como erro.
- **Controles:** modo e ícones (`menu_style.ini`), mouse e direção e teclas com captura e perfis (`controls.ini`), DualSense e teste de controle pela Gamepad API (botões, gatilhos, analógicos, vibração, lista de botões testados).
- **Sincronização com o F10:** `settings.ini`, `controls.ini` e `menu_style.ini` observados; as páginas se atualizam sozinhas.
- Detecção local de Windows, arquitetura, CPU, núcleos e threads, RAM, GPU, fabricante, VRAM e driver.
- Visão geral com o botão Jogar, versão do LARP, hardware e perfil.
- Configurações: tema; idioma; hardware com nova detecção; **atualizações do VIceStation** (verificar, baixar, reiniciar e atualizar; verificação ao abrir opcional); logs; refazer o onboarding; versão e pasta de dados.
- **Saves:** saves reais da instalação (nome de exibição, data, tamanho, gravação) e armazenamento do jogo.
- **Backups:** manual com observação, restaurar com backup de segurança, apagar com confirmação, pasta configurável, backup automático antes de jogar com limite de cópias, bloqueio com o jogo aberto.
- Persistência entre sessões e importação automática dos dados da 0.2.6.

## Ainda não implementado
Estas páginas dizem isso explicitamente na interface:
- **Conquistas:** o LARP v1.3.0 não implementa a Xbox Network, então os eventos de conquista do jogo não chegam a lugar legível, e os saves são criptografados. Nenhuma conquista é inventada nem desbloqueada na conta Xbox.
- Trocar os botões do próprio controle: o LARP v1.3.0 não oferece. O `controls.ini` só liga teclado e mouse aos botões.
- Pacotes UPDATE do LARP: o app sempre instala a build FULL numa pasta nova (o caminho recomendado pelo LARP); não aplica UPDATE sobre uma pasta existente.
- Assinatura digital do instalador (SmartScreen avisa na primeira instalação).
- Tradução completa de 12 dos 14 idiomas; o seletor mostra a porcentagem de cada um. Os textos novos da 0.2.9 em diante existem em português e inglês. As descrições dos 81 ajustes "não testados" ficam no inglês original do LARP.

## Plano das próximas versões
- **Conquistas:** só se o LARP passar a expor os eventos da Xbox Network; nenhuma conquista será inventada. Mostrar a lista oficial da conta Xbox (sem progresso do LARP) exigiria login na conta Microsoft.
- Importar backups de outra pasta e exportar um save isolado.

## Verificação desta entrega
Comandos executados no Windows 11 (build 26300, AMD Radeon RX 9070 XT):
- `npm test`: **48 de 48 passando**. Novos nesta versão (11):
  - `controls.ini`: arquivo real do F10 lido como Classic PC; UTF-16 com BOM; mudar uma tecla torna o perfil custom, grava o resto do preset, tira o apelido (`a`) e mantém o comentário; perfis Modern e Classic; validação pelos nomes do `parse_vk` do LARP;
  - `menu_style.ini` em ordem alfabética, com o valor padrão removido;
  - `launch-vicestation.ps1`: só a linha `LARP_PROMPTS` sai, com BOM e acentos preservados; o original fica intacto; a cópia é apagada ao voltar para "Automático";
  - interface: captura da tecla K grava `sprint = K`; a escolha PlayStation grava o `menu_style.ini`; mudança externa no `controls.ini` e no `settings.ini`, como o F10 faria, atualiza as páginas;
  - Parar com um "jogo" falso (cópia do `PING.EXE` chamada `larp.exe`): fecha sem abrir o Solucionador e sem gravar diagnóstico. O teste é pulado se houver um LARP de verdade aberto;
  - Atualizações: "Procurar atualizações" e "Nenhuma versão nova" com o LARP em dia;
  - "device removed" no formato do `crashes.log` real.
- Numa das rodadas, o teste "minimiza ao iniciar…" falhou uma vez (em 6,8 s, sem detalhe guardado). Não se repetiu em 9 execuções seguidas, nem isolado nem na suíte completa. Fica anotado como possível instabilidade do teste de janela.
- Formatos conferidos no código da tag v1.3.0 (`mouse.rs`, `menu.rs`, `settings.rs`, `run.rs`) e nos arquivos reais da instalação, só lendo.

Não testado:
- **Teste de controle com um controle físico:** nos testes automáticos nenhum controle estava conectado, e a página mostrou "Nenhum controle detectado".
- Os ícones PlayStation e teclado e as teclas novas dentro do jogo: o jogo não foi aberto nos testes.
- `nv-profile` numa placa NVIDIA, fechamentos reais do jogo, Windows 10 e Intel Arc.
