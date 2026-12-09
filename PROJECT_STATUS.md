# Vice Station — status 0.2.9

## Resumo
O Vice Station agora baixa e instala o LARP City sozinho: identifica a placa de vídeo, oferece a build FULL certa das releases oficiais, instala na pasta escolhida pelo usuário depois de conferir SHA-256 e `BUILD.txt`, e atualiza para versões novas trazendo saves e configurações. O próprio app passa a receber atualizações pelo GitHub (`Nicknrss/vice-station`), e o repositório está pronto para publicação (README, LICENSE GPL-3.0, workflows).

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
  app-updater.ts     atualização do Vice Station (electron-updater, GitHub Releases)
  logger.ts          log em arquivo com rotação
shared/
  types.ts           tipos e constantes comuns (versão, repositórios, API)
  versions.ts        comparação de versões e escolha da build FULL
src/        interface React (Vite → build/renderer)
  onboarding/        assistente de 6 etapas
  components/        Logo, LaunchButton, LarpPicker/ProfilePicker, InstallLarp, ReleaseNotes
  dashboard/         barra superior e páginas
  i18n/              14 idiomas (pt-BR e en completos)
scripts/render-icon.cjs  gera assets/icon.png (npm run icon)
tests/      node:test + Playwright/Electron; servidor local no lugar da API do GitHub
.github/    CI, release por tag e modelos de issue
```
Dados do usuário: `%APPDATA%/vice-station/` (`settings.json`, `logs/`).

## Funcionalidades disponíveis
- Assistente de primeira execução: boas-vindas, idioma (sugerido pelo Windows), executável, diagnóstico, compatibilidade (baixar e instalar ou selecionar pasta existente, e perfil) e resumo. Só aparece na primeira vez e pode ser refeito nas Configurações.
- **Instalação do LARP City pelo GitHub:** build FULL escolhida pelo fabricante da GPU (NVIDIA, AMD; Intel Arc só como build de teste), pasta escolhida pelo usuário com espaço livre e necessário, progresso, cancelamento, SHA-256 do download, validação do `BUILD.txt` antes de mover para a pasta final, migração opcional de `data\`, `controls.ini`, `game-dir.txt` e valores do `options.ini`. Nenhuma instalação existente é alterada.
- **Atualizações:** versão instalada × mais recente, novidades da release, histórico, builds de teste opcionais e cache para uso sem internet.
- **Jogar:** inicialização real pelo `bin\launch.ps1` do LARP, com perfil Series X/S, verificação de integridade (SHA-256), `game-dir.txt` automático, detecção de jogo já aberto e estado da sessão.
- Meu jogo: dados da build, integridade, perfil, editor do `options.ini` e `play.log`.
- Detecção local de Windows, arquitetura, CPU, núcleos e threads, RAM, GPU, fabricante, VRAM e driver.
- Visão geral com o botão Jogar, versão do LARP, hardware e perfil.
- Configurações: tema; idioma; hardware com nova detecção; **atualizações do Vice Station** (verificar, baixar, reiniciar e atualizar; verificação ao abrir opcional); logs; refazer o onboarding; versão e pasta de dados.
- Persistência entre sessões e importação automática dos dados da 0.2.6.

## Ainda não implementado
Estas páginas dizem isso explicitamente na interface:
- **Backups e Saves:** gerenciamento real da pasta `data\` do LARP. Próxima versão.
- **Conquistas:** não há fonte oficial e acessível; nenhuma conquista é inventada.
- Pacotes UPDATE do LARP: o app sempre instala a build FULL numa pasta nova (o caminho recomendado pelo LARP); não aplica UPDATE sobre uma pasta existente.
- Execução do `larp.exe nv-profile` (exige administrador) para builds NVIDIA: hoje há apenas a orientação na interface.
- Assinatura digital do instalador (SmartScreen avisa na primeira instalação).
- Tradução completa de 12 dos 14 idiomas; o seletor mostra a porcentagem de cada um. Os textos novos da 0.2.9 existem em português e inglês.

## Plano das próximas versões
- **0.3.0:** Backups e Saves funcionais.

## Verificação desta entrega
Comandos executados no Windows 11 (build 26300, AMD Radeon RX 9070 XT):
- `npm test` (typecheck, build, unidade e ponta a ponta): **18 de 18 passando**.
  - 8 testes do app (onboarding, painel, Jogar com scripts falsos, `options.ini`, `larp.exe` adulterado, refazer onboarding, importação da 0.2.6, `settings.json` corrompido).
  - 5 testes de instalação com servidor local imitando a API do GitHub: build AMD estável certa na pasta escolhida; build de teste com migração de save e `options.ini` sem alterar a instalação anterior; download corrompido recusado pelo SHA-256 sem deixar arquivos; sem conexão usando o cache; atualização do app desativada fora do app instalado.
  - 5 testes de unidade com uma cópia real da resposta da API (50 releases): variantes NVIDIA/AMD/Intel, UPDATE e Linux ignorados, digest SHA-256, escolha da estável mais recente e comparação de versões.
- **Instalação real** pelo app: `larp-v1.3.0-amd-windows-amd-FULL.zip` (133 MB) baixado do GitHub, SHA-256 conferido, extraído (238 MB) e validado em 13 s; instalação de teste apagada depois.
- `npm run dist`: `Vice-Station-Setup.exe`, `.blockmap` e `latest.yml` gerados; `app-update.yml` embutido aponta para `Nicknrss/vice-station`.
- App empacotado: Verificar agora responde "Nenhuma versão publicada ainda em github.com/Nicknrss/vice-station" (o repositório ainda não existe) e a lista de releases do LARP carrega.
- Capturas de tela conferidas, incluindo páginas internas centralizadas em 1920 × 1080.

Não testado:
- **Ciclo completo de atualização do app** (baixar e instalar uma versão mais nova): depende de existirem duas releases publicadas no GitHub. Testável assim que a 0.2.9 e uma versão seguinte forem publicadas.
- **Workflows do GitHub Actions:** escritos, mas só rodam depois do primeiro push.
- **Iniciar o jogo real:** o jogo não está nesta máquina; nos testes os scripts do LARP são falsos com a mesma interface.
- Download real de builds NVIDIA e Intel Arc (o caminho é o mesmo da AMD; só muda o pacote), máquina NVIDIA, Windows 10 e os diálogos nativos de pasta (substituídos por ganchos nos testes).
