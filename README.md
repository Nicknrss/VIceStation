# Vice Station 0.2.8

Aplicativo desktop para Windows (Electron + React + TypeScript) que prepara e gerencia o LARP City, a camada de compatibilidade de código aberto em [github.com/larpcity/larp](https://github.com/larpcity/larp). O LARP City não inclui arquivos do jogo: é preciso ter a própria cópia.

## Requisitos
- Windows 10 ou 11, 64 bits. O efeito Mica exige o Windows 11 22H2 ou mais recente.
- Node.js LTS e npm, para desenvolvimento e build.

## Comandos
```powershell
npm install        # dependências
npm run dev        # desenvolvimento com recarregamento (Vite + tsc --watch + Electron)
npm start          # build de produção e abre o app
npm run typecheck  # verificação de tipos
npm test           # typecheck + build + testes de ponta a ponta no Electron real
npm run dist       # gera dist/Vice-Station-Setup.exe
npm run icon       # regenera assets/icon.png a partir do monograma VC
```

## Como jogar (versão atual)
1. Baixe a build **FULL** do seu fabricante (AMD ou NVIDIA) em github.com/larpcity/larp/releases e extraia-a numa pasta própria, fora da pasta do jogo.
2. No Vice Station, selecione o `Game_Scarlett_Master.exe` e a pasta extraída do LARP (no onboarding ou em Meu jogo).
3. Escolha o perfil Series X ou Series S e clique em **Jogar**.

## Onde ficam os dados
- `%APPDATA%\vice-station\settings.json`: configurações.
- `%APPDATA%\vice-station\logs\vice-station.log`: log de diagnóstico. Também pode ser visto em Configurações → Logs de diagnóstico.

## O que funciona hoje
Veja [PROJECT_STATUS.md](PROJECT_STATUS.md) para a lista completa e o que ainda falta, e [CHANGELOG.md](CHANGELOG.md) para o histórico.
