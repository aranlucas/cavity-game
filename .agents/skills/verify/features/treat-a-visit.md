# Treat a visit

The player sits down with a patient and works through five stages, one instrument each: mirror, polisher, bur, composite and curing light. The patient earns a sticker.

## Sub-features

- Instruments on keys 1 to 5, and a hint when the wrong one is picked
- Holding a tooth until it is done
- Heat on the bur, comfort of the patient
- Pause, leave and resume
- Sticker, points and the next patient

## How to get to it (user POV)

Walk to the chair and press E. Pick an instrument and hold a numbered tooth.

## Driving it with playwright-cli

Preconditions: `doctor 0`.

1. Sit down and hold the wrong instrument on a tooth. Expect the hint to switch to the mirror, and still `0/2 teeth`.

   ```sh
   fresh; sit; hud; shot chair
   act "await page.keyboard.press('3'); await page.getByRole('button', { name: 'Treat spot 1' }).focus(); await page.keyboard.down('Space'); await page.waitForTimeout(1500); await page.keyboard.up('Space'); return 'held for 1.5 s'"
   hud
   ```

2. Finish the first two stages. Expect `A fresh start`, then `Gentle little passes`.

   ```sh
   treat 1 1 && treat 1 2 && hud
   treat 2 1 && treat 2 2 && hud
   ```

3. Start the bur on tooth 1 and press Escape while Space is still down. Go back and wait a second. The hold must be over: tooth 1 has some progress, and the two lines are the same.

   ```sh
   teeth() { act "return await page.evaluate(() => document.querySelector('.visit-checklist ol').textContent)"; }
   act "await page.keyboard.press('3'); await page.getByRole('button', { name: 'Treat spot 1' }).focus(); await page.keyboard.down('Space'); await page.waitForFunction(() => !document.querySelector('.visit-checklist ol').textContent.startsWith('Tooth 10%')); await page.keyboard.press('Escape'); await page.getByRole('dialog').waitFor(); return 'paused'"
   teeth; tap 'Back to the clinic'; act "await page.waitForTimeout(1000); await page.keyboard.up('Space'); return 'waited 1 s'"; teeth
   ```

4. Overheat the bur on tooth 2. The step waits for `Cooling down` on the page and fails without it. Expect the hint `Release and let the bur cool.`, and tooth 2 below 100% although it was held all the time.

   ```sh
   act "await page.keyboard.press('3'); await page.getByRole('button', { name: 'Treat spot 2' }).focus(); await page.keyboard.down('Space'); await page.getByText('Cooling down').waitFor(); const text = await page.evaluate(() => document.querySelector('.treatment-hint').innerText); await page.keyboard.up('Space'); return text"
   teeth; shot hot
   ```

5. Finish the visit. Expect `Mia earned the Cosmic explorer sticker.`, then Leo in the room with the points kept.

   ```sh
   treat 3 1 && treat 3 2 && shot repaired && treat 4 1 && treat 4 2 && treat 5 1 && treat 5 2
   act "const t = page.getByText('earned the'); await t.waitFor(); return await t.innerText()"; shot reward
   tap 'Meet your next patient'; hud
   ```

## Gotchas

- Leo and Ava have three teeth, not two.
- Mia's visit must take five stages. A stage that ends after one tooth is a bug.
