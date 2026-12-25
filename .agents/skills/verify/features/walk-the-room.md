# Walk the room

The player walks through a 3D clinic in first person. Furniture and walls stop them. Close to the chair, they can start the treatment.

## Sub-features

- WASD and arrow keys
- Touch pad on narrow screens
- Collisions with the chair, trolley, cabinets, bench and walls

## How to get to it (user POV)

Open the game. You stand in the room. Hold W, A, S or D, or hold the arrow buttons on a phone.

## Driving it with playwright-cli

Preconditions: `doctor 0`.

1. Look at the room. Expect Mia, day 1, 0 points, and a picture with the chair and the patient.

   ```sh
   fresh; hud; position; shot room
   ```

2. Walk into the chair, then into the walls. `push` holds a key until you stop moving. The first must end between the chair and the trolley: x at least `1.13`, z at least `-0.42`. The second must end inside the walls: x at most `4.4`, z at least `-3.5`.

   ```sh
   push() { act "$SPOT await page.keyboard.down($(js "$1")); let last, now = await spot(); do { last = now; await page.waitForTimeout(300); now = await spot(); } while (last.x !== now.x || last.z !== now.z); await page.keyboard.up($(js "$1")); return now"; }
   push w; push d
   ```

3. Use the touch pad on a phone. `true` means no sideways scroll. The z after the press must be at least `0.5` lower than before.

   ```sh
   fresh; act 'await page.setViewportSize({ width: 390, height: 844 }); return await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)'
   position
   act "$SPOT const start = (await spot()).z; await page.getByRole('button', { name: 'Move forward' }).hover(); await page.mouse.down(); for (let i = 0; i < 200 && start - (await spot()).z < 0.5; i++) await page.waitForTimeout(50); await page.mouse.up(); return await spot()"
   shot phone
   ```

## Gotchas

- The scene draws only when something changes, so a still picture is not a hang.
- The collision boxes are in `client/src/appointment/navigation.ts`. A changed model needs a changed box.
