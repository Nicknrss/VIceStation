# Changelog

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
