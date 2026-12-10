<p align="center">
  <img src="assets/icon-256.png" width="112" alt="VIceStation">
</p>

<h1 align="center">VIceStation</h1>

<p align="center">
  Launcher para Windows do <a href="https://github.com/larpcity/larp">LARP City</a>: instala a build certa para a sua placa de vídeo,<br>
  confere a integridade, protege seus saves com backups e inicia o jogo.
</p>

<p align="center">
  <a href="https://github.com/Nicknrss/VIceStation/releases/latest"><b>Baixar o VIceStation</b></a> ·
  <a href="CHANGELOG.md">Novidades</a> ·
  <a href="PROJECT_STATUS.md">Estado do projeto</a>
</p>

<p align="center">
  <img src="docs/images/visao-geral.png" width="860" alt="Visão geral do VIceStation">
</p>

> [!IMPORTANT]
> **O VIceStation é um projeto independente e não oficial.** Não é feito, mantido nem endossado pela equipe do LARP City.
> As builds do LARP City vêm exclusivamente das [releases oficiais](https://github.com/larpcity/larp/releases), sem modificações.
> Nenhum dos dois projetos inclui arquivos do jogo: é preciso ter a sua própria cópia.

## O que ele faz

- **Instala o LARP City para você.** Detecta a placa de vídeo (NVIDIA, AMD ou Intel Arc) e baixa a build **FULL** correspondente das releases oficiais, na pasta que você escolher, mostrando antes o espaço livre e o necessário.
- **Não instala nada sem conferir.** O download é verificado pelo SHA-256 publicado pelo GitHub; depois de extrair, o `BUILD.txt` precisa confirmar que é uma build FULL do fabricante certo e que o `larp.exe` não foi alterado. Se algo falha, nada fica na pasta.
- **Pasta fácil de achar.** O LARP fica sempre em `Larp AMD`, `Larp NVIDIA` ou `Larp Intel Arc`, dentro da pasta que você escolher.
- **Atualiza sozinho, sem perder nada.** Quando sai uma versão nova, o VIceStation baixa e instala na própria pasta do LARP (dá para desligar, e a opção **Mudar local** fica à mão). Ela é validada antes de entrar no lugar; com o jogo aberto, ele espera o jogo fechar. A atual vira `Larp AMD (v1.3.0 anterior)`, e os saves (`data\`), o `controls.ini` e as opções vêm junto.
- **Já tem o LARP extraído?** Basta selecionar a pasta: a validação é a mesma.
- **Joga com um clique** no perfil Series X ou Series S (recomendado pela VRAM da placa), com as opções do `options.ini` (taxa de quadros, orçamento de streaming, versão do FSR na AMD) editáveis sem abrir o arquivo.
- **Ajustes do jogo sem abrir o jogo.** As configurações do menu F10 (upscaler DLSS/FSR, geração de quadros, Reflex, detalhe das texturas, resolução, desfoque, HUD e mais) e as 81 Opções avançadas ficam numa página própria, traduzida, com botões, controles deslizantes, busca e filtro do que mudou. Tudo é gravado no `settings.ini` do LARP do mesmo jeito que o F10 grava, e o VIceStation pergunta antes de você sair com alterações não salvas.
- **Configuração recomendada para o seu PC.** O VIceStation olha a placa de vídeo, a VRAM, a RAM e a tela e propõe os ajustes do LARP (upscaler, resolução, texturas, Reflex, perfil Series X/S, `stream_budget`), cada um com o motivo. Você escolhe o que aplicar.
- **Importa e exporta configurações** no mesmo formato do F10 → Export settings do LARP. Caminhos e dados específicos da máquina nunca vão junto.
- **Solucionador.** Se o jogo fecha com erro, o VIceStation lê o código de saída e os logs do LARP, diz o que aconteceu e oferece a correção do guia oficial com um clique. Exemplo: numa placa NVIDIA, configura o shader heap do driver (`larp.exe nv-profile --mb 1024` até 10 GB de VRAM, `2048` acima disso) num PowerShell de administrador. Ele também confere esses problemas antes de você jogar.
- **Sai da frente.** Ao iniciar o jogo o VIceStation minimiza e volta quando o jogo fecha. Com o jogo aberto, aparece o botão **Parar**.
- **Controles.** Modo teclado/controle, ícones dos botões no jogo (Xbox, PlayStation ou teclado), sensibilidade do mouse, teclas de cada ação (clique e aperte a tecla), DualSense e um **teste de controle** que mostra se todos os botões funcionam.
- **Sincronizado com o F10.** O que você muda no menu F10 dentro do jogo aparece no VIceStation na hora, e o que você muda no VIceStation vale na próxima abertura.
- **Cuida dos seus saves.** A página Saves mostra os saves reais da instalação (nome, data, tamanho), lidos direto da pasta do LARP. Em Backups você cria cópias com observação, restaura com um clique e escolhe onde guardá-las. Antes de cada partida, o VIceStation faz um backup automático se os saves mudaram desde o último.
- **Importa e exporta saves** em `.zip` (saves e storage juntos), de backup ou de pasta, sempre com backup de segurança antes. Numa instalação nova, cria a pasta `data\7952987A\saves`.
- **Conquistas locais.** As 55 conquistas do GTA VI (1.000 G), com gamerscore, secretas escondidas e a notificação animada ao desbloquear. Tudo fica no seu PC, nada vai para a internet nem para a conta Xbox. Você pode marcar o que conquistou, e o VIceStation também lê o registro do LARP (`play.log`): quando uma versão do LARP passar a registrar as conquistas que o jogo reporta (a v1.3.0 ainda não registra), elas desbloqueiam sozinhas. Na primeira vez, o jogo informa só um número, e você diz uma vez qual conquista é.
- **Restaurar é seguro.** O backup é conferido pelo SHA-256, os saves atuais viram um backup de segurança antes de serem substituídos, e `saves\` e `storage\` sempre vão juntos (copiar só um deles faz o jogo começar do zero).
- **Mostra o que está acontecendo:** estado do jogo em execução, duração da sessão, `play.log` do LARP e log próprio de diagnóstico.
- **14 idiomas completos**, inclusive os nomes e descrições dos ajustes e dos controles do LARP; o árabe usa layout da direita para a esquerda.
- **Se mantém atualizado:** o próprio VIceStation procura versões novas nas [releases deste repositório](https://github.com/Nicknrss/VIceStation/releases), mostra as novidades e, com um clique em **Reiniciar e atualizar**, baixa, instala e reabre sozinho (com o jogo aberto, espera ele fechar). Nada é baixado nem instalado sem esse clique.

<table>
  <tr>
    <td><img src="docs/images/onboarding-download.png" alt="Instalação guiada do LARP City"></td>
    <td><img src="docs/images/atualizacoes.png" alt="Atualizações do LARP City"></td>
  </tr>
  <tr>
    <td align="center"><sub>Configuração inicial: build recomendada para a placa e escolha da pasta</sub></td>
    <td align="center"><sub>Atualizações: versão instalada, mais recente e novidades da release</sub></td>
  </tr>
  <tr>
    <td><img src="docs/images/ajustes-do-jogo.png" alt="Ajustes do jogo"></td>
    <td><img src="docs/images/solucionador.png" alt="Solucionador"></td>
  </tr>
  <tr>
    <td align="center"><sub>Ajustes do jogo: as configurações do menu F10</sub></td>
    <td align="center"><sub>Solucionador: diagnóstico pelos logs e correções (dados de exemplo)</sub></td>
  </tr>
  <tr>
    <td><img src="docs/images/controles.png" alt="Controles"></td>
    <td><img src="docs/images/backups.png" alt="Backups"></td>
  </tr>
  <tr>
    <td align="center"><sub>Controles: modo, ícones dos botões, teclas e teste de controle</sub></td>
    <td align="center"><sub>Backups: criar, restaurar, pasta e backup automático</sub></td>
  </tr>
  <tr>
    <td><img src="docs/images/saves.png" alt="Saves"></td>
    <td><img src="docs/images/meu-jogo.png" alt="Meu jogo"></td>
  </tr>
  <tr>
    <td align="center"><sub>Saves lidos da pasta do LARP (dados de exemplo)</sub></td>
    <td align="center"><sub>Meu jogo: integridade, perfil e opções</sub></td>
  </tr>
  <tr>
    <td><img src="docs/images/recomendada.png" alt="Configuração recomendada"></td>
    <td><img src="docs/images/conquistas.png" alt="Conquistas"></td>
  </tr>
  <tr>
    <td align="center"><sub>Configuração recomendada para o PC</sub></td>
    <td align="center"><sub>Conquistas locais (dados de exemplo)</sub></td>
  </tr>
</table>

## Instalação

1. Baixe `VIceStation-Setup.exe` na [última release](https://github.com/Nicknrss/VIceStation/releases/latest) e execute.
   O instalador ainda não tem assinatura digital, então o Windows SmartScreen pode pedir confirmação ("Mais informações → Executar assim mesmo").
2. Na primeira abertura, o assistente pede o idioma, o `Game_Scarlett_Master.exe` da sua cópia do jogo, verifica o sistema
   e oferece **Baixar e instalar** o LARP City (ou selecionar uma pasta onde ele já está).
3. Clique em **Jogar**. A primeira execução de cada versão do LARP monta o cache de shaders e pode levar de 30 a 60 minutos na tela inicial.

**Requisitos:** Windows 10 ou 11 (64 bits) e uma placa de vídeo compatível com o LARP City. Veja os requisitos do LARP no [repositório oficial](https://github.com/larpcity/larp).

## Privacidade e segurança

- Sem conta, sem telemetria. O app só acessa a internet para consultar a API pública do GitHub (releases do LARP City e do próprio VIceStation) e baixar arquivos de lá.
- Não modifica arquivos do jogo nem executa comandos vindos de fora: só os scripts e ferramentas da própria build do LARP (`configure.ps1`, `launch.ps1`, `larp.exe nv-profile` e `zip-logs`). A única exceção é `bin\launch-vicestation.ps1`, uma cópia do `launch.ps1` sem a linha que impede a escolha de ícones de valer, usada só quando você escolhe um estilo de ícone, depois de validada. O que precisa de administrador passa pelo aviso do Windows, e só quando você clica.
- Saves nunca são apagados sem você pedir: restaurar um backup sempre guarda antes os saves atuais. Configurações e backups ficam em `%APPDATA%\vice-station` (a pasta dos backups pode ser trocada), mantidos em atualizações e na desinstalação.

## Desenvolvimento

Electron + React + TypeScript, empacotado com electron-builder (NSIS).

```powershell
npm install        # dependências
npm run dev        # desenvolvimento com recarregamento (Vite + tsc --watch + Electron)
npm start          # build de produção e abre o app
npm test           # typecheck + build + testes (unidade e ponta a ponta no Electron real)
npm run dist       # gera dist/VIceStation-Setup.exe
```

| Pasta | Conteúdo |
| --- | --- |
| `electron/` | Processo principal: configurações, detecção de hardware, LARP (validação, download, instalação), saves e backups, ajustes do jogo, solucionador, inicialização do jogo, atualização do app |
| `src/` | Interface em React (onboarding e painel) |
| `shared/` | Tipos e funções usadas pelos dois lados, incluindo a lista de ajustes do F10 (`shared/larp/catalog.ts`, extraída do LARP City v1.3.0) |
| `tests/` | Testes com `node:test` e Playwright controlando o Electron, com um servidor local no lugar da API do GitHub |

Publicar uma versão: veja [docs/RELEASING.md](docs/RELEASING.md).

## Créditos e licença

- [LARP City](https://github.com/larpcity/larp), da equipe LarpCity: a camada de compatibilidade que faz tudo funcionar. O VIceStation apenas baixa, valida e inicia as builds oficiais.
- VIceStation é distribuído sob a [GPL-3.0](LICENSE), a mesma licença do LARP City.

Marcas e nomes de jogos citados pertencem aos seus respectivos donos. Este projeto não tem relação com eles.
