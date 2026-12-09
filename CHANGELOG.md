## 0.2.6
- Corrigida e simplificada a transição do assistente para o painel principal.
- A inicialização com configuração já concluída reutiliza o mesmo fluxo de abertura do painel.
- Persistência local das informações detectadas do sistema entre sessões.
- Versão exibida no rodapé e nas páginas internas alinhada para 0.2.6.

# Changelog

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
