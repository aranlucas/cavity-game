---
name: verify
description: Verify Little Smiles (cavity-game) by playing it in a headless browser. Walk to the chair, treat a full visit, overheat the bur, reload and use the touch pad. Use before shipping a change to the 3D scene, controls, treatment rules or saves; skip for docs-only or test-only changes.
---

# Verify Little Smiles

`pnpm run ci` covers the suites. This plays the game with real key presses and looks at the 3D scene. No secrets are needed.

## Launch

```sh
OUT=$(mktemp -d); echo $OUT
pnpm install --frozen-lockfile
(cd client && exec node_modules/.bin/vite --mode e2e --host 127.0.0.1 --port 5183 --strictPort) > $OUT/app.log 2>&1 & echo $! > $OUT/app.pid
curl -s -o /dev/null -w '%{http_code}\n' --retry 40 --retry-delay 1 --retry-connrefused http://127.0.0.1:5183/
pw() { (cd $OUT && npx -y @playwright/cli@latest -s=little-smiles "$@"); }
look() { pw --raw eval '() => ["h1", ".objective-hud h2", ".treatment-hint", ".comfort-row", ".clinic-day-line", ".interact-prompt button"].map(s => document.querySelector(s)?.innerText.replace(/\s+/g, " ")).join(" | ")'; }
# sit: walk around the trolley to the chair, then press E
sit() { pw --raw run-code 'async page => { const k = page.keyboard; await k.down("d"); await page.waitForTimeout(2500); await k.up("d"); await k.down("w"); try { await page.getByRole("button", { name: /(Begin|Resume) treatment/ }).and(page.locator(":enabled")).waitFor({ timeout: 20000 }); } finally { await k.up("w"); } await k.press("e"); }'; }
# treat <instrument key> <spot>: hold Space on an unfinished tooth until it is done or the stage changes
treat() { pw --raw run-code "async page => { await page.keyboard.press('$1'); await page.getByRole('button', { name: 'Treat spot $2' }).focus(); const stage = () => document.querySelector('.objective-hud h2')?.textContent; const before = await page.evaluate(stage); await page.keyboard.down('Space'); try { await page.waitForFunction(b => document.activeElement.disabled || document.querySelector('.objective-hud h2')?.textContent !== b, before, { timeout: 30000 }); } finally { await page.keyboard.up('Space'); } }"; }
pw open http://127.0.0.1:5183/
pw --raw run-code 'async page => { await page.getByRole("button", { name: "Approach the patient chair" }).waitFor({ timeout: 60000 }) }'
```

Ready when the last command returns without an error; until then the models are loading. A new shell needs `OUT` and the functions again; the browser session survives.

## Drive

```sh
# Walk to the chair and inspect both teeth: "Look closely", then "A fresh start"
pw screenshot --filename=room.png
sit && look
pw screenshot --filename=chair.png
treat 1 1 && treat 1 2 && look
# Reload: the stage and care points survive, and you are back in the room
pw --raw reload && look && sit && look
# Finish the visit: "Mia earned the Cosmic explorer sticker."
treat 2 1 && treat 2 2 && treat 3 1 && treat 3 2 && treat 4 1 && treat 4 2 && treat 5 1 && treat 5 2
pw --raw find 'earned the'
# Next patient, on a phone with the touch pad: "Leo", true means no sideways scroll
pw --raw click "getByRole('button', { name: /Meet your next patient/ })" && look
pw resize 390 844
pw --raw click "getByRole('button', { name: 'Move forward' })"
pw --raw eval '() => document.documentElement.scrollWidth <= innerWidth'
pw screenshot --filename=phone.png
pw console error
```

Open the screenshots. A blank or untextured canvas passes every DOM check, so the room, the mouth close-up and the phone view must be judged by eye.

Then try to break your change:

- Hold the bur (`3`) on a tooth past two seconds. Heat reaches 100%, the hint says to let it cool, and progress stops until it does.
- Hold a tooth with the wrong instrument. Nothing may progress.
- Press **Escape** or **Q** while holding a tooth. The hold must end, and progress must stay after you come back.
- Walk into the chair, trolley and walls (`obstacles` in `client/src/appointment/navigation.ts`). You must not pass through.
- `pw localstorage-set little-smiles:clinic:v1 '{broken'` from `http://127.0.0.1:5183/favicon.svg` (the game rewrites the save on unload), then open the game. Expect a fresh day with Mia.

## Clean up

```sh
pw close; kill $(cat $OUT/app.pid)
```

## Report

Give each step you ran, the `look` line that proves it, console errors, and the screenshot paths in `$OUT`. If the launch failed, quote the error from `$OUT/app.log`.
