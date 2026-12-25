# Saves

Progress is saved in the browser. A reload brings back the visit. A damaged save must start a fresh day and not break the game.

## Sub-features

- Stage, points, stickers and sound after a reload
- Damaged or impossible saves
- **Start new day**

## How to get to it (user POV)

Play, then reload the page. The menu (Escape) has the sticker collection and **Start new day**.

## Driving it with playwright-cli

Preconditions: `doctor 0`.

1. Finish the first stage, reload and sit down again. Expect `A fresh start` and the same points before and after. You start in the room.

   ```sh
   fresh; sit; treat 1 1 && treat 1 2; look; saved
   act 'await page.reload(); return "reloaded"'; arrive; look; sit; look
   ```

2. Load a broken save, then one with impossible points. Both must show Mia, day 1, `0 care points`.

   ```sh
   load() { act "await page.goto($(js "$URL/favicon.svg")); await page.evaluate(s => localStorage.setItem('little-smiles:clinic:v1', s), $(js "$1")); await page.goto($(js "$URL/")); return 'loaded'"; arrive; look; }
   load '{broken'
   load '{"version":1,"sound":true,"appointment":{"patient":1,"step":1,"day":3,"dayScore":0,"score":999999,"comfort":100,"heat":0,"started":true,"paused":false,"cooldown":false,"recovering":false,"progress":[0,0,0],"stickers":[0]}}'
   ```

3. Load a valid save. It must be used: Leo, day 3, `200 care points`. This shows that step 2 refused the points and not the shape.

   ```sh
   load '{"version":1,"sound":true,"appointment":{"patient":1,"step":1,"day":3,"dayScore":0,"score":200,"comfort":100,"heat":0,"started":true,"paused":false,"cooldown":false,"recovering":false,"progress":[0,0,0],"stickers":[0]}}'
   ```

4. Start a new day. Expect Mia, day 4, 0 points, and sticker `0` still in the save.

   ```sh
   tap 'Pause and controls'; act "await page.getByText('Clinic day & sticker collection').click(); return await page.getByRole('dialog').innerText()"
   tap 'Start new day'; look; saved
   ```

5. Read the console. Expect no errors.

   ```sh
   ready && cli console error
   ```

## Gotchas

- The game writes the save again when the page closes. Change a save from `/favicon.svg`, as `load` does.
