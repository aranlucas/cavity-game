# Little Smiles

[![Checks](https://github.com/aranlucas/cavity-game/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/aranlucas/cavity-game/actions/workflows/ci.yml)

A gentle single-player dental-care game: explore a 3D clinic and care for three fictional patients. The anatomy and treatment sequence are simplified fiction, not clinical training.

![Original Blender render of a patient in the Little Smiles clinic](assets/patient-preview.png)

_This is an asset preview from the project's Blender models, not a gameplay screenshot._

## Run

Use the Node.js version in [`.node-version`](.node-version) and the pnpm version in [`package.json`](package.json).

```bash
pnpm install
pnpm run dev
```

Open **https://cavity-game.localhost**, served by [Portless](https://github.com/vercel-labs/portless); its first run may ask for `sudo`. No backend or account is needed. Progress saves in the browser's local storage. The in-game menu lists the controls.

## Check and deploy

```bash
pnpm exec e2e-web install chromium   # once; on Linux: pnpm run test:e2e:install
pnpm run ci
```

To publish, authenticate with `pnpm --filter @cavity-rush/client exec cf auth login` (or set `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in CI), then run `pnpm run deploy`.

Credits and licenses: [assets](assets/ATTRIBUTION.md) and [fonts](client/public/fonts/README.md).
