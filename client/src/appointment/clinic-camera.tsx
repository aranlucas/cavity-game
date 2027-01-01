import { useEffect, useEffectEvent, useRef, type MutableRefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { walk } from "./navigation";
import { STATION, idlePad, type MovementPad, type ViewMode } from "./clinic-state";

export function ClinicCamera({ mode, paused, pad, resetKey, onNear, onEnter }: ClinicCameraProps) {
  const { camera, gl, invalidate } = useThree();
  const enterTreatment = useEffectEvent(onEnter);
  const keys = useRef(new Set<string>());
  const look = useRef({ yaw: 0, pitch: -0.07 });
  const near = useRef(false);
  const walking = useRef(false);
  useEffect(() => {
    if (mode !== "room") {
      return;
    }

    camera.position.set(2.7, 1.95, 3.8);
    look.current.yaw = 0.44;
    look.current.pitch = -0.16;
    camera.rotation.set(look.current.pitch, look.current.yaw, 0, "YXZ");
    invalidate();
  }, [mode, resetKey, camera, invalidate]);
  useEffect(() => {
    let drag: CameraDrag | null = null;

    const clear = () => {
      keys.current.clear();
      drag = null;
      Object.assign(pad.current, idlePad());
    };

    clear();

    if (mode !== "room" || paused) {
      return;
    }

    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("dialog, input")) {
        return;
      }

      // Leave shortcuts such as Ctrl+S or Cmd+D to the browser.
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      if (
        [
          "KeyW",
          "KeyA",
          "KeyS",
          "KeyD",
          "ArrowUp",
          "ArrowDown",
          "ArrowLeft",
          "ArrowRight",
        ].includes(e.code)
      ) {
        e.preventDefault();
        keys.current.add(e.code);
        invalidate();
      }

      if (e.code === "KeyE" && near.current && !e.repeat) {
        enterTreatment();
      }
    };

    const up = (e: KeyboardEvent) => {
      // macOS sends no keyup for a key released while Command is down.
      if (e.key === "Meta") {
        keys.current.clear();
        invalidate();
      }

      // Opposing inputs can stop the frame loop while both are held.
      if (keys.current.delete(e.code)) {
        invalidate();
      }
    };

    const pointerDown = (e: PointerEvent) => {
      if (e.button !== 0 || drag) {
        return;
      }

      drag = { pointerId: e.pointerId, x: e.clientX, y: e.clientY };
    };

    const pointerMove = (e: PointerEvent) => {
      const l = look.current;

      if (drag?.pointerId !== e.pointerId) {
        return;
      }

      l.yaw -= (e.clientX - drag.x) * 0.003;
      l.pitch = THREE.MathUtils.clamp(l.pitch - (e.clientY - drag.y) * 0.003, -0.8, 0.65);
      drag.x = e.clientX;
      drag.y = e.clientY;
      invalidate();
    };

    const release = (e: PointerEvent) => {
      if (drag?.pointerId === e.pointerId) {
        drag = null;
      }
    };

    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    gl.domElement.addEventListener("pointerdown", pointerDown);
    gl.domElement.addEventListener("lostpointercapture", release);
    window.addEventListener("pointermove", pointerMove);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);

    return () => {
      clear();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
      gl.domElement.removeEventListener("pointerdown", pointerDown);
      gl.domElement.removeEventListener("lostpointercapture", release);
      window.removeEventListener("pointermove", pointerMove);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
    };
  }, [mode, paused, pad, gl, invalidate]);
  useFrame((_, dt) => {
    if (mode !== "room" || paused) {
      walking.current = false;

      return;
    }

    const k = keys.current;
    const l = look.current;
    const p = pad.current;

    const f =
      Number(k.has("KeyW") || k.has("ArrowUp") || p.forward) -
      Number(k.has("KeyS") || k.has("ArrowDown") || p.back);

    const r =
      Number(k.has("KeyD") || k.has("ArrowRight") || p.right) -
      Number(k.has("KeyA") || k.has("ArrowLeft") || p.left);

    // Frames stop while nothing moves, so the first step's delta covers the rest before it.
    const step = walking.current ? dt : 0;
    walking.current = f !== 0 || r !== 0;

    if (walking.current) {
      invalidate();
    }

    const next = walk(camera.position.x, camera.position.z, l.yaw, f, r, step);
    camera.position.set(next.x, camera.position.y, next.z);
    camera.rotation.set(l.pitch, l.yaw, 0);
    const close = Math.hypot(camera.position.x - STATION.x, camera.position.z - STATION.z) < 2.4;

    if (close !== near.current) {
      near.current = close;
      onNear(close);
    }
  });

  return null;
}

type CameraDrag = { pointerId: number; x: number; y: number };

type ClinicCameraProps = {
  mode: ViewMode;
  paused: boolean;
  pad: MutableRefObject<MovementPad>;
  resetKey: number;
  onNear: (v: boolean) => void;
  onEnter: () => void;
};
