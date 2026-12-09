# Changelog

## 0.2.8
### Adicionado
- **Iniciar o jogo de verdade.** O botão Jogar (Visão geral e Meu jogo) executa o `bin\launch.ps1` oficial do LARP City com o perfil escolhido (`-SeriesS` para Series S). Antes de iniciar, o app:
  - lê o `BUILD.txt` e confere o SHA-256 real do `bin\larp.exe`; se não conferir, não inicia;
  - confirma que o `Game_Scarlett_Master.exe` existe;
  - grava o `game-dir.txt` executando o `bin\configure.ps1 -GameDir`, quando ele falta ou aponta para outra pasta;
  - verifica se o jogo já está aberto (`larp.exe` ou `game_scarlett_master.exe`);
  - avisa se a build é de outro fabricante que não o da placa de vídeo.
- Estado do jogo em tempo real (em execução, aberto por fora, última sessão com duração e código de saída) e falhas imediatas do `launch.ps1` mostradas com a mensagem do script.
- Nova etapa **Compatibilidade** no onboarding (6 etapas): build recomendada pelo fabricante da GPU, seleção e validação da pasta do LARP e escolha do perfil. Series S é recomendado para placas de 6 a 12 GB de VRAM, como indica o README do LARP.
- **Meu jogo**: versão, fabricante, pacote FULL/UPDATE, commit e integridade da build; `game-dir.txt`; perfil; editor do `options.ini` (`frame_rate`, `stream_budget` e `fsr_fg_version` nas builds AMD) com validação idêntica à do `launch.ps1`, comentários preservados e cópia `options.ini.bak`; visualização do `logs\play.log`.
- **Nova identidade visual**: monograma "VC" minimalista inspirado no logotipo oficial, na barra superior, nas boas-vindas e na Visão geral, com acabamento prateado que acompanha os temas claro e escuro.
- **Ícone do app** (janela, barra de tarefas, executável e instalador), gerado por `npm run icon` a partir do mesmo desenho.
- Instalador com o nome `Vice-Station-Setup.exe`, atalhos na área de trabalho e no menu Iniciar e preservação dos dados do usuário na desinstalação.

### Corrigido
- A barra de navegação quebrava em duas linhas em janelas de 1240 px.

## 0.2.7
### Corrigido
- **Painel "morto" ao reabrir o app (cenário B).** Na 0.2.6, `renderer.js` chamava `openDashboard()` → `navigate()` antes de declarar `const pageKeys`; o `ReferenceError` interrompia o script e os cliques da navegação, do tema e o acompanhamento do tema do Windows nunca eram registrados. A inicialização foi reescrita: o estado `onboarding.completed` gravado pelo main process é a única fonte da verdade, e a tela (assistente ou painel) é derivada dele.
- Concluir o onboarding grava primeiro e só então troca de tela; se a gravação falhar, o erro aparece no assistente em vez de uma tela vazia.
- VRAM detectada corretamente acima de 4 GB (lida de `HardwareInformation.qwMemorySize` no registro; o `AdapterRAM` do WMI é limitado a 4 GB).
- Fabricante da GPU identificado pelo ID PCI (VEN_10DE/VEN_1002/VEN_8086), não só pelo nome.
- Traduções de "Backups" em vários idiomas diziam "Backups e saves"; as páginas agora são separadas.

### Alterado
- Migração para **React 19 + TypeScript + Vite**. Estrutura: `electron/` (main process), `src/` (interface), `shared/` (tipos comuns).
- Configurações saíram do `localStorage` do renderer para `%APPDATA%/vice-station/settings.json`, gravado pelo main process com escrita atômica. Um arquivo corrompido é preservado como `settings.corrupt-<data>.json`.
- **Importação automática dos dados da 0.2.6** (idioma, executável, tema, hardware e conclusão do onboarding), incluindo a conversão do formato antigo das informações de hardware.
- CSS consolidado: as camadas de patches 0.2.1–0.2.5 viraram um único arquivo com variáveis de tema. O tema escolhido passa para `nativeTheme`, então o Mica acompanha o tema claro ou escuro. Sem Mica (Windows 10), é usado um fundo grafite sólido.
- O seletor de idioma mostra a porcentagem traduzida dos idiomas parciais.

### Adicionado
- Log de diagnóstico em `%APPDATA%/vice-station/logs/vice-station.log` (rotação em 1 MB), com erros do main process, do renderer e das chamadas IPC.
- Configurações: tema (claro, escuro ou sistema), idioma, informações do sistema com nova detecção, visualização dos logs e abertura da pasta, refazer o onboarding e informações da versão.
- Meu jogo: verifica se o executável salvo ainda existe, permite alterá-lo e mostrá-lo na pasta.
- Segurança: `sandbox`, `contextIsolation`, verificação de origem em cada handler IPC, CSP no build de produção, navegação externa bloqueada, instância única.
- Tela de erro (ErrorBoundary) com registro no log e botão para recarregar.
- Testes de ponta a ponta com Playwright no Electron real (`npm test`).

## 0.2.6
- Corrigida e simplificada a transição do assistente para o painel principal.
- A inicialização com configuração já concluída reutiliza o mesmo fluxo de abertura do painel.
- Persistência local das informações detectadas do sistema entre sessões.
- Versão exibida no rodapé e nas páginas internas alinhada para 0.2.6.

## 0.2.5
- Corrigida a transição da configuração inicial para o painel principal.
- O painel agora abre mesmo quando o marcador de versão salvo é de uma versão anterior.
- Corrigido o layout de largura do painel: removida a coluna vazia reservada para uma barra lateral inexistente.
- Adicionado tratamento de falhas ao atualizar a visão geral, evitando que um erro secundário bloqueie a abertura do app.

## 0.2.4
- Reforçada a validação do executável: caminho absoluto, resolução do caminho real, nome esperado, arquivo regular e tamanho mínimo.
- A validação agora devolve o caminho canônico e informa explicitamente que não verifica licença nem integridade completa.
- Detecção de GPU agora consulta nome, memória reportada, driver e identificador PnP (os dados extras ficam disponíveis para etapas futuras).
- Corrigido o modo de aparência “Seguir o sistema”, com preferência persistente e atualização quando o tema do Windows muda.
- Páginas de Atualizações, Conquistas, Backups e Saves agora explicam suas limitações individualmente, sem sugerir que as funções já existem.
- Adicionada opção para refazer o assistente inicial nas Configurações.
- Corrigidos os marcadores de versão visíveis para 0.2.4.
