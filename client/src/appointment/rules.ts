export const steps = [
  {
    title: "Look closely",
    verb: "Inspect",
    tool: "mirror",
    hint: (spots: string) => `Hold spot ${spots} to inspect with the mirror.`,
    duration: 0.65,
  },
  {
    title: "A fresh start",
    verb: "Clean",
    tool: "polisher",
    hint: (spots: string) => `Hold spot ${spots} to polish away the gold.`,
    duration: 1.5,
  },
  {
    title: "Gentle little passes",
    verb: "Repair",
    tool: "excavator",
    hint: (spots: string) => `Hold spot ${spots} in short bursts. Release to cool.`,
    duration: 2.2,
  },
  {
    title: "Make it whole",
    verb: "Fill",
    tool: "composite",
    hint: (spots: string) => `Hold spot ${spots} to fill it in.`,
    duration: 1.3,
  },
  {
    title: "The finishing glow",
    verb: "Cure",
    tool: "curing",
    hint: (spots: string) => `Hold spot ${spots} to cure it with the blue light.`,
    duration: 1.8,
  },
] as const;

export type Tool = (typeof steps)[number]["tool"];

export const tools = steps.map((step) => step.tool);

export const patients = [
  {
    name: "Mia",
    age: 7,
    color: "#e8b192",
    shirtColor: "#d6ad65",
    hairColor: "#503525",
    quote: "Will my smile be ready for my space adventure?",
    spots: [0, 1],
    sticker: "Cosmic explorer",
    symbol: "✦",
  },
  {
    name: "Leo",
    age: 8,
    color: "#b77c52",
    shirtColor: "#819aa8",
    hairColor: "#30281f",
    quote: "I want teeth as shiny as a T. rex!",
    spots: [1, 2, 3],
    sticker: "Dinosaur champion",
    symbol: "♧",
  },
  {
    name: "Ava",
    age: 6,
    color: "#efc5aa",
    shirtColor: "#c18e8a",
    hairColor: "#754b2f",
    quote: "Can we pretend the blue light is a jellyfish?",
    spots: [0, 2, 3],
    sticker: "Ocean adventurer",
    symbol: "≈",
  },
];

export interface Appointment {
  day: number;
  dayScore: number;
  stickers: number[];
  patient: number;
  started: boolean;
  step: number;
  progress: number[];
  comfort: number;
  heat: number;
  score: number;
  paused: boolean;
  cooldown: boolean;
  recovering: boolean;
}

export type Action =
  | { type: "start" | "pause" | "breathe" | "next" | "restart" | "newDay" }
  | { type: "tick"; dt: number; target: number | null; tool: Tool };

export function treating(state: Appointment, paused = state.paused) {
  return state.started && !paused && state.step < steps.length;
}

export function canTreat(
  state: Appointment,
  tool: Tool,
  target: number | null,
  paused = state.paused,
) {
  if (!treating(state, paused) || state.cooldown || state.recovering || state.comfort <= 15) {
    return false;
  }

  if (tool !== getStep(state.step).tool) {
    return false;
  }

  return (
    target !== null &&
    Number.isInteger(target) &&
    target >= 0 &&
    target < state.progress.length &&
    (state.progress[target] ?? 1) < 1
  );
}

export function initial(patient = 0): Appointment {
  return {
    day: 1,
    dayScore: 0,
    stickers: [],
    patient,
    started: false,
    step: 0,
    progress: getPatient(patient).spots.map(() => 0),
    comfort: 100,
    heat: 0,
    score: 0,
    paused: false,
    cooldown: false,
    recovering: false,
  };
}

export function advance(s: Appointment, a: Action): Appointment {
  if (
    a.type === "newDay" ||
    (a.type === "next" && s.step >= steps.length && s.patient === patients.length - 1)
  ) {
    return { ...initial(), day: s.day + 1, stickers: s.stickers };
  }

  if (a.type === "next") {
    return s.step >= steps.length
      ? { ...initial(s.patient + 1), day: s.day, dayScore: s.dayScore, stickers: s.stickers }
      : s;
  }

  if (a.type === "restart") {
    return {
      ...initial(s.patient),
      day: s.day,
      dayScore: s.dayScore - (s.step >= steps.length ? s.score : 0),
      stickers: s.stickers,
    };
  }

  if (a.type === "start") {
    return { ...s, started: true };
  }

  if (a.type === "pause") {
    return s.started && s.step < steps.length ? { ...s, paused: !s.paused } : s;
  }

  if (a.type === "breathe") {
    return treating(s)
      ? {
          ...s,
          comfort: Math.min(100, s.comfort + 25),
          heat: 0,
          cooldown: false,
          recovering: (s.recovering || s.comfort <= 15) && s.comfort + 25 < 35,
        }
      : s;
  }

  if (a.type !== "tick") {
    return s;
  }

  if (!treating(s)) {
    return s;
  }

  const dt = Number.isFinite(a.dt) ? Math.max(0, Math.min(a.dt, 0.1)) : 0;
  const operating = canTreat(s, a.tool, a.target);
  const drilling = operating && a.tool === "excavator";
  const heat = Math.max(0, Math.min(100, s.heat + dt * (drilling ? 58 : -55)));
  const cooldown = heat >= 100 || (s.cooldown && heat > 15);

  const comfort = Math.max(
    0,
    Math.min(100, s.comfort + dt * (heat > 80 && drilling ? -22 : operating ? -0.8 : 1.7)),
  );

  const recovering = comfort <= 15 || ((s.comfort <= 15 || s.recovering) && comfort < 35);
  let progress = s.progress;

  const target = a.target;
  const currentProgress = target === null ? undefined : progress[target];

  if (operating && !cooldown && !recovering && target !== null && currentProgress !== undefined) {
    const nextProgress = Math.min(1, currentProgress + dt / getStep(s.step).duration);

    if (nextProgress !== currentProgress) {
      progress = [...s.progress];
      progress[target] = nextProgress;
    }
  }

  if (progress.every((p) => p >= 1)) {
    const score = s.score + Math.round(comfort) + progress.length * 50;
    const complete = s.step + 1 === steps.length;

    return {
      ...s,
      step: s.step + 1,
      progress: progress.map(() => 0),
      heat: 0,
      cooldown: false,
      comfort,
      recovering,
      score,
      dayScore: s.dayScore + (complete ? score : 0),
      stickers:
        complete && !s.stickers.includes(s.patient) ? [...s.stickers, s.patient] : s.stickers,
    };
  }

  // The clinic ticks every 50 ms while seated. Returning the same object when
  // nothing moved lets useReducer skip re-rendering an idle treatment view.
  if (
    progress === s.progress &&
    comfort === s.comfort &&
    heat === s.heat &&
    cooldown === s.cooldown &&
    recovering === s.recovering
  ) {
    return s;
  }

  return { ...s, progress, comfort, heat, cooldown, recovering };
}

export function getPatient(index: number) {
  const patient = patients[index];

  if (!patient) {
    throw new RangeError(`Unknown clinic patient: ${index}`);
  }

  return patient;
}

export function getStep(index: number) {
  const step = steps[index];

  if (!step) {
    throw new RangeError(`Unknown treatment step: ${index}`);
  }

  return step;
}
