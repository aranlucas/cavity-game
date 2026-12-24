import { Canvas, invalidate, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Bvh, Environment, Html, OrbitControls, useGLTF } from "@react-three/drei";
import {
  Component,
  Suspense,
  memo,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
  type CSSProperties,
  type MutableRefObject,
} from "react";
import * as THREE from "three";
import {
  getPatient,
  patients,
  steps,
  canTreat,
  treating,
  type Appointment,
  type Tool,
} from "./rules";
import { ClinicRoom } from "./clinic";
import { ClinicCamera } from "./clinic-camera";
import { STATION, type MovementPad, type ViewMode } from "./clinic-state";
import { surfaceState } from "./surface";
import { TreatmentParticles } from "./treatment-particles";
import { Model } from "./model";
import { isMesh } from "./meshes";
import { setControlsTarget } from "./camera-controls";
import { ContextRecovery } from "./static-shadows";

const MOUTH_SCALE = 0.045;

// Headless Chromium uses CPU rendering. The browser suite exercises the scene and
// its inputs at a smaller drawing-buffer size, including the first frame.
const browserTest = import.meta.env.DEV && import.meta.env.MODE === "e2e";

// Only the instrument moves, so the shadow map is redrawn on request (see static-shadows.ts).
const shadows = browserTest ? false : { autoUpdate: false, type: THREE.PCFShadowMap };

function Mouth({ state, onLoaded }: MouthProps) {
  const { scene } = useGLTF("/models/treatment-mouth.glb");

  const { copy, originalScales } = useMemo(() => {
    const c = scene.clone(true);
    c.traverse((o) => {
      if (isMesh(o) && o.name.startsWith("filling_")) {
        o.material = Array.isArray(o.material)
          ? o.material.map((m) => m.clone())
          : o.material.clone();
      }
    });

    return { copy: c, originalScales: new WeakMap<THREE.Object3D, THREE.Vector3>() };
  }, [scene]);

  useEffect(
    () => () =>
      copy.traverse((o) => {
        if (isMesh(o) && o.name.startsWith("filling_")) {
          for (const material of Array.isArray(o.material) ? o.material : [o.material]) {
            material.dispose();
          }
        }
      }),
    [copy],
  );
  useEffect(() => {
    onLoaded();
  }, [copy, onLoaded]);
  useEffect(() => {
    copy.traverse((o) => {
      if (!isMesh(o)) {
        return;
      }

      o.receiveShadow = true;
      const match = /^(plaque|decay|filling)_(\d)/.exec(o.name);

      if (!match) {
        return;
      }

      const spot = Number(match[2]);
      const index = getPatient(state.patient).spots.indexOf(spot);
      const visual = surfaceState(state.step, state.progress[index] ?? 0, index >= 0);
      const layer = match[1];

      if (layer !== "plaque" && layer !== "decay" && layer !== "filling") {
        return;
      }

      const amount = visual[layer];
      o.visible = amount > 0.001;

      const originalScale = originalScales.get(o) ?? o.scale.clone();

      originalScales.set(o, originalScale);
      o.scale.copy(originalScale);

      // The authoring origins are the centers of each local repair insert.
      if (match[1] === "filling") {
        o.scale.multiplyScalar(0.65 + 0.35 * amount);

        for (const material of Array.isArray(o.material) ? o.material : [o.material]) {
          if (material instanceof THREE.MeshStandardMaterial) {
            material.color.set(visual.cured ? "#f2ebd3" : "#d8d6bc");
            material.roughness = visual.cured ? 0.22 : 0.6;
          }
        }
      } else {
        o.scale.multiplyScalar(Math.max(0.001, Math.sqrt(amount)));
      }
    });
    invalidate();
  }, [copy, originalScales, state.step, state.progress, state.patient]);

  return <primitive object={copy} />;
}

function Instrument({ tool, position, working }: InstrumentProps) {
  const group = useRef<THREE.Group>(null);

  // Draw the resting pose after the vibration stops.
  useEffect(() => invalidate(), [working]);
  useFrame(({ clock, gl, invalidate: requestFrame }, dt) => {
    if (!group.current) {
      return;
    }

    const moving = group.current.position.distanceToSquared(position.current) > 1e-6;

    if (moving) {
      // Frames stop at rest, so the first delta of a move can be arbitrarily long.
      group.current.position.lerp(position.current, 1 - Math.exp(-Math.min(dt, 0.05) * 22));
      gl.shadowMap.needsUpdate = true;
    }

    if (moving || working) {
      requestFrame();
    }

    group.current.rotation.z =
      -0.65 + (working && tool !== "curing" ? Math.sin(clock.elapsedTime * 60) * 0.018 : 0);
  });

  return (
    <group ref={group} position={[3, 3, 1]} rotation={[0.3, 0, -0.65]}>
      <group position={[-0.18, 0.14, 0]}>
        <Model url={`/models/${tool}.glb`} />
      </group>
      {working && tool === "curing" && (
        <pointLight color="#328fff" intensity={0.025} distance={6} decay={2} />
      )}
    </group>
  );
}

class AssetBoundary extends Component<AssetBoundaryProps, AssetBoundaryState> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="asset-error">
        The 3D view couldn’t load.{" "}
        <button type="button" onClick={() => location.reload()}>
          Reload assets
        </button>
      </div>
    ) : (
      this.props.children
    );
  }
}

function CameraReset({ resetKey, mode }: CameraResetProps) {
  const { camera, controls, size } = useThree();
  useEffect(() => {
    if (mode !== "treatment") {
      return;
    }

    const fit = Math.max(1, 0.95 / (size.width / size.height));
    camera.position.set(STATION.x, STATION.y + 0.32 * fit, STATION.z + 0.18 * fit);
    camera.lookAt(STATION.x, STATION.y + 0.015, STATION.z);

    setControlsTarget(controls, STATION.x, STATION.y + 0.015, STATION.z);
    invalidate();
  }, [resetKey, mode, camera, controls, size.width, size.height]);

  return null;
}

function BrowserTestFrames() {
  const nextDrawAt = useRef(0);

  // The clinic still updates on every animation frame. Give the software rasterizer
  // fewer frames so it leaves CPU time for input, movement and treatment timers.
  useFrame(({ gl, scene, camera }) => {
    if (performance.now() >= nextDrawAt.current) {
      gl.render(scene, camera);
      nextDrawAt.current = performance.now() + 1_000;
    } else {
      // Keep the loop alive until the latest change has been drawn.
      invalidate();
    }
  }, 1);

  return null;
}

// Environment redraws its cube map whenever its children change identity, so keep them
// out of the scene that re-renders on every treatment tick.
const StudioLight = memo(function StudioLight() {
  return (
    <Environment resolution={128}>
      <mesh scale={10}>
        <sphereGeometry />
        <meshBasicMaterial color="#a2aaa4" side={THREE.BackSide} />
      </mesh>
      <mesh position={[-3, 4, 2]}>
        <planeGeometry args={[3, 6]} />
        <meshBasicMaterial color="white" />
      </mesh>
    </Environment>
  );
});

export function TreatmentScene({
  state,
  paused,
  tool,
  active,
  working,
  onTarget,
  onHold,
  onReady,
  resetKey,
  mode,
  pad,
  onNear,
  onEnter,
}: TreatmentSceneProps) {
  return (
    <AssetBoundary>
      <Canvas
        frameloop="demand"
        shadows={shadows}
        dpr={browserTest ? 0.25 : [1, 1.75]}
        gl={browserTest ? { antialias: false } : undefined}
        camera={{ position: [2.7, 1.95, 3.8], fov: 50, near: 0.005, far: 40 }}
        onPointerMissed={() => {
          onTarget(null);
          onHold(false);
        }}
      >
        {browserTest ? <BrowserTestFrames /> : null}
        <ContextRecovery />
        <color attach="background" args={["#c9cdbb"]} />
        <fog attach="fog" args={["#c9cdbb", 12, 30]} />
        <ambientLight intensity={0.42} />
        <hemisphereLight args={["#f8f4e7", "#6c8276", 0.75]} />
        <directionalLight
          position={[3, 7, -1]}
          intensity={1.5}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-normalBias={0.004}
          shadow-camera-left={-6}
          shadow-camera-right={6}
          shadow-camera-top={6}
          shadow-camera-bottom={-6}
        />
        <directionalLight position={[-3, 3, 2]} intensity={0.35} />
        <Suspense
          fallback={
            <Html center>
              <div className="loading">Preparing the dental studio…</div>
            </Html>
          }
        >
          <StudioLight />
          <ClinicRoom patient={state.patient} mode={mode} onEnter={onEnter} />
          {/* Original scanned teaching cast remains on the cabinet, apart from the patient's mouth. */}
          <group position={[-4.3, 1.13, -1.65]} scale={0.085}>
            <Model url="/models/dental-arch.glb" />
          </group>
          <TreatmentMouth
            state={state}
            paused={paused}
            tool={tool}
            active={active}
            working={working}
            onTarget={onTarget}
            onHold={onHold}
            onReady={onReady}
            mode={mode}
          />
        </Suspense>
        <ClinicCamera
          mode={mode}
          paused={paused}
          pad={pad}
          resetKey={resetKey}
          onNear={onNear}
          onEnter={onEnter}
        />
        <CameraReset resetKey={resetKey} mode={mode} />
        {mode === "treatment" && (
          <OrbitControls
            makeDefault
            target={[STATION.x, STATION.y + 0.015, STATION.z]}
            enablePan={false}
            minDistance={0.24}
            maxDistance={0.85}
            minPolarAngle={0.1}
            maxPolarAngle={1.05}
            minAzimuthAngle={-0.7}
            maxAzimuthAngle={0.7}
            enabled={!paused}
            enableRotate={active === null && !working}
            mouseButtons={{
              LEFT: THREE.MOUSE.ROTATE,
              MIDDLE: THREE.MOUSE.DOLLY,
              RIGHT: THREE.MOUSE.ROTATE,
            }}
          />
        )}
      </Canvas>
    </AssetBoundary>
  );
}

function TreatmentMouth({
  state,
  paused,
  tool,
  active,
  working,
  onTarget,
  onHold,
  onReady,
  mode,
}: Pick<
  TreatmentSceneProps,
  "state" | "paused" | "tool" | "active" | "working" | "onTarget" | "onHold" | "onReady" | "mode"
>) {
  const { scene } = useGLTF("/models/treatment-mouth.glb");

  const locations = useMemo(() => {
    scene.updateMatrixWorld(true);

    return new Map(
      patients
        .flatMap((patient) => patient.spots)
        .map((spot) => {
          const node = scene.getObjectByName(`plaque_${spot}`);

          if (!node) {
            throw new Error(`Missing treatment target: plaque_${spot}`);
          }

          return [spot, scene.worldToLocal(node.getWorldPosition(new THREE.Vector3()))] as const;
        }),
    );
  }, [scene]);

  function locationAt(spot: number) {
    const location = locations.get(spot);

    if (!location) {
      throw new RangeError(`Unknown treatment spot: ${spot}`);
    }

    return location;
  }

  const cursor = useRef(useMemo(() => new THREE.Vector3(3, 3, 1), []));
  const local = useMemo(() => new THREE.Vector3(), []);
  const patient = getPatient(state.patient);
  const session = mode === "treatment" && treating(state, paused);
  const effective = canTreat(state, tool, working ? active : null, paused);

  function aim(e: ThreeEvent<PointerEvent>) {
    // A ray can cross enamel, cavity inserts and tongue. Only the nearest surface owns this gesture.
    e.stopPropagation();
    local.copy(e.point).sub(STATION).divideScalar(MOUTH_SCALE);
    cursor.current.copy(local);
    cursor.current.y += 0.06;
    invalidate();

    if (!session) {
      return;
    }

    let nearest: number | null = null;
    let distance = 0.52;

    for (const [i, spot] of patient.spots.entries()) {
      const d = locationAt(spot).distanceTo(local);

      if (d < distance && (state.progress[i] ?? 1) < 1) {
        nearest = i;
        distance = d;
      }
    }

    onTarget(nearest);

    if (nearest === null) {
      onHold(false);
    }
  }

  function aimSpot(index: number, spot: number) {
    onTarget(index);
    cursor.current.copy(locationAt(spot));
    cursor.current.y += 0.05;
    invalidate();
  }

  return (
    <group position={STATION} scale={MOUTH_SCALE}>
      <group
        onPointerMove={aim}
        onPointerLeave={() => {
          onHold(false);
          onTarget(null);
        }}
        onPointerDown={(e) => {
          e.stopPropagation();

          if (session) {
            aim(e);
            onHold(true);
          }
        }}
        onPointerUp={() => onHold(false)}
      >
        <Bvh firstHitOnly>
          <Mouth state={state} onLoaded={onReady} />
        </Bvh>
      </group>
      {mode === "treatment" &&
        state.step < steps.length &&
        patient.spots.map((spot, i) => {
          const p = state.progress[i] ?? 0;
          const done = p >= 1;

          const progressStyle: CSSProperties & ProgressStyleProperties = {
            "--progress": `${p * 100}%`,
          };

          return (
            <group key={spot} position={locationAt(spot)}>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]} raycast={() => null}>
                <ringGeometry args={[0.29, 0.315, 40]} />
                <meshBasicMaterial
                  color={done ? "#93ca96" : active === i ? "#fff2b1" : "#d4be7f"}
                  transparent
                  opacity={active === i ? 0.95 : 0.55}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>
              <Html
                center
                position={[
                  locationAt(spot).x < 0 ? -0.67 : 0.67,
                  0.3,
                  locationAt(spot).z < 0 ? -0.14 : 0.14,
                ]}
                zIndexRange={[20, 10]}
              >
                <button
                  type="button"
                  aria-label={`Treat spot ${i + 1}`}
                  className={`spot ${done ? "done" : ""} ${active === i ? "active" : ""}`}
                  style={progressStyle}
                  disabled={!session || done}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    aimSpot(i, spot);
                    onHold(true);
                  }}
                  onPointerUp={() => onHold(false)}
                  onPointerCancel={() => onHold(false)}
                  onLostPointerCapture={() => onHold(false)}
                  onPointerEnter={() => aimSpot(i, spot)}
                  onPointerLeave={() => {
                    onTarget(null);
                    onHold(false);
                  }}
                  onKeyDown={(e) => {
                    if ((e.key === " " || e.key === "Enter") && !e.repeat) {
                      e.preventDefault();
                      aimSpot(i, spot);
                      onHold(true);
                    }
                  }}
                  onKeyUp={() => onHold(false)}
                  onBlur={() => {
                    onHold(false);
                    onTarget(null);
                  }}
                >
                  {done ? "✓" : i + 1}
                </button>
              </Html>
              {active === i && <TreatmentParticles tool={tool} working={effective} />}
            </group>
          );
        })}
      {session && (
        <Suspense fallback={null}>
          <Instrument tool={tool} position={cursor} working={effective} />
        </Suspense>
      )}
    </group>
  );
}

for (const name of ["chair", "equipment", "patient", "dental-arch", "treatment-mouth"]) {
  useGLTF.preload(`/models/${name}.glb`);
}

type MouthProps = { state: Appointment; onLoaded: () => void };

type InstrumentProps = {
  tool: Tool;
  position: MutableRefObject<THREE.Vector3>;
  working: boolean;
};

type AssetBoundaryProps = { children: ReactNode };

type AssetBoundaryState = { failed: boolean };

type CameraResetProps = { resetKey: number; mode: ViewMode };

type TreatmentSceneProps = {
  state: Appointment;
  paused: boolean;
  tool: Tool;
  active: number | null;
  working: boolean;
  onTarget: (target: number | null) => void;
  onHold: (value: boolean) => void;
  onReady: () => void;
  resetKey: number;
  mode: ViewMode;
  pad: MutableRefObject<MovementPad>;
  onNear: (v: boolean) => void;
  onEnter: () => void;
};

type ProgressStyleProperties = { "--progress": string };
