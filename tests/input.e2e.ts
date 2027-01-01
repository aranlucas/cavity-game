import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { initial } from "../client/src/appointment/rules";
import { decodeSave } from "../client/src/appointment/save";

const SAVE_KEY = "little-smiles:clinic:v1";

const save = (day: number) =>
  JSON.stringify({ version: 1, sound: false, appointment: { ...initial(), day } });

const cameraState = `async () => {
  const { _roots } = await import('/node_modules/.vite/deps/@react-three_fiber.js');
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const { camera } = _roots.get(document.querySelector('canvas')).store.getState();
  return { x: camera.position.x, z: camera.position.z, yaw: camera.rotation.y };
}`;

type StoredSave = { key: string; value: string };

type CameraState = { x: number; z: number; yaw: number };

const standByChair = `async () => {
  const { _roots } = await import('/node_modules/.vite/deps/@react-three_fiber.js');
  const { camera, invalidate } = _roots.get(document.querySelector('canvas')).store.getState();
  camera.position.set(1.6, 1.95, 0);
  // Clicks use the matrix of the last drawn frame, and this suite draws once a second.
  camera.updateMatrixWorld();
  invalidate();
}`;

test("looking around beside the chair does not start treatment, but a click does", async ({
  app,
  browser,
  screen,
}) => {
  await app.open("/");
  await expect(screen.getByRole("button", "Approach the patient chair")).toBeVisible();
  await browser.evaluate(standByChair);
  await expect(screen.getByRole("button", /Begin treatment/)).toBeEnabled();
  const before = await browser.evaluate<CameraState>(cameraState);

  await browser.mouse.move(200, 450);
  await browser.mouse.down();
  await browser.mouse.move(240, 450);
  await browser.mouse.up();
  expect((await browser.evaluate<CameraState>(cameraState)).yaw).not.toBe(before.yaw);
  await expect(screen.getByRole("button", /Begin treatment/)).toBeVisible();

  await browser.mouse.down();
  await browser.mouse.up();
  await expect(screen.getByRole("heading", "Look closely")).toBeVisible();
});

test("browser shortcuts neither walk the player nor change the instrument", async ({
  app,
  browser,
  screen,
}) => {
  await app.open("/");
  await expect(screen.getByRole("button", "Approach the patient chair")).toBeVisible();

  const key = (type: string, code: string, pressed: string, metaKey: boolean) =>
    browser.evaluate(
      (event) =>
        document.body.dispatchEvent(
          new KeyboardEvent(event.type, { ...event, bubbles: true, cancelable: true }),
        ),
      { type, code, key: pressed, metaKey },
    );

  const start = await browser.evaluate<CameraState>(cameraState);
  // macOS sends no keyup for a letter released while Command is down.
  const allowed = await key("keydown", "KeyS", "s", true);
  await key("keyup", "MetaLeft", "Meta", false);
  expect(allowed).toBe(true);
  expect((await browser.evaluate<CameraState>(cameraState)).z).toBe(start.z);

  await key("keydown", "KeyW", "w", false);
  await expect
    .poll(async () => (await browser.evaluate<CameraState>(cameraState)).z)
    .toBeLessThan(start.z);
  await key("keydown", "MetaLeft", "Meta", true);
  await key("keyup", "MetaLeft", "Meta", false);
  const stopped = await browser.evaluate<CameraState>(cameraState);
  expect(await browser.evaluate<CameraState>(cameraState)).toEqual(stopped);

  await browser.evaluate(standByChair);
  await screen.getByRole("button", /Begin treatment/).tap();
  await key("keydown", "Digit3", "3", true);
  await expect(
    screen.getByRole("button", "Dental mirror", { exact: true, pressed: true }),
  ).toBeVisible();
});

test("an idle tab keeps the visit another tab saved", async ({ app, browser, screen }) => {
  await app.open("/");
  await expect(screen.getByRole("button", "Approach the patient chair")).toBeVisible();
  await expect
    .poll(() => browser.evaluate((key) => localStorage.getItem(key), SAVE_KEY))
    .not.toBe(null);

  // Read the save back after more than one autosave interval.
  const raw = await browser.evaluate<string | null, StoredSave>(
    async ({ key, value }) => {
      localStorage.setItem(key, value);
      await new Promise((resolve) => {
        setTimeout(resolve, 1500);
      });

      return localStorage.getItem(key);
    },
    { key: SAVE_KEY, value: save(7) },
  );

  expect(decodeSave(raw)?.appointment.day).toBe(7);
  // Leaving the page must not write the old visit either.
  await browser.reload();
  await expect(screen.getByText("Day 7", { exact: true })).toBeVisible();
});
