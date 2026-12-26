# Little Smiles features

| Feature | File |
| --- | --- |
| Walk around the clinic with keys or the touch pad | [walk-the-room.md](walk-the-room.md) |
| Treat a patient in five stages | [treat-a-visit.md](treat-a-visit.md) |
| Saved progress, damaged saves and a new day | [saves.md](saves.md) |

## Helpers

```sh
ready() { [ -n "${CHECKED:-}" ] && [ "$CHECKED" = "${RUN:-}" ] || { echo "REFUSED: Doctor has not passed"; return 1; }; }
cli() { in_run "$EVIDENCE" "$RUN/cli/node_modules/.bin/playwright-cli" --raw -s="$(basename "$RUN")" "$@" < /dev/null; }
js() { jq -n --arg text "$1" '$text'; }
act() { local out; ready || return 1; out=$(cli run-code "async page => { page.setDefaultTimeout(10000); $1 }" 2>&1) && echo "$out" || { echo "FAILED: $1"; echo "$out"; return 1; }; }
tap() { act "await page.getByRole('button', { name: $(js "$1") }).click(); return 'tapped'"; }
hud() { act "return await page.evaluate(() => ['h1', '.objective-hud h2', '.treatment-hint', '.heat-hud', '.visit-checklist summary', '.comfort-row', '.clinic-day-line', '.interact-prompt button'].map(s => document.querySelector(s)?.innerText.replace(/\\s+/g, ' ')).filter(Boolean).join(' | '))"; }
position() { act "$SPOT return await spot()"; }
SPOT='const spot = () => page.evaluate(async () => { const { _roots } = await import("/node_modules/.vite/deps/@react-three_fiber.js"); const { x, z } = _roots.get(document.querySelector("canvas")).store.getState().camera.position; return { x: +x.toFixed(2), z: +z.toFixed(2) }; });'
sit() { act "$SPOT const k = page.keyboard, chair = page.getByRole('button', { name: /(Begin|Resume) treatment/ }).and(page.locator(':enabled')); if (await chair.count() === 0) { await k.down('d'); for (let i = 0; i < 200 && (await spot()).x < 3; i++) await page.waitForTimeout(50); await k.up('d'); await k.down('w'); try { await chair.waitFor({ timeout: 20000 }); } finally { await k.up('w'); } } await k.press('e'); await page.locator('.objective-hud h2').waitFor(); return 'seated'"; }
treat() { act "await page.keyboard.press($(js "$1")); await page.getByRole('button', { name: $(js "Treat spot $2") }).focus(); const stage = () => document.querySelector('.objective-hud h2')?.textContent, before = await page.evaluate(stage); await page.keyboard.down('Space'); try { await page.waitForFunction(b => document.activeElement.disabled || document.querySelector('.objective-hud h2')?.textContent !== b, before, { timeout: 30000 }); } finally { await page.keyboard.up('Space'); } return 'done'"; }
saved() { act "return await page.evaluate(() => localStorage.getItem('little-smiles:clinic:v1'))"; }
arrive() { act "await page.getByRole('button', { name: 'Approach the patient chair' }).waitFor({ timeout: 60000 }); return 'in the room'"; }
shot() { act "await page.screenshot({ path: $(js "$EVIDENCE/$1.png") }); return 'saved'"; }
fresh() { local out daemon; ready || return 1; daemon=$(verify_run close) || return 1; if [ -n "$daemon" ]; then cli close > /dev/null || return 1; fi; out=$(in_run "$EVIDENCE" "$RUN/cli/node_modules/.bin/playwright-cli" -s="$(basename "$RUN")" open "$URL/" < /dev/null 2>&1); verify_run browser "$(echo "$out" | sed -n 's/.*opened with pid \([0-9]*\).*/\1/p')" || return 1; arrive || echo "$out"; }
```

Every helper prints what the page shows. A `FAILED:` or `REFUSED:` line is a finding.

- `fresh` opens a new browser on day 1 and waits for the 3D models.
- `sit` walks around the trolley to the chair and presses E. `position` prints your position in the room.
- `treat 3 1` picks instrument 3 and holds Space on tooth 1 until it is done or the stage changes.

## Before each file

Doctor has passed and the helpers are defined. Each file starts with `fresh`, so the order does not matter.

## What counts as proof

- The `hud` line shows the patient, stage, hint, teeth done, comfort, day and points.
- Progress counts as saved only after a reload.
- A picture counts only after you opened it.
