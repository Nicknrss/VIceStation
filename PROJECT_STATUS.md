# Vice Station — status 0.2.8

## Resumo
Primeira versão em que o Vice Station configura e inicia o LARP City de verdade, a partir de uma pasta de build FULL já extraída pelo usuário. Também traz a nova identidade visual (monograma VC) e o ícone do app. O download e a atualização automáticos das builds ficam para a 0.3.0.

## Arquitetura
```
electron/   main process (CommonJS compilado por tsc → build/electron)
  main.ts       ciclo de vida, janela (Mica), tema nativo, IPC com verificação de origem
  preload.ts    ponte contextBridge (window.viceStation); roda em sandbox
  settings.ts   settings.json atômico, normalização, importação da 0.2.6
  system.ts     detecção de Windows, CPU, RAM e GPU (VRAM pelo registro)
  game.ts       seleção e verificação do Game_Scarlett_Master.exe
  larp.ts       leitura do BUILD.txt, SHA-256 do larp.exe, options.ini e game-dir.txt
  launcher.ts   configure.ps1 / launch.ps1, estado do jogo e detecção de jogo aberto
  logger.ts     log em arquivo com rotação
shared/types.ts tipos e constantes comuns (versão, idiomas, API)
src/        interface React (Vite → build/renderer)
  App.tsx            inicialização e decisão entre assistente e painel
  onboarding/        assistente de 6 etapas
  components/        Logo (monograma VC), LaunchButton, LarpPicker/ProfilePicker
  dashboard/         barra superior e páginas
  i18n/              14 idiomas (pt-BR e en completos)
scripts/render-icon.cjs  gera assets/icon.png (npm run icon)
tests/e2e.test.mjs  Playwright + Electron
```
Dados do usuário: `%APPDATA%/vice-station/` (`settings.json`, `logs/`).

## Funcionalidades disponíveis
- Assistente de primeira execução: boas-vindas, idioma (sugerido pelo Windows), executável, diagnóstico, compatibilidade (build e perfil) e resumo. Só aparece na primeira vez e pode ser refeito nas Configurações.
- **Jogar:** inicialização real pelo `bin\launch.ps1` do LARP, com perfil Series X/S, verificação de integridade (SHA-256), `game-dir.txt` automático, detecção de jogo já aberto e estado da sessão.
- Meu jogo: dados da build, integridade, perfil, editor do `options.ini` e `play.log`.
- Detecção local de Windows (versão e build), arquitetura, CPU, núcleos e threads, RAM, GPU, fabricante, VRAM e driver.
- Visão geral com o botão Jogar, versão do LARP, hardware e perfil.
- Configurações: tema claro, escuro ou do sistema; idioma; hardware com nova detecção; logs; refazer o onboarding; versão e pasta de dados.
- Persistência entre sessões e importação automática dos dados da 0.2.6.

## Ainda não implementado
Estas páginas dizem isso explicitamente na interface:
- **Atualizações:** consulta às releases de `github.com/larpcity/larp`, download das builds FULL, validação do `BUILD.txt` e do SHA-256 do `larp.exe`. Planejado para a 0.3.0.
- **Backups e Saves:** gerenciamento real da pasta `data\` do LARP. Planejado para a 0.2.9.
- **Conquistas:** não há fonte oficial e acessível; nenhuma conquista é inventada.
- Download e instalação das builds a partir do GitHub: por enquanto o usuário extrai a build FULL e aponta a pasta.
- Migração de uma pasta antiga do LARP (`update-from-old-folder`).
- Execução do `larp.exe nv-profile` (exige administrador) para builds NVIDIA: hoje há apenas a orientação na interface.
- Verificação de atualizações do próprio Vice Station.
- Tradução completa de 12 dos 14 idiomas; o seletor mostra a porcentagem de cada um.

## Plano das próximas versões
- **0.2.9:** Backups e Saves funcionais.
- **0.3.0:** Atualizações pelo GitHub e instalador final.

## Verificação desta entrega
Comandos executados no Windows 11 (build 26300):
- `npm test` (typecheck, build e testes de ponta a ponta): **8 de 8 passando**:
  - Cenário A: onboarding completo de 6 etapas com detecção real de hardware e validação de uma pasta LARP → painel → 7 páginas.
  - Cenário B: reabrir → painel direto, tema persistido, logs.
  - Jogar: `configure.ps1` grava o `game-dir.txt`, `launch.ps1` roda com o perfil salvo, o estado "em execução" impede iniciar duas vezes e o fim da sessão mostra o código de saída e o `play.log`.
  - `options.ini`: valor inválido recusado; valores válidos salvos com comentários preservados e `.bak`.
  - `larp.exe` adulterado: integridade "não confere" e o jogo não é iniciado.
  - Refazer o onboarding, importação da 0.2.6 e `settings.json` corrompido.
- Build real **LarpCity v1.3.0-amd (FULL)** extraída do `Larp Launcher.zip`: lida corretamente e SHA-256 confirmado.
- Capturas de tela conferidas nos temas escuro e claro (com fundo sólido; o Mica não aparece em capturas).
- `npm run dist`: instalador gerado com o ícone novo.

Não testado:
- **Iniciar o jogo real.** Nos testes, os scripts do LARP são substituídos por versões falsas com a mesma interface, porque o jogo não está nesta máquina. O caminho até o `launch.ps1` é o mesmo; o `launch.ps1` oficial em si não foi executado.
- Builds NVIDIA em máquina NVIDIA, Windows 10 e o diálogo nativo de seleção (substituído por gancho nos testes).
