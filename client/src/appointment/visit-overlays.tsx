import { useEffect, useMemo, useRef, useState } from "react";
import { getPatient, patients, tools, type Appointment } from "./rules";

type VisitOverlayProps = {
  state: Appointment;
  onResetVisit: (type: "next" | "restart" | "newDay") => void;
};

type StickerCollectionProps = { stickers: number[]; menu?: boolean };

function StickerCollection({ stickers, menu = false }: StickerCollectionProps) {
  const collected = useMemo(() => new Set(stickers), [stickers]);

  return (
    <div
      className={menu ? "sticker-collection menu-stickers" : "sticker-collection"}
      aria-label={menu ? undefined : `${stickers.length} of ${patients.length} stickers collected`}
    >
      {patients.map((patient, index) => {
        const earned = collected.has(index);

        const label = menu
          ? `${patient.sticker}: ${earned ? "collected" : "not collected"}`
          : earned
            ? patient.sticker
            : "Sticker not yet collected";

        return (
          <span
            key={patient.name}
            className={earned ? "earned" : ""}
            title={menu || earned ? patient.sticker : `${patient.name}'s sticker to collect`}
            aria-label={label}
          >
            {patient.symbol}
          </span>
        );
      })}
    </div>
  );
}

export function VisitReward({ state, onResetVisit }: VisitOverlayProps) {
  const patient = getPatient(state.patient);
  const lastPatient = state.patient === patients.length - 1;

  return (
    <div className="game-overlay reward">
      <span className="reward-sticker">{patient.symbol}</span>
      <span className="eyebrow">
        {lastPatient ? `CLINIC DAY ${state.day} COMPLETE` : "BRAVE SMILE CLUB"}
      </span>
      <h2>{lastPatient ? "A day of brighter smiles." : "One happier smile."}</h2>
      <p>
        {patient.name} earned the {patient.sticker} sticker.
      </p>
      <div className="results">
        <b>
          {state.score}
          <small>VISIT POINTS</small>
        </b>
        <b>
          {Math.round(state.comfort)}%<small>COMFORT</small>
        </b>
        <b>
          {state.dayScore}
          <small>DAY TOTAL</small>
        </b>
      </div>
      <StickerCollection stickers={state.stickers} />
      <button type="button" className="primary" onClick={() => onResetVisit("next")}>
        {lastPatient ? "Start a new clinic day" : "Meet your next patient"} →
      </button>
    </div>
  );
}

export type PauseMenuProps = VisitOverlayProps & {
  menu: boolean;
  sound: boolean;
  saveAvailable: boolean;
  onMenu: (open: boolean) => void;
  onSound: () => void;
};

export function PauseMenu({
  state,
  menu,
  sound,
  saveAvailable,
  onMenu,
  onSound,
  onResetVisit,
}: PauseMenuProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [fullscreenError, setFullscreenError] = useState("");
  useEffect(() => {
    if (menu) {
      dialog.current?.showModal();
    } else {
      dialog.current?.close();
    }
  }, [menu]);

  return (
    <dialog
      ref={dialog}
      className="pause-menu"
      onCancel={(e) => {
        e.preventDefault();
        onMenu(false);
      }}
      aria-labelledby="menu-title"
    >
      <span className="eyebrow">LITTLE SMILES</span>
      <h2 id="menu-title">Take your time.</h2>
      <p>
        The clinic is paused.{" "}
        {saveAvailable
          ? "Your visit saves on this device."
          : "Saving is unavailable in this browser; keep this tab open to continue your visit."}
      </p>
      <button type="button" className="primary" onClick={() => onMenu(false)}>
        Back to the clinic →
      </button>
      <div className="controls-list">
        <div className="touch-instruction">
          <p>Hold an arrow button to walk. Drag the room to look around.</p>
          <p>
            At the chair, tap Begin or Resume treatment. Pick an instrument, then hold a marked
            tooth. Tap Room to step away.
          </p>
        </div>
        <details className="keyboard-reference">
          <summary>Keyboard and mouse controls</summary>
          <p>
            <kbd>WASD</kbd> Walk around the clinic
          </p>
          <p>
            <kbd>Drag</kbd> Look around / orbit during treatment
          </p>
          <p>
            <kbd>E</kbd> Sit beside the patient chair
          </p>
          <p>
            <kbd>1—{tools.length}</kbd> Select a dental instrument
          </p>
          <p>
            <kbd>Hold</kbd> Treat a marked tooth (or Tab + Space)
          </p>
          <p>
            <kbd>Q</kbd> Step back into the room
          </p>
        </details>
      </div>
      <p className="menu-tip">
        Inspect, clean, repair, fill, then cure. Use short bur passes and reassure your patient when
        they need a break.
      </p>
      <button
        type="button"
        className="secondary sound-toggle"
        aria-pressed={sound}
        onClick={onSound}
      >
        Sound {sound ? "on" : "off"}
      </button>
      <button
        type="button"
        className="secondary"
        onClick={() => {
          try {
            const request = document.fullscreenElement
              ? document.exitFullscreen()
              : document.documentElement.requestFullscreen();

            request
              .then(() => setFullscreenError(""))
              .catch(() => {
                setFullscreenError("Fullscreen is unavailable in this browser.");
              });
          } catch {
            setFullscreenError("Fullscreen is unavailable in this browser.");
          }
        }}
      >
        Toggle fullscreen
      </button>
      {fullscreenError && <output>{fullscreenError}</output>}
      <details>
        <summary>Clinic day & sticker collection</summary>
        <p>
          Day {state.day} · {state.dayScore} completed visit points · {state.stickers.length}/
          {patients.length} stickers
        </p>
        <StickerCollection stickers={state.stickers} menu />
        <p>
          Restart this visit to try again, or start a fresh day with Mia. Collected stickers stay in
          your album.
        </p>
        <div className="reset-actions">
          <button type="button" className="secondary" onClick={() => onResetVisit("restart")}>
            Restart this visit
          </button>
          <button type="button" className="secondary" onClick={() => onResetVisit("newDay")}>
            Start new day
          </button>
        </div>
      </details>
      <details>
        <summary>About the practice model</summary>
        <p>
          The real adult dental cast is by Michael D. Scherer via{" "}
          <a href="https://3d.nih.gov/entries/3002" target="_blank" rel="noreferrer">
            NIH 3D
          </a>{" "}
          (CC0). It is displayed on the shelf. You treat an original mouth modeled in Blender for
          our fictional patients. This game is not clinical training.
        </p>
      </details>
    </dialog>
  );
}
