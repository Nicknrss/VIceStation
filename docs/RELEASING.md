# Como publicar uma versão

O VIceStation se atualiza pelas **GitHub Releases** deste repositório (`Nicknrss/VIceStation`).
O app instalado lê o `latest.yml` da release mais recente; por isso toda release precisa ter estes dois arquivos
gerados pelo `electron-builder`: `VIceStation-Setup.exe` e `latest.yml` (o `.blockmap` não é publicado: sem ele, a atualização baixa o instalador inteiro).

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
5. O workflow **Release** roda os testes, gera os três arquivos (`npm run dist -- --publish never`) e cria a release
   com o `gh`, uma única vez, usando como notas a seção `## X.Y.Z` do CHANGELOG. As notas aparecem no app em
   Configurações → Atualizações do VIceStation. Se a release já existir, os arquivos são substituídos (`--clobber`).

### Publicar da sua máquina (alternativa)

```powershell
npm run dist
gh release create v0.6.0 dist/VIceStation-Setup.exe dist/latest.yml --title "VIceStation 0.6.0" --notes-file notas.md
```
Evite `npm run release` (`--publish always`): ele pode criar uma segunda release para a mesma tag quando o workflow também roda.

## Observações

- O instalador não é assinado digitalmente: o Windows SmartScreen pode avisar na primeira instalação.
  A atualização automática funciona mesmo assim.
- O app só procura atualizações quando instalado, e nunca baixa nem instala sem o usuário confirmar.
- `%APPDATA%\vice-station` (configurações e logs) e as pastas do LARP City não são tocadas pela atualização nem pela desinstalação.
