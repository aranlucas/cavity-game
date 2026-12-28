import type { MutableRefObject } from "react";
import { invalidate } from "@react-three/fiber";
import { PauseMenu, VisitReward, type PauseMenuProps } from "./visit-overlays";
import { type MovementPad, type MoveDir, type ViewMode } from "./clinic-state";
import { getPatient, getStep, patients, steps, tools, type Tool } from "./rules";

const labels = {
  mirror: "Dental mirror",
  polisher: "Polisher",
  excavator: "Precision bur",
  composite: "Composite",
  curing: "Curing light",
} satisfies Record<Tool, string>;

const compactLabels = {
  mirror: "Mirror",
  polisher: "Polish",
  excavator: "Repair",
  composite: "Fill",
  curing: "Cure",
} satisfies Record<Tool, string>;

const padOrder: MoveDir[] = ["forward", "left", "back", "right"];
const spotList = new Intl.ListFormat("en", { type: "disjunction" });

function ToolLabel({ tool }: ToolLabelProps) {
  return (
    <>
      <span className="full-label">{labels[tool]}</span>
      <span className="compact-label">{compactLabels[tool]}</span>
    </>
  );
}

function ToolIcon({ index }: ToolIconProps) {
  return (
    <svg
      viewBox="0 0 52 52"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M14 44 31 17" strokeWidth="5" />
      <path d="m29 18 5-8" />
      {index === 0 ? (
        <ellipse cx="37" cy="8" rx="7" ry="5" transform="rotate(-30 37 8)" />
      ) : index === 1 ? (
        <path d="m30 8 10 6 4-7-10-6z" />
      ) : index === 2 ? (
        <path d="m34 10 7 1 4-6" />
      ) : index === 3 ? (
        <path d="m34 10 7 1 3 5" />
      ) : (
        <>
          <path d="m34 10 7 1 3 5" />
          <path d="m40 23 1 4m6-6 3 3m-13-1-2 3" stroke="#65a7e6" />
        </>
      )}
      <path d="m17 36 4 3m0-10 4 3" stroke="#d6e4dc" />
    </svg>
  );
}

function TreatmentHud({
  state,
  tool,
  onTool,
  onResetCamera,
}: Pick<ClinicHudProps, "state" | "tool" | "onTool" | "onResetCamera">) {
  const patient = getPatient(state.patient);
  const step = getStep(state.step);
  const resting = state.recovering || state.comfort <= 15;
  const needsTool = !resting && !state.cooldown && tool !== step.tool;
  const remaining = state.progress.flatMap((progress, i) => (progress < 1 ? [String(i + 1)] : []));

  const progress = Math.round(
    ((state.step + state.progress.reduce((a, b) => a + b, 0) / state.progress.length) /
      steps.length) *
      100,
  );

  return (
    <>
      <section className="objective-hud" aria-live="polite">
        <span className="eyebrow">
          {String(state.step + 1).padStart(2, "0")} / {String(steps.length).padStart(2, "0")} ·{" "}
          {step.verb.toUpperCase()}
        </span>
        <h2>{step.title}</h2>
        <div className="stage-dots">
          {steps.map((s, i) => (
            <span title={s.verb} key={s.verb} className={i <= state.step ? "lit" : ""} />
          ))}
        </div>
      </section>
      <button
        type="button"
        className="camera-reset"
        onClick={onResetCamera}
        aria-label="Reset treatment camera"
      >
        ↺
      </button>
      {step.tool === "excavator" && (
        <div className={`heat-hud ${state.heat > 75 ? "hot" : ""}`}>
          <span>{state.cooldown ? "Cooling down…" : "Instrument heat"}</span>
          <div className="meter">
            <i style={{ width: `${state.heat}%` }} />
          </div>
        </div>
      )}
      <div className="treatment-hint" role="status">
        {needsTool ? (
          <button type="button" className="primary" onClick={() => onTool(step.tool)}>
            <kbd aria-hidden="true">{tools.indexOf(step.tool) + 1}</kbd>
            Switch to <ToolLabel tool={step.tool} />
          </button>
        ) : (
          <span>
            {resting
              ? `Tools are resting. Reassure ${patient.name} to restore comfort.`
              : state.cooldown
                ? "Release and let the bur cool."
                : step.hint(spotList.format(remaining))}
          </span>
        )}
      </div>
      <nav className="toolbelt" aria-label="Dental instruments">
        {tools.map((t, i) => (
          <button
            type="button"
            key={t}
            className={`tool ${tool === t ? "selected" : ""}`}
            aria-label={labels[t]}
            aria-pressed={tool === t}
            aria-keyshortcuts={String(i + 1)}
            onClick={() => onTool(t)}
          >
            <kbd>{i + 1}</kbd>
            <ToolIcon index={i} />
            <ToolLabel tool={t} />
            {needsTool && step.tool === t && <i aria-hidden="true">↓</i>}
          </button>
        ))}
      </nav>
      <progress className="visit-progress" aria-label="Visit progress" max={100} value={progress} />
    </>
  );
}

function setDirection(pad: MovementPad, direction: MoveDir, pressed: boolean) {
  if (pad[direction] !== pressed) {
    pad[direction] = pressed;
    invalidate();
  }
}

function RoomControls({
  state,
  ready,
  near,
  pad,
  onEnter,
}: Pick<ClinicHudProps, "state" | "ready" | "near" | "pad" | "onEnter">) {
  const patient = getPatient(state.patient);

  return (
    <>
      <div className="crosshair" aria-hidden="true" />
      <div className="room-objective">
        <span className="eyebrow">TREATMENT ROOM 01</span>
        <h2>
          {state.started ? "Your appointment is waiting." : `${patient.name} is waiting for you.`}
        </h2>
        <p>
          {state.started
            ? "Return to the patient chair to continue treatment."
            : `“${patient.quote}”`}
        </p>
      </div>
      <div className="interact-prompt">
        <button type="button" className="primary" disabled={!ready || !near} onClick={onEnter}>
          {!ready ? (
            "Preparing the clinic…"
          ) : near ? (
            <>
              <kbd>E</kbd> {state.started ? "Resume treatment" : "Begin treatment"}
            </>
          ) : (
            "Approach the patient chair"
          )}
        </button>
        <span className="keyboard-instruction">WASD / arrows to walk · drag to look</span>
        <span className="touch-instruction">Hold the arrow buttons to walk · drag to look</span>
      </div>
      <div className="movement-pad" role="group" aria-label="Movement controls">
        {padOrder.map((direction, i) => (
          <button
            type="button"
            key={direction}
            className={direction}
            aria-label={`Move ${direction}`}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setDirection(pad.current, direction, true);
            }}
            onPointerUp={() => setDirection(pad.current, direction, false)}
            onPointerCancel={() => setDirection(pad.current, direction, false)}
            onLostPointerCapture={() => setDirection(pad.current, direction, false)}
          >
            {["↑", "←", "↓", "→"][i]}
          </button>
        ))}
      </div>
    </>
  );
}

function PatientPanel({ state, view, complete, paused, onReassure }: PatientPanelProps) {
  const patient = getPatient(state.patient);

  return (
    <aside className="patient-hud">
      <div className="hud-heading">
        <span className="clinic-mark">✳</span>
        <div>
          <span className="eyebrow">
            LITTLE SMILES · VISIT {state.patient + 1}/{patients.length}
          </span>
          <h1>
            {patient.name}
            <small>{patient.age} years old</small>
          </h1>
        </div>
      </div>
      <div className="comfort-row">
        <span>
          {state.comfort > 75
            ? "Feeling brave"
            : state.comfort > 35
              ? "A little nervous"
              : "Needs a break"}
        </span>
        <span>♡ {Math.round(state.comfort)}%</span>
      </div>
      <div className="meter">
        <i style={{ width: `${state.comfort}%` }} />
      </div>
      <div className="clinic-day-line">
        <span>Day {state.day}</span>
        <span>{state.dayScore + (complete ? 0 : state.score)} care points</span>
      </div>
      {view === "treatment" && (
        <>
          <button
            type="button"
            className={`breath-button ${state.recovering ? "needs-rest" : ""}`}
            disabled={complete || paused}
            onClick={onReassure}
          >
            ♡ Reassure {patient.name}
          </button>
          {!complete && (
            <details className="visit-checklist">
              <summary>
                {state.progress.filter((p) => p >= 1).length}/{state.progress.length} teeth ·{" "}
                {getStep(state.step).verb.toLowerCase()}
              </summary>
              <ol>
                {patient.spots.map((spot, i) => {
                  const toothProgress = state.progress[i] ?? 0;

                  return (
                    <li key={spot}>
                      <span>Tooth {i + 1}</span>
                      <span>
                        {toothProgress >= 1 ? "✓ Done" : `${Math.round(toothProgress * 100)}%`}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </details>
          )}
        </>
      )}
    </aside>
  );
}

type PatientPanelProps = Pick<ClinicHudProps, "state" | "view" | "paused" | "onReassure"> & {
  complete: boolean;
};

export function ClinicHud({
  state,
  view,
  tool,
  paused,
  menu,
  breathing,
  ready,
  near,
  sound,
  saveAvailable,
  pad,
  onTool,
  onMenu,
  onReassure,
  onEnter,
  onLeave,
  onSound,
  onResetCamera,
  onResetVisit,
}: ClinicHudProps) {
  const patient = getPatient(state.patient);
  const complete = state.step >= steps.length;

  return (
    <>
      <PatientPanel
        state={state}
        view={view}
        complete={complete}
        paused={paused}
        onReassure={onReassure}
      />
      <div className="game-actions">
        {view === "treatment" && (
          <button type="button" onClick={onLeave} title="Q — leave treatment">
            ← Room <kbd>Q</kbd>
          </button>
        )}
        <button type="button" onClick={() => onMenu(true)} aria-label="Pause and controls">
          Ⅱ <span>Menu</span>
          <kbd>Esc</kbd>
        </button>
      </div>
      {view === "room" && !menu && !complete && (
        <RoomControls state={state} ready={ready} near={near} pad={pad} onEnter={onEnter} />
      )}
      {view === "treatment" && !complete && (
        <TreatmentHud state={state} tool={tool} onTool={onTool} onResetCamera={onResetCamera} />
      )}
      {breathing && (
        <div className="game-overlay">
          <div className="breathing-orb">♡</div>
          <h2>Breathe with {patient.name}.</h2>
          <p>Slowly in. Slowly out.</p>
        </div>
      )}
      {complete && !menu && <VisitReward state={state} onResetVisit={onResetVisit} />}
      <PauseMenu
        state={state}
        menu={menu}
        sound={sound}
        saveAvailable={saveAvailable}
        onMenu={onMenu}
        onSound={onSound}
        onResetVisit={onResetVisit}
      />
    </>
  );
}

type ToolIconProps = { index: number };

type ToolLabelProps = { tool: Tool };

type ClinicHudProps = PauseMenuProps & {
  view: ViewMode;
  tool: Tool;
  paused: boolean;
  breathing: boolean;
  ready: boolean;
  near: boolean;
  pad: MutableRefObject<MovementPad>;
  onTool: (tool: Tool) => void;
  onReassure: () => void;
  onEnter: () => void;
  onLeave: () => void;
  onResetCamera: () => void;
};
