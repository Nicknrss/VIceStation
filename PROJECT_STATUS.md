# Vice Station — status 0.2.7

## Resumo
A base foi migrada para React + TypeScript + Vite, e o bug do painel que não respondia ao reabrir o app foi corrigido na causa. As configurações passaram para o main process, com log de diagnóstico e testes automatizados no Electron real.

## Arquitetura
```
electron/   main process (CommonJS compilado por tsc → build/electron)
  main.ts       ciclo de vida, janela (Mica), tema nativo, IPC com verificação de origem
  preload.ts    ponte contextBridge (window.viceStation); roda em sandbox
  settings.ts   settings.json atômico, normalização, importação da 0.2.6
  system.ts     detecção de Windows, CPU, RAM e GPU (VRAM pelo registro)
  game.ts       seleção e verificação do Game_Scarlett_Master.exe
  logger.ts     log em arquivo com rotação
shared/types.ts tipos e constantes comuns (versão, idiomas, API)
src/        interface React (Vite → build/renderer)
  App.tsx            inicialização e decisão entre assistente e painel
  onboarding/        assistente de 5 etapas
  dashboard/         barra superior e páginas
  i18n/              14 idiomas (pt-BR e en completos)
tests/e2e.test.mjs  Playwright + Electron
```
Dados do usuário: `%APPDATA%/vice-station/` (`settings.json`, `logs/`).

## Funcionalidades disponíveis
- Assistente de primeira execução: boas-vindas, idioma (sugerido pelo Windows), executável, diagnóstico e resumo. Só aparece na primeira vez e pode ser refeito nas Configurações.
- Detecção local de Windows (versão e build), arquitetura, CPU, núcleos e threads, RAM, GPU, fabricante, VRAM e driver.
- Visão geral com o estado do executável, do hardware e do perfil.
- Meu jogo: executável salvo, verificação de existência, alteração e "Mostrar na pasta".
- Configurações: tema claro, escuro ou do sistema; idioma; hardware com nova detecção; logs; refazer o onboarding; versão e pasta de dados.
- Persistência entre sessões e importação automática dos dados da 0.2.6.

## Ainda não implementado
Estas páginas dizem isso explicitamente na interface:
- **Atualizações:** consulta às releases de `github.com/larpcity/larp`, download das builds FULL, validação do `BUILD.txt` e do SHA-256 do `larp.exe`. Planejado para a 0.3.0.
- **Backups e Saves:** gerenciamento real da pasta `data\` do LARP. Planejado para a 0.2.9.
- **Conquistas:** não há fonte oficial e acessível; nenhuma conquista é inventada.
- Etapa de compatibilidade AMD/NVIDIA no onboarding, inicialização do jogo via `larp.exe` e perfis Series S/X. Planejados para a 0.2.8.
- Verificação de atualizações do próprio Vice Station.
- Ícone do app e nome `Vice-Station-Setup.exe` no instalador.
- Tradução completa de 12 dos 14 idiomas; o seletor mostra a porcentagem de cada um.

## Plano das próximas versões
- **0.2.8:** etapa de compatibilidade (AMD/NVIDIA), caminho da instalação do LARP, perfis Series S/X, `options.ini`, inicialização real (`larp.exe run … --execute`) com detecção de jogo já aberto.
- **0.2.9:** Backups e Saves funcionais.
- **0.3.0:** Atualizações pelo GitHub e instalador final.

## Verificação desta entrega
Comandos executados no Windows 11 (build 26300):
- `npm run typecheck`: sem erros.
- `npm run build`: sem erros.
- `node --test tests/`: 5 de 5 testes passando no Electron real:
  - Cenário A: primeira execução → onboarding completo com detecção real de hardware → painel → navegação pelas 7 páginas.
  - Cenário B: reabrir → painel direto, navegação, alternância de tema persistida e logs visíveis.
  - Refazer o onboarding sem perder dados.
  - Atualização vinda da 0.2.6: importação do `localStorage` no formato antigo.
  - `settings.json` corrompido: o app abre com os padrões e preserva a cópia.
- Detecção conferida nesta máquina: Ryzen 7 5700X3D, 32 GB, Radeon RX 9070 XT com **16 GB** (registro; o método antigo daria 4 GB).

Não testado:
- Inspeção visual manual da interface.
- Windows 10, onde o Mica não existe e o fundo sólido entra no lugar.
- Diálogo nativo de seleção do exe: nos testes ele é substituído por um gancho; o restante do fluxo é real.
- O botão "Recarregar" da tela de erro foi corrigido no código (a navegação para a própria página não é mais bloqueada), mas não tem teste automatizado.
