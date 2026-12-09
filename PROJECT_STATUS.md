# VIceStation — status 0.5.0

## Resumo
Primeira versão pública (github.com/Nicknrss/VIceStation). Além da instalação do LARP City pelo GitHub e da atualização automática do app (vindas da 0.2.9), a 0.5.0 traz Saves e Backups funcionais e o nome definitivo **VIceStation**. Conquistas continuam fora, de propósito.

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
  backups.ts         backup, restauração com backup de segurança, backup automático antes de jogar
  app-updater.ts     atualização do VIceStation (electron-updater, GitHub Releases)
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
- Configurações: tema; idioma; hardware com nova detecção; **atualizações do VIceStation** (verificar, baixar, reiniciar e atualizar; verificação ao abrir opcional); logs; refazer o onboarding; versão e pasta de dados.
- **Saves:** saves reais da instalação (nome de exibição, data, tamanho, gravação) e armazenamento do jogo.
- **Backups:** manual com observação, restaurar com backup de segurança, apagar com confirmação, pasta configurável, backup automático antes de jogar com limite de cópias, bloqueio com o jogo aberto.
- Persistência entre sessões e importação automática dos dados da 0.2.6.

## Ainda não implementado
Estas páginas dizem isso explicitamente na interface:
- **Conquistas:** não há fonte oficial e acessível; nenhuma conquista é inventada.
- Pacotes UPDATE do LARP: o app sempre instala a build FULL numa pasta nova (o caminho recomendado pelo LARP); não aplica UPDATE sobre uma pasta existente.
- Execução do `larp.exe nv-profile` (exige administrador) para builds NVIDIA: hoje há apenas a orientação na interface.
- Assinatura digital do instalador (SmartScreen avisa na primeira instalação).
- Tradução completa de 12 dos 14 idiomas; o seletor mostra a porcentagem de cada um. Os textos novos da 0.2.9 e da 0.5.0 existem em português e inglês.

## Plano das próximas versões
- **Conquistas:** só quando houver uma fonte real; nenhuma conquista será inventada.
- Importar backups de outra pasta e exportar um save isolado.

## Verificação desta entrega
Comandos executados no Windows 11 (build 26300, AMD Radeon RX 9070 XT):
- `npm test`: **23 de 23 passando** (arquivos em série):
  - 5 de Saves e Backups, com saves falsos no formato real do LARP (manifest com prefixo u32 LE, versões `v<N>`, `storage\`): lista com nomes de exibição; backup manual → save alterado → restauração devolve exatamente o estado do backup, com backup de segurança e sem pastas temporárias; backup corrompido recusado pelo SHA-256 sem tocar nos saves; backup automático antes de jogar criado só quando os saves mudaram e backup bloqueado com o jogo aberto; apagar backup com confirmação.
  - 8 do app (onboarding, painel, Jogar, `options.ini`, integridade, refazer onboarding, importação da 0.2.6, `settings.json` corrompido), incluindo o título da janela "VIceStation".
  - 5 de instalação do LARP com API local e 5 de unidade das releases.
- Capturas de tela refeitas com o nome novo (saves das capturas são de exemplo).
- Instalação real da build AMD v1.3.0 pelo app (na 0.2.9) e app empacotado consultando o GitHub.

Não testado:
- **Saves reais do jogo:** o formato foi implementado a partir do código-fonte do LARP (`xgamesave.rs`), mas o jogo não está nesta máquina para gerar saves de verdade.
- **Ciclo completo de atualização do app:** precisa de duas versões publicadas (0.5.0 e uma seguinte).
- Iniciar o jogo real, máquinas NVIDIA/Intel e Windows 10.
