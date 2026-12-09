# VIceStation — status 0.6.0

## Resumo
A 0.6.0 traz duas páginas novas: **Ajustes do jogo**, com as configurações do menu F10 do LARP City editáveis no VIceStation, e o **Solucionador**, que diagnostica fechamentos pelo código de saída e pelos logs do LARP e aplica as correções do guia de erros comuns, incluindo o `larp.exe nv-profile` em PowerShell de administrador para placas NVIDIA. Também passam a valer a pasta fixa `Larp AMD` / `Larp NVIDIA` / `Larp Intel Arc`, a janela minimizada durante o jogo e "VIceStation LAUNCHER" no logo. Conquistas continuam fora, de propósito.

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
  diagnose.ts        diagnóstico de fechamentos (código + play.log + crashes.log), verificações preventivas e correções
  backups.ts         backup, restauração com backup de segurança, backup automático antes de jogar
  app-updater.ts     atualização do VIceStation (electron-updater, GitHub Releases)
  logger.ts          log em arquivo com rotação
shared/
  types.ts           tipos e constantes comuns (versão, repositórios, API)
  versions.ts        comparação de versões e escolha da build FULL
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
- Janela minimizada enquanto o jogo roda, restaurada quando ele fecha (opcional).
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
- Assinatura digital do instalador (SmartScreen avisa na primeira instalação).
- Tradução completa de 12 dos 14 idiomas; o seletor mostra a porcentagem de cada um. Os textos novos da 0.2.9 em diante existem em português e inglês. As descrições dos 81 ajustes "não testados" ficam no inglês original do LARP.

## Plano das próximas versões
- **Conquistas:** só quando houver uma fonte real; nenhuma conquista será inventada.
- Importar backups de outra pasta e exportar um save isolado.

## Verificação desta entrega
Comandos executados no Windows 11 (build 26300, AMD Radeon RX 9070 XT):
- `npm test`: **37 de 37 passando** (arquivos em série). Novos nesta versão (14):
  - settings.ini: catálogo do LARP v1.3.0; leitura com BOM, CRLF, comentários e chave antiga (`lod_scale`); alteração só da linha, mantendo o comentário; chave nova no fim da seção certa; recusa de chave ou valor inválido;
  - diagnóstico: códigos sem sinal do Windows → forma do guia; Device Removed em NVIDIA de 8 GB → `nv-profile --mb 1024` + Series S + `stream_budget` 2500 (2048 acima de 10 GB); WaterTarget; amdxc64 na RX 9070; pacote incompleto; ttdb ausente; desconhecido; leitura da saída do `nv-profile`;
  - interface: editar o `settings.ini` pela página (com `.bak`) e aplicar `stream_budget = 2000` pelo Solucionador;
  - jogar: janela minimizada ao iniciar, restaurada quando o jogo falso fecha com `-1073740791`, e Solucionador aberto sozinho com o diagnóstico WaterTarget.
  - Instalação atualizada para as pastas fixas: `Larp AMD` e, na atualização, `Larp AMD (v9.9.9 anterior)` com o save intacto.
- `larp.exe nv-profile` da build real v1.3.0 nesta máquina AMD: responde "no NVIDIA driver" (código 1), que o Solucionador trata como informação. Os scripts do PowerShell de administrador passam no parser do PowerShell, e o script interno, rodado sem elevação com o `larp.exe` real, devolve o código de saída corretamente.
- Capturas de tela refeitas com a build real do LARP numa pasta `Larp AMD` (saves, settings.ini e log de erro de exemplo).

Não testado:
- **`nv-profile` de verdade numa placa NVIDIA** (aviso de administrador, criação do perfil no driver): não há placa NVIDIA nesta máquina.
- Fechamentos reais do jogo: os padrões vêm do guia de erros comuns e do código do LARP (`crashes.log` em `data\7952987A\`); o jogo não está nesta máquina.
- Saves reais do jogo, Windows 10 e Intel Arc.
- Ciclo completo de atualização do app: possível pela primeira vez com 0.5.0 → 0.6.0 (verificado depois da publicação, veja abaixo).
