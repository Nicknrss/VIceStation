# Como publicar uma versão

O VIceStation se atualiza pelas **GitHub Releases** deste repositório (`Nicknrss/VIceStation`).
O app instalado lê o `latest.yml` da release mais recente; por isso toda versão precisa ser publicada pelo
`electron-builder` (workflow ou `npm run release`), e não só com o `.exe` anexado à mão.

## Primeira vez

1. Crie o repositório **público** `VIceStation` em https://github.com/Nicknrss (sem README, LICENSE nem .gitignore: eles já estão aqui).
2. Nesta pasta:
   ```bash
   git remote add origin https://github.com/Nicknrss/VIceStation.git
   git branch -M main
   git push -u origin main
   ```
3. Em *Settings → Actions → General*, deixe **Workflow permissions** em *Read and write* (o workflow cria a release).

Se o repositório tiver outro nome, troque em dois lugares: `build.publish` no `package.json` e `APP_REPO` em `shared/types.ts`.

## A cada versão

1. Atualize a versão em `package.json` e `APP_VERSION` em `shared/types.ts` (os dois iguais).
2. Atualize `CHANGELOG.md` e `PROJECT_STATUS.md`.
3. `npm test`
4. Commit e tag:
   ```bash
   git commit -am "VIceStation 0.3.0"
   git tag v0.3.0
   git push && git push --tags
   ```
5. O workflow **Release** roda os testes, gera `VIceStation-Setup.exe`, `VIceStation-Setup.exe.blockmap` e `latest.yml`
   e publica a release. Edite a release no GitHub para colar as notas do CHANGELOG: elas aparecem no app em
   Configurações → Atualizações do VIceStation.

### Publicar da sua máquina (alternativa)

```powershell
$env:GH_TOKEN = "<token com permissão de escrita em Contents>"
npm run release
```

## Observações

- O instalador não é assinado digitalmente: o Windows SmartScreen pode avisar na primeira instalação.
  A atualização automática funciona mesmo assim.
- O app só procura atualizações quando instalado, e nunca baixa nem instala sem o usuário confirmar.
- `%APPDATA%\vice-station` (configurações e logs) e as pastas do LARP City não são tocadas pela atualização nem pela desinstalação.
