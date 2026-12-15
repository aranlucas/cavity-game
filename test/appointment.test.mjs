import { test } from "vitest";
import assert from "node:assert/strict";
import { advance, canTreat, initial, steps, treating } from "@/appointment/rules.ts";

/**
 * @param {import("@/appointment/rules.ts").Appointment} s
 * @param {import("@/appointment/rules.ts").Tool} tool
 * @param {number | null} target
 */
const tick = (s, tool, target = 0, n = 1) => {
  for (let i = 0; i < n; i++) {
    s = advance(s, { type: "tick", dt: 0.05, target, tool });
  }

  return s;
};

test("not started, paused, wrong tool and invalid targets cannot advance treatment", () => {
  let s = initial();
  assert.deepEqual(tick(s, "mirror", 0, 30), s);
  s = advance(s, { type: "start" });
  assert.equal(tick(s, "curing", 0, 30).progress[0], 0);
  assert.equal(tick(s, "mirror", 99, 30).progress[0], 0);
  s = advance(s, { type: "pause" });
  assert.deepEqual(tick(s, "mirror", 0, 30), s);
});

test("bur overheats, locks treatment, and recovers after release", () => {
  let s = { ...initial(), started: true, step: 2 };
  s = tick(s, "excavator", 0, 50);
  assert.equal(s.cooldown, true);
  const p = s.progress[0];
  s = tick(s, "excavator", 0, 5);
  assert.equal(s.progress[0], p);
  s = tick(s, "excavator", null, 50);
  assert.equal(s.cooldown, false);
  assert.equal(s.heat, 0);
});

test("idle treatment ticks keep the same state once heat and comfort settle", () => {
  // useReducer re-renders the clinic unless the reducer returns the identical state object.
  const settled = { ...initial(), started: true };
  assert.equal(tick(settled, "mirror", null), settled);
  assert.equal(tick(settled, "curing", 0), settled);

  const cooling = { ...settled, heat: 40, comfort: 90 };
  const cooled = tick(cooling, "mirror", null);
  assert.notEqual(cooled, cooling);
  assert.ok(cooled.heat < cooling.heat);
  assert.equal(cooled.progress, cooling.progress);

  const rested = tick(cooling, "mirror", null, 400);
  assert.equal(rested.heat, 0);
  assert.equal(rested.comfort, 100);
  assert.equal(tick(rested, "mirror", null), rested);
});

test("breathing restores comfort and clears heat without changing treatment progress", () => {
  let s = { ...initial(), started: true, comfort: 30, heat: 85 };
  const p = [...s.progress];
  s = advance(s, { type: "breathe" });
  assert.equal(s.comfort, 55);
  assert.equal(s.heat, 0);
  assert.deepEqual(s.progress, p);
});

test("treating and canTreat are the single live-work gates", () => {
  const s = { ...initial(), started: true };
  assert.equal(treating(s), true);
  assert.equal(treating(s, true), false);
  assert.equal(treating({ ...s, paused: true }), false);
  assert.equal(treating({ ...s, step: steps.length }), false);
  assert.equal(canTreat(s, "mirror", 0), true);
  assert.equal(canTreat(s, "curing", 0), false);
  assert.equal(canTreat(s, "mirror", null), false);
  assert.equal(canTreat(s, "mirror", 99), false);
  assert.equal(canTreat({ ...s, cooldown: true }, "mirror", 0), false);
  assert.equal(canTreat({ ...s, recovering: true }, "mirror", 0), false);
  assert.equal(canTreat({ ...s, comfort: 15 }, "mirror", 0), false);
  assert.equal(canTreat(s, "mirror", 0, true), false);
  assert.equal(canTreat({ ...s, progress: [1, 1] }, "mirror", 0), false);
});
