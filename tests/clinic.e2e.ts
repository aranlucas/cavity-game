import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import { initial, steps } from "../client/src/appointment/rules";
import { decodeSave } from "../client/src/appointment/save";

type Stage = [instrument: string, current: string, next: string];

test("treat a visit, bank a sticker, meet Leo and restore the saved visit", async ({
  app,
  browser,
  screen,
}) => {
  // The movement pad is visible at the supported narrow-screen breakpoint.
  await browser.setViewport({ width: 550, height: 900 });
  await app.open("/");
  await expect(screen.getByRole("button", "Approach the patient chair")).toBeVisible();
  // Strafe toward the aisle, then use the movement pad until the chair is in reach.
  await browser.keyboard.down("d");

  try {
    await expect
      .poll(
        () =>
          browser.evaluate<number>(`async () => {
            const { _roots } = await import('/node_modules/.vite/deps/@react-three_fiber.js');
            return _roots.get(document.querySelector('canvas')).store.getState().camera.position.x;
          }`),
        { intervals: [50], timeout: 20_000 },
      )
      .toBeGreaterThan(3);
  } finally {
    await browser.keyboard.up("d");
  }

  const entry = screen.getByRole("button", /Begin treatment/);
  await screen.getByRole("button", "Move forward").hover();
  await browser.mouse.down();

  try {
    await expect(entry).toBeEnabled({ timeout: 180_000 });
  } finally {
    await browser.mouse.up();
  }

  await entry.tap();
  await browser.keyboard.press("3");
  await screen.getByRole("button", "Switch to Mirror", { exact: true }).tap();
  await expect(screen.getByText(/Hold spot 1 or 2 to inspect/)).toBeVisible();
  await browser.setViewport({ width: 960, height: 720 });

  const stages: Stage[] = [
    ["Dental mirror", "Look closely", "A fresh start"],
    ["Polisher", "A fresh start", "Gentle little passes"],
    ["Precision bur", "Gentle little passes", "Make it whole"],
    ["Composite", "Make it whole", "The finishing glow"],
    ["Curing light", "The finishing glow", "One happier smile."],
  ];

  const treatStage = async ([instrument, current, next]: Stage) => {
    await expect(screen.getByRole("heading", current)).toBeVisible();
    await screen.getByRole("button", instrument, { exact: true }).tap();
    const first = screen.getByRole("button", "Treat spot 1");
    await first.focus();
    await browser.keyboard.down("Space");

    try {
      await expect(first).toBeDisabled({ timeout: 120_000 });
    } finally {
      await browser.keyboard.up("Space");
    }

    if (instrument === "Dental mirror") {
      await screen.getByRole("button", "Curing light", { exact: true }).tap();
      await screen.getByRole("button", "Switch to Dental mirror", { exact: true }).tap();
      await expect(first).toBeDisabled();
      await expect(screen.getByText(/Hold spot 2 to inspect/)).toBeVisible();
    }

    const second = screen.getByRole("button", "Treat spot 2");
    await second.focus();
    await browser.keyboard.down("Space");

    try {
      await expect(screen.getByRole("heading", next)).toBeVisible({ timeout: 120_000 });
    } finally {
      await browser.keyboard.up("Space");
    }
  };

  for (const stage of stages) {
    // oxlint-disable-next-line no-await-in-loop -- each stage unlocks the next one
    await treatStage(stage);
  }

  await expect(screen.getByText("Mia earned the Cosmic explorer sticker.")).toBeVisible();
  await screen.getByRole("button", /Meet your next patient/).tap();
  await expect(screen.getByRole("heading", /^Leo/, { level: 1 })).toBeVisible();
  await screen.getByRole("button", "Pause and controls").tap();
  await screen.getByRole("button", "Sound on").tap();
  await expect
    .poll(async () => {
      const raw = await browser.evaluate(() => localStorage.getItem("little-smiles:clinic:v1"));
      const saved = decodeSave(raw);

      return (
        saved && {
          patient: saved.appointment.patient,
          stickers: saved.appointment.stickers,
          sound: saved.sound,
        }
      );
    })
    .toEqual({ patient: 1, stickers: [0], sound: false });
  await browser.reload();
  await expect(screen.getByRole("heading", /^Leo/, { level: 1 })).toBeVisible();
  await screen.getByRole("button", "Pause and controls").tap();
  await expect(screen.getByRole("button", "Sound off")).toBeVisible();
  await screen.getByText("Clinic day & sticker collection", { exact: true }).tap();
  await screen.getByRole("button", "Start new day", { exact: true }).tap();
  await expect(screen.getByRole("heading", /^Mia/, { level: 1 })).toBeVisible();
  await expect(screen.getByText("Day 2", { exact: true })).toBeVisible();
});

test("corrupt saves and denied writes leave the menu usable and report unsaved progress", async ({
  app,
  browser,
  screen,
}) => {
  await browser.addInitScript(() => {
    if (location.origin !== "http://127.0.0.1:5173") {
      return;
    }

    localStorage.setItem("little-smiles:clinic:v1", "{broken");
    Storage.prototype.setItem = () => {
      throw new DOMException("Test quota", "QuotaExceededError");
    };
  });
  await app.open("/");
  await expect(screen.getByRole("heading", /^Mia/, { level: 1 })).toBeVisible();
  await screen.getByRole("button", "Pause and controls").tap();
  await expect(
    screen.getByText("Saving is unavailable in this browser", { exact: false }),
  ).toBeVisible();
  await screen.getByRole("button", "Sound on").tap();
  await expect(screen.getByRole("button", "Sound off")).toBeVisible();
  await screen.getByRole("button", "Back to the clinic", { exact: false }).tap();
  await expect(screen.getByRole("dialog")).toBeHidden();
});

test("restored final reward keeps room controls inactive until the next day", async ({
  app,
  browser,
  screen,
}) => {
  await browser.addInitScript(
    (save) => {
      if (
        location.origin === "http://127.0.0.1:5173" &&
        !localStorage.getItem("little-smiles:clinic:v1")
      ) {
        localStorage.setItem("little-smiles:clinic:v1", save);
      }
    },
    JSON.stringify({
      version: 1,
      sound: false,
      appointment: {
        ...initial(2),
        started: true,
        step: steps.length,
        stickers: [0, 1, 2],
        score: 1200,
        dayScore: 3300,
      },
    }),
  );
  await app.open("/");
  const replay = screen.getByRole("button", /Start a new clinic day/);
  await expect(replay).toBeVisible();
  await expect(screen.getByText("Return to the patient chair to continue treatment.")).toBeHidden();
  await browser.setViewport({ width: 550, height: 900 });
  await expect(screen.getByRole("group", "Movement controls")).toBeHidden();
  await replay.focus();
  await browser.keyboard.down("Enter");
  await browser.keyboard.down("Enter");
  await browser.keyboard.up("Enter");
  await expect(screen.getByRole("group", "Movement controls")).toBeVisible();
  await expect(screen.getByText("Mia is waiting for you.")).toBeVisible();
  await expect(screen.getByText("Day 2", { exact: true })).toBeVisible();
  await expect(screen.getByText("0 care points", { exact: true })).toBeVisible();
  await expect(replay).toBeHidden();
  await expect
    .poll(async () => {
      const raw = await browser.evaluate(() => localStorage.getItem("little-smiles:clinic:v1"));

      return decodeSave(raw)?.appointment;
    })
    .toEqual({ ...initial(), day: 2, stickers: [0, 1, 2] });
});
