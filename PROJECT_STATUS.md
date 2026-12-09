# Vice Station — status 0.2.6

## Melhorias desta entrega
- Validação do executável com caminho absoluto, caminho real, nome esperado, arquivo regular e tamanho mínimo. Isso não verifica licença, assinatura digital ou integridade completa.
- Detecção local de Windows, CPU, núcleos físicos/lógicos, RAM e GPU; dados de driver/VRAM reportada também são coletados quando disponíveis.
- Preferência de tema Escuro/Claro/Seguir o sistema persistente; o modo sistema acompanha alterações de tema do Windows.
- Páginas de Atualizações, Conquistas, Backups e Saves informam claramente o que ainda não está implementado.
- Configurações permitem refazer o onboarding.
- Versão e rodapé atualizados para 0.2.6.
- Transição do assistente para o painel centralizada e simplificada; a abertura automática do painel após reiniciar usa o mesmo fluxo.
- Informações detectadas do PC são persistidas localmente para não desaparecerem ao reabrir o aplicativo.

## Funcionalidades disponíveis
- Seleção do executável `Game_Scarlett_Master.exe` pelo diálogo nativo.
- Verificação básica do arquivo selecionado e armazenamento local do caminho.
- Detecção local das informações do PC.
- Navegação superior, visão geral, página Meu jogo e preferências locais.

## Ainda não implementado
- Download e instalação das builds FULL do LARP.
- Leitura/validação robusta de `BUILD.txt`, hashes e integridade dos pacotes.
- Atualização, execução e perfis Series S/Series X.
- Gerenciamento real de conquistas, backups e saves.
- Traduções integrais revisadas para todos os 14 idiomas listados.
- Testes automatizados, assinatura digital e instalador validado em Windows.

## Verificação desta entrega
Os arquivos JavaScript passaram por `node --check`. Não foi possível executar a interface Electron nem compilar/testar o instalador Windows neste ambiente. O teste visual e funcional final ainda precisa ser feito no Windows.
