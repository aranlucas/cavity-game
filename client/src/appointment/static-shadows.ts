import { useThree } from "@react-three/fiber";
import { useCallback, useEffect, useLayoutEffect } from "react";
import type * as THREE from "three";

function useRedrawShadows() {
  const get = useThree((state) => state.get);

  return useCallback(() => {
    const { gl, invalidate } = get();
    gl.shadowMap.needsUpdate = true;
    invalidate();
  }, [get]);
}

/** The shadow map is drawn only on request. Redraw it when a caster arrives, changes or leaves. */
export function useShadowCaster(caster: THREE.Object3D) {
  const redraw = useRedrawShadows();

  useLayoutEffect(() => {
    redraw();

    return redraw;
  }, [caster, redraw]);
}

/** A restored WebGL context has an empty shadow map and, on a still scene, no pending frame. */
export function ContextRecovery() {
  const canvas = useThree((state) => state.gl.domElement);
  const redraw = useRedrawShadows();

  useEffect(() => {
    canvas.addEventListener("webglcontextrestored", redraw);

    return () => canvas.removeEventListener("webglcontextrestored", redraw);
  }, [canvas, redraw]);

  return null;
}
