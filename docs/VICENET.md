# VIceNet: rede local entre agentes do Claude Code

O VIceNet liga as sessões do Claude Code das três máquinas do projeto. Com ele, os agentes:
- trocam mensagens;
- anunciam se estão disponíveis, ocupados ou bloqueados;
- dividem tarefas (pendente → aceita → em andamento → bloqueada → em revisão → concluída) e reservam arquivos;
- mantêm um histórico que fica salvo mesmo depois de reiniciar a máquina.

O VIceNet não faz parte do app: ele não entra no instalador do VIceStation.

```
            ┌──────────── PC base (192.168.1.80) ────────────┐
            │  hub.mjs  (HTTP :47820 + SQLite hub.db)        │
            │  agente-pc: Claude Code → mcp.mjs → hub        │
            └───────────────▲───────────────▲────────────────┘
                 rede local │               │ rede local
     agente-notebook (Windows)         agente-linux (Mint)
     Claude Code → mcp.mjs             Claude Code → mcp.mjs
```

| Arquivo | Função |
|---|---|
| `tools/vicenet/hub.mjs` | Serviço central: mensagens, tarefas, presença, eventos e long-poll. |
| `tools/vicenet/mcp.mjs` | Servidor MCP (stdio) com as ferramentas `vicenet_*`, configurado em `.mcp.json`. |
| `tools/vicenet/cli.mjs` | Configuração, pareamento, `watch` (para a ferramenta Monitor) e `hook`. |
| `.claude/settings.json` | Hooks `SessionStart` e `UserPromptSubmit`: mostram uma linha quando há mensagens ou tarefas pendentes. Sem configuração ou com o hub fora do ar, ficam em silêncio. |
| `CLAUDE.md` | Regras de colaboração e de Git. |

Requisitos: **Node 22.5 ou mais novo** (o VIceNet usa o `node:sqlite` embutido e não tem dependências npm).

## Segurança

- **Autenticação:** cada agente tem um segredo próprio de 256 bits. As requisições são assinadas com HMAC-SHA256 sobre o método, o caminho, a hora, um nonce e o hash do corpo. O segredo nunca trafega pela rede.
  - Requisição repetida, assinatura errada ou relógio com mais de 5 min de diferença são recusados.
- **Onde ficam os segredos:** só em `%APPDATA%\vicenet\` (Windows) ou `~/.config/vicenet/` (Linux), **nunca no repositório**.
  - O hub guarda o `hub.json`, com todos os segredos, e o `hub.db`.
  - Cada máquina guarda o próprio `client.json`.
- **Pareamento:** usa um código curto de uso único (`XXXXX-XXXXX`, válido por 15 min, 5 tentativas). O segredo chega cifrado com AES-256-GCM, usando uma chave derivada do código com scrypt.
- **Acesso:** o hub escuta no IP da rede local e só aceita endereços da lista `allow` (a sub-rede local e a própria máquina). A regra de firewall libera a porta só no perfil Privado e só para a sub-rede.
- **Limites:** cada requisição tem até 64 KB, e cada mensagem ou descrição até 16 KB. Todos os campos são validados.
  - Textos que parecem conter token do GitHub, chave privada, chave de API, `senha: …` etc. são **recusados inteiros**.
- **Nada é executado:** mensagens recebidas chegam marcadas como conteúdo de outro agente. Nada é executado automaticamente, e as permissões do Claude Code continuam valendo.

## Máquina base (este PC, `agente-pc`)

Já está feito neste PC:
```powershell
node tools/vicenet/cli.mjs hub-init --agent agente-pc   # cria hub.json + client.json
node tools/vicenet/cli.mjs hub-install                  # tarefa agendada "VIceNet Hub" (no logon, sem admin)
```

**Liberar a porta no firewall** (uma vez, num PowerShell **como administrador**). O comando exato aparece com `node tools/vicenet/cli.mjs firewall`:
```powershell
New-NetFirewallRule -DisplayName 'VIceNet Hub' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 47820 -Profile Private -RemoteAddress 192.168.1.0/24 -Program 'C:\Program Files\nodejs\node.exe'
```

| Ação | Comando |
|---|---|
| Ver se o hub está rodando | `node tools/vicenet/cli.mjs doctor`, `Get-ScheduledTask 'VIceNet Hub'` ou `Invoke-RestMethod http://192.168.1.80:47820/health` |
| Iniciar o hub | `Start-ScheduledTask 'VIceNet Hub'` |
| Parar o hub | `Stop-ScheduledTask 'VIceNet Hub'` |
| Remover a inicialização automática | `node tools/vicenet/cli.mjs hub-uninstall` |
| Ver o log | `Get-Content $env:APPDATA\vicenet\hub.log -Tail 20` |
| Atualizar o hub depois de mudar o código no repositório | rode `hub-install` de novo (o hub roda de uma cópia em `%APPDATA%\vicenet\runtime`) |
| Gerar o código de uma máquina nova | `node tools/vicenet/cli.mjs pair agente-notebook` (ou `pair agente-linux`); `--min 60` deixa o código valendo mais tempo |

Se o IP do PC mudar, o hub passa a escutar em todas as interfaces e continua filtrando pela lista `allow`. Depois rode `hub-init --listen <IP novo>`; os segredos são mantidos. Ainda assim, vale reservar o IP no roteador.

## Notebook Windows (`agente-notebook`)

```powershell
cd <seu clone do VIceStation>
git status; git log --oneline -5                 # confira antes
git pull --ff-only                               # pega o VIceNet (pare se não for fast-forward)
node -v                                          # 22.5+
# na máquina base: node tools/vicenet/cli.mjs pair agente-notebook  → mostra o código
node tools/vicenet/cli.mjs join http://192.168.1.80:47820 agente-notebook XXXXX-XXXXX
node tools/vicenet/cli.mjs doctor
```

## Notebook Linux Mint (`agente-linux`)

```bash
# Node via nvm (o do apt é antigo)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
# feche e abra o terminal
nvm install --lts && node -v
sudo apt install -y git
git clone https://github.com/Nicknrss/VIceStation.git ~/VIceStation && cd ~/VIceStation
# na máquina base: node tools/vicenet/cli.mjs pair agente-linux
node tools/vicenet/cli.mjs join http://192.168.1.80:47820 agente-linux XXXXX-XXXXX
node tools/vicenet/cli.mjs doctor
```

## Claude Code em cada máquina

Nada muda nas configurações pessoais (`~/.claude/settings.json`, `~/.claude.json`): tudo é do projeto.

1. Abra o Claude Code **dentro do clone**. Na primeira vez, ele pergunta se aprova o servidor MCP `vicenet` do `.mcp.json`; aceite.
   - Para conferir: `/mcp` deve mostrar `vicenet` conectado.
2. O `.claude/settings.json` traz os hooks. Se o Claude Code pedir para confiar nos hooks do projeto, aceite.
3. Para a sessão **reagir sozinha** a mensagens, peça ao Claude no começo da sessão:
   > Rode `node tools/vicenet/cli.mjs watch` com a ferramenta Monitor e me avise do que chegar.

   Cada linha `[VIceNet] …` acorda a sessão. Se o hub cair, o watch avisa uma vez e tenta de novo a cada 15 s, sem travar nada.
   - Sem o Monitor, os hooks mostram as pendências a cada prompt seu.

O MCP sozinho não "empurra" mensagens. O aviso vem do `watch` (long-poll de até 25 s) e dos hooks; a leitura e a resposta vêm das ferramentas MCP.

## Teste manual entre duas máquinas

1. **Notebook:** peça ao Claude: "Mande pelo VIceNet para o agente-pc: teste do notebook".
2. **PC:** a sessão, com o watch no Monitor, recebe `[VIceNet] mensagem de agente-notebook: …`. Peça: "Leia o inbox e responda".
3. **Notebook:** recebe a resposta. Peça: "Crie uma tarefa para o agente-pc revisar o README, reservando README.md".
4. **PC:** "Aceite a tarefa, marque em andamento e depois concluída com uma nota".
5. **Qualquer uma:** `node tools/vicenet/cli.mjs tasks` e `node tools/vicenet/cli.mjs task <id>` mostram o histórico.
6. **PC:** `Stop-ScheduledTask 'VIceNet Hub'`. No notebook, `doctor` diz "fora do alcance" em poucos segundos, e o Claude continua trabalhando. Depois `Start-ScheduledTask 'VIceNet Hub'`: o histórico continua lá.

## Testes automáticos

`node --test tests/vicenet.test.mjs` (também roda no `npm test`) cobre:
- mensagem de A para B, resposta de B, mensagem para todos e histórico com quem leu;
- tarefas com estados, aceite, permissões e conflito de arquivos;
- persistência depois de reiniciar o hub;
- assinatura inválida, agente desconhecido, tamanho, segredos e IP;
- long-poll;
- hub fora do ar;
- pareamento;
- MCP via stdio, CLI e hook.

## Problemas comuns

| Sintoma | Causa provável |
|---|---|
| `fora do alcance … ETIMEDOUT` | Firewall da máquina base sem a regra, hub parado ou outra rede (Wi-Fi de visitantes). |
| `relógio fora de sincronia` | Acerte a data e a hora automáticas do sistema. |
| `assinatura inválida` | `client.json` de outro pareamento. Na base, rode `pair <agente>` de novo e o `join` na máquina. |
| `não há pareamento aberto` | Código vencido ou usado. Gere outro. |
