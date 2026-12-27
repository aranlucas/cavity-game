# Little Smiles

[![Checks](https://github.com/aranlucas/cavity-game/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/aranlucas/cavity-game/actions/workflows/ci.yml)

Explore a 3D dental clinic, meet three patients and use five instruments to help them through their visits. This single-player game uses fictional characters and simplified anatomy. It is for play only.

Open the in-game menu for controls. Progress stays in the current browser, so return with the same profile and site address to resume a visit.

![Original Blender render of a patient in the Little Smiles clinic](assets/patient-preview.png)

_This is an asset preview from the project's Blender models, not a gameplay screenshot._

## Run

Use the Node.js version in [`.node-version`](.node-version) and the pnpm version in [`package.json`](package.json).

```bash
pnpm install
pnpm run dev
```

Open [the local clinic](https://cavity-game.localhost). [Portless](https://github.com/vercel-labs/portless) may ask for `sudo` on first use. The game runs without an account or backend.

## Check and deploy

```bash
pnpm exec e2e-web install chromium   # once; on Linux: pnpm run test:e2e:install
pnpm run ci
```

To publish, authenticate with `pnpm --filter @cavity-rush/client exec cf auth login` (or set `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in CI), then run `pnpm run deploy`.

Credits and licenses: [assets](assets/ATTRIBUTION.md) and [fonts](client/public/fonts/README.md).
