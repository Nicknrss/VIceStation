# Vice Station Electron 0.2.6

Aplicativo desktop Electron para preparar e futuramente gerenciar a instalação do port LARP City.

## Requisitos
- Windows 10/11 64-bit recomendado.
- Node.js LTS e npm para desenvolvimento/build.

## Executar em desenvolvimento
```powershell
npm install
npm start
```

## Gerar instalador Windows
```powershell
npm run dist
```

## Estado real das funções
O assistente consegue selecionar e fazer uma verificação básica de `Game_Scarlett_Master.exe`, além de detectar informações do PC. O modo de tema pode seguir o Windows. A instalação/atualização FULL do LARP, inicialização do jogo, conquistas, backups e gerenciamento de saves ainda não estão conectados. A validação do EXE não comprova licença nem integridade completa.

Consulte `PROJECT_STATUS.md` e `CHANGELOG.md` para detalhes.
