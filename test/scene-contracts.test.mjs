import assert from "node:assert/strict";
import { test } from "vitest";
import { Controls, EventDispatcher, PerspectiveCamera, Vector3 } from "three";
import { setControlsTarget } from "@/appointment/camera-controls.ts";

class OrbitFixture extends Controls {
  target = new Vector3();
  updates = 0;

  update() {
    this.updates += 1;
  }
}

test("camera reset keeps the controls receiver and updates the original target", () => {
  const controls = new OrbitFixture(new PerspectiveCamera());
  const originalTarget = controls.target;

  setControlsTarget(controls, 0, 1.807, -1.755);
  assert.equal(controls.target, originalTarget);
  assert.deepEqual(controls.target.toArray(), [0, 1.807, -1.755]);
  assert.equal(controls.updates, 1);
  assert.doesNotThrow(() => setControlsTarget(null, 0, 0, 0));
  assert.doesNotThrow(() => setControlsTarget(new EventDispatcher(), 0, 0, 0));
});
