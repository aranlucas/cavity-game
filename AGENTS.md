# Agent guide

- Verify with `pnpm run ci`. Install Chromium once with `pnpm exec e2e-web install chromium`. Failure traces are in `.e2e/`.
- Keep the `GameRoom` deletion declaration in `client/cloudflare.config.ts` when changing deployment configuration; it retires the former multiplayer namespace.

## Conventions

- Before adding a script, try an existing tool's flags, declarative config, a maintained plugin, then a one-line package.json script. Put assertions in Vitest. A custom script needs a Vitest test and a first comment naming the native option it couldn't use and why; quote it in the PR.
- Before hand-writing general-purpose code, use a maintained, widely adopted, typed library, existing dependencies first. The PR says why a dependency was picked, or why a library didn't fit. Use @react-three/fiber for rendering and frame updates, @react-three/drei for scene helpers and GLTF loading, and zod for saved-game and camera input.
- Before adding a test, name the behavior, a credible mistake it catches, and an independently justified expected result. Do not reproduce implementation logic in assertions or mocks. Protect observable contracts.
- Never delete or weaken a failing test just to make the suite pass.
