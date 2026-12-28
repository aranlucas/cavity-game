import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { initial } from "../client/src/appointment/rules";
import { decodeSave } from "../client/src/appointment/save";

type SceneActivity = { pendingFrames: number; z: number };

test("Escape repeat and keyboard help in the pause menu", async ({ app, browser, screen }) => {
  await app.open("/");
  await expect(screen.getByRole("button", "Approach the patient chair")).toBeVisible();
  await browser.keyboard.down("Escape");
  await expect(screen.getByRole("dialog")).toBeVisible();
  // Playwright down on an already held key produces an auto-repeat keydown.
  await browser.keyboard.down("Escape");
  await expect(screen.getByRole("dialog")).toBeVisible();
  await browser.keyboard.up("Escape");
  await browser.keyboard.press("Escape");
  await expect(screen.getByRole("dialog")).toBeHidden();
  await screen.getByRole("button", "Pause and controls").tap();
  await screen.getByText("Keyboard and mouse controls", { exact: true }).tap();
  await expect(screen.getByText("1—5 Select a dental instrument", { exact: true })).toBeVisible();
});

test("room drags need a fresh touch after capture loss or a tab switch", async ({
  app,
  browser,
  screen,
}) => {
  const appointment = { ...initial(), started: true, progress: [0.5, 0] };
  await browser.addInitScript(
    (save) => {
      localStorage.setItem("little-smiles:clinic:v1", save);
    },
    JSON.stringify({ version: 1, sound: false, appointment }),
  );
  await app.open("/");
  await expect(screen.getByRole("button", "Approach the patient chair")).toBeVisible();

  const touch = (type: string, pointerId: number, clientX: number) =>
    browser.evaluate(
      (event) => {
        const canvas = document.querySelector("canvas");

        if (!canvas) {
          throw new Error("Missing room canvas");
        }

        return canvas.dispatchEvent(
          new PointerEvent(event.type, {
            bubbles: true,
            pointerType: "touch",
            pointerId: event.pointerId,
            clientX: event.clientX,
            clientY: 300,
            buttons: 1,
          }),
        );
      },
      { type, pointerId, clientX },
    );

  const yaw = () =>
    browser.evaluate<number>(`async () => {
      const { _roots } = await import('/node_modules/.vite/deps/@react-three_fiber.js');
      const { camera } = _roots.get(document.querySelector('canvas')).store.getState();
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return camera.rotation.y;
    }`);

  const start = await yaw();
  await touch("pointerdown", 2, 300);
  await touch("pointermove", 3, 500);
  expect(await yaw()).toBe(start);
  await touch("pointercancel", 3, 500);
  await touch("pointermove", 2, 350);
  const turned = await yaw();
  expect(turned).not.toBe(start);
  await touch("lostpointercapture", 2, 350);
  await touch("pointermove", 2, 400);
  expect(await yaw()).toBe(turned);

  await touch("pointerdown", 4, 400);
  await touch("pointermove", 4, 450);
  const beforeHide = await yaw();
  expect(beforeHide).not.toBe(turned);
  await browser.evaluate(() => {
    // Require the game to write the in-memory visit back on hide.
    localStorage.removeItem("little-smiles:clinic:v1");
    Object.defineProperty(document, "hidden", { configurable: true, value: true });

    return document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(screen.getByRole("dialog")).toBeVisible();
  await browser.evaluate(() => {
    Reflect.deleteProperty(document, "hidden");

    return document.dispatchEvent(new Event("visibilitychange"));
  });
  await browser.keyboard.press("Escape");
  await expect(screen.getByRole("dialog")).toBeHidden();
  await touch("pointermove", 4, 500);
  expect(await yaw()).toBe(beforeHide);
  await touch("pointerdown", 5, 500);
  await touch("pointermove", 5, 550);
  expect(await yaw()).not.toBe(beforeHide);
  const raw = await browser.evaluate(() => localStorage.getItem("little-smiles:clinic:v1"));
  expect(decodeSave(raw)?.appointment.progress).toEqual(appointment.progress);
});

test("a still clinic wakes for the movement pad and resumes after opposing inputs", async ({
  app,
  browser,
  screen,
}) => {
  await browser.setViewport({ width: 550, height: 900 });
  await app.open("/");
  await expect(screen.getByRole("button", "Approach the patient chair")).toBeVisible();

  const scene = () =>
    browser.evaluate<SceneActivity>(`async () => {
      const { _roots } = await import('/node_modules/.vite/deps/@react-three_fiber.js');
      const { internal, camera } = _roots.get(document.querySelector('canvas')).store.getState();
      return { pendingFrames: internal.frames, z: camera.position.z };
    }`);

  const settled = () =>
    expect
      .poll(async () => (await scene()).pendingFrames, { intervals: [50], timeout: 20_000 })
      .toBe(0);

  await settled();
  const start = (await scene()).z;
  await screen.getByRole("button", "Move forward").hover();
  await browser.mouse.down();

  try {
    await expect.poll(async () => (await scene()).z, { timeout: 20_000 }).toBeLessThan(start);

    await browser.keyboard.down("s");
    await settled();
    const stopped = (await scene()).z;
    await browser.keyboard.up("s");
    await expect.poll(async () => (await scene()).z, { timeout: 20_000 }).toBeLessThan(stopped);

    await browser.keyboard.down("s");
    await settled();
    const stoppedAgain = (await scene()).z;
    await browser.mouse.up();
    await expect
      .poll(async () => (await scene()).z, { timeout: 20_000 })
      .toBeGreaterThan(stoppedAgain);
  } finally {
    await browser.keyboard.up("s");
    await browser.mouse.up();
  }

  await settled();
});
