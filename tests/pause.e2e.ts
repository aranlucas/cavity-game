import { test } from "@e2e-dev/web";
import { expect } from "e2e";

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
