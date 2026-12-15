/**
 * Generación de escenarios y física/evaluación del simulador táctico.
 *
 * Convenciones del mundo: x = este, y = norte, rumbo 0° = norte (horario).
 * El buque entra desde el mar (y < 0) hacia puerto (y creciente), que es el
 * sentido convencional del balizamiento IALA B.
 */
import { getBuoy } from '../data/ialaBData';
import type { RhythmSpec } from '../data/ialaBData';

export type Difficulty = 'basic' | 'intermediate' | 'advanced';

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  basic: 'Básico · laterales',
  intermediate: 'Intermedio · + cardinales',
  advanced: 'Avanzado · + peligro aislado y bifurcación',
};

export interface Mark {
  id: string;
  buoyId: string;
  x: number;
  y: number;
  rhythm: RhythmSpec;
  phaseMs: number;
}

export interface Gate {
  index: number;
  cx: number;
  cy: number;
  tx: number;
  ty: number;
  nx: number;
  ny: number;
  portId: string;
  stbdId: string;
}

export interface Hazard {
  id: string;
  kind: 'cardinal' | 'isolated';
  x: number;
  y: number;
  r: number;
  ringR: number;
  markIds: string[];
}

export interface Junction {
  markId: string;
  x: number;
  y: number;
  buoyId: 'pref-port' | 'pref-stbd';
  /** +1: el canal principal va hacia el este (estribor); −1: hacia el oeste (babor) */
  mainSign: 1 | -1;
}

export interface Scenario {
  seed: number;
  difficulty: Difficulty;
  halfWidth: number;
  length: number;
  marks: Mark[];
  gates: Gate[];
  hazards: Hazard[];
  junction: Junction | null;
  centerMain: (y: number) => number;
  centerSec: (y: number) => number;
  startX: number;
  startY: number;
  startHeading: number;
  plannedItems: number;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateScenario(seed: number, difficulty: Difficulty): Scenario {
  const rnd = mulberry32(seed);
  const W = 44;
  const nGates = difficulty === 'basic' ? 6 : difficulty === 'intermediate' ? 8 : 11;
  const spacing = 190;
  const firstY = 170;

  const amp = 40 + rnd() * 30;
  const lambda = 520 + rnd() * 220;
  const phi = rnd() * Math.PI * 2;
  const curve = (y: number): number =>
    amp * (Math.sin((y / lambda) * Math.PI * 2 + phi) - Math.sin(phi));

  const junctionIdx = difficulty === 'advanced' ? 7 : -1;
  const yb = junctionIdx >= 0 ? firstY + spacing * junctionIdx : Number.POSITIVE_INFINITY;
  const mainSign: 1 | -1 = rnd() < 0.5 ? 1 : -1;
  const DELTA = 95;
  const RAMP = 320;
  const ramp = (y: number): number => {
    if (y <= yb) {
      return 0;
    }
    const u = Math.min((y - yb) / RAMP, 1);
    return u * u * (3 - 2 * u);
  };
  const centerMain = (y: number): number => curve(y) + mainSign * DELTA * ramp(y);
  const centerSec = (y: number): number => curve(y) - mainSign * DELTA * ramp(y);

  const frameAt = (fn: (y: number) => number, y: number) => {
    const slope = (fn(y + 1) - fn(y - 1)) / 2;
    const len = Math.hypot(slope, 1);
    const tx = slope / len;
    const ty = 1 / len;
    return { cx: fn(y), cy: y, tx, ty, nx: -ty, ny: tx };
  };

  const marks: Mark[] = [];
  let seq = 0;
  const addMark = (buoyId: string, x: number, y: number): Mark => {
    const def = getBuoy(buoyId);
    const rh = def.lightOptions[Math.floor(rnd() * def.lightOptions.length)];
    const m: Mark = { id: `m${seq}`, buoyId, x, y, rhythm: rh, phaseMs: Math.floor(rnd() * rh.periodMs) };
    seq += 1;
    marks.push(m);
    return m;
  };

  const gates: Gate[] = [];
  let junction: Junction | null = null;

  for (let k = 0; k < nGates; k += 1) {
    const y = firstY + spacing * k;
    if (k === junctionIdx) {
      const buoyId = mainSign === 1 ? 'pref-stbd' : 'pref-port';
      const m = addMark(buoyId, curve(y), y);
      junction = { markId: m.id, x: m.x, y, buoyId, mainSign };
      continue;
    }
    const f = frameAt(centerMain, y);
    const port = addMark('lat-port', f.cx + f.nx * W, f.cy + f.ny * W);
    const stbd = addMark('lat-stbd', f.cx - f.nx * W, f.cy - f.ny * W);
    gates.push({ index: gates.length, ...f, portId: port.id, stbdId: stbd.id });
    if (junctionIdx >= 0 && k > junctionIdx) {
      const s = frameAt(centerSec, y);
      addMark('lat-port', s.cx + s.nx * W, s.cy + s.ny * W);
      addMark('lat-stbd', s.cx - s.nx * W, s.cy - s.ny * W);
    }
  }

  const hazards: Hazard[] = [];
  if (difficulty !== 'basic') {
    const hy = firstY + spacing * 2 + spacing / 2;
    const hx = centerMain(hy) + (rnd() - 0.5) * 10;
    const ring = 20;
    const ids = [
      addMark('card-n', hx, hy + ring).id,
      addMark('card-e', hx + ring, hy).id,
      addMark('card-s', hx, hy - ring).id,
      addMark('card-w', hx - ring, hy).id,
    ];
    hazards.push({ id: 'h-card', kind: 'cardinal', x: hx, y: hy, r: 9, ringR: ring, markIds: ids });
  }
  if (difficulty === 'advanced') {
    const iy = firstY + spacing * 5 + spacing / 2;
    const ix = centerMain(iy) + (rnd() - 0.5) * 16;
    const m = addMark('isolated', ix, iy);
    hazards.push({ id: 'h-iso', kind: 'isolated', x: ix, y: iy, r: 8, ringR: 22, markIds: [m.id] });
  }

  const length = firstY + spacing * (nGates - 1) + 230;
  const startY = -110;
  const startHeading = (Math.atan2((centerMain(startY + 1) - centerMain(startY - 1)) / 2, 1) * 180) / Math.PI;

  return {
    seed,
    difficulty,
    halfWidth: W,
    length,
    marks,
    gates,
    hazards,
    junction,
    centerMain,
    centerSec,
    startX: centerMain(startY),
    startY,
    startHeading,
    plannedItems: gates.length + hazards.length + (junction ? 1 : 0),
  };
}

/* ------------------------------------------------------------------ */
/* Simulación                                                          */
/* ------------------------------------------------------------------ */

export type EventKind = 'ok' | 'warn' | 'fail' | 'info';

export interface EvalEvent {
  id: number;
  t: number;
  kind: EventKind;
  title: string;
  text: string;
}

export interface HazardTrack {
  min: number;
  bearing: number;
  done: boolean;
}

export interface SimState {
  t: number;
  x: number;
  y: number;
  heading: number;
  ordered: number;
  speed: number;
  throttle: number;
  status: 'running' | 'completed' | 'grounded';
  nextGate: number;
  junctionDone: boolean;
  tracks: Record<string, HazardTrack>;
  touched: string[];
  events: EvalEvent[];
  points: number;
  evaluated: number;
  nextEventId: number;
}

export const THROTTLES = [
  { label: 'Despacio', value: 12 },
  { label: 'Media', value: 20 },
  { label: 'Avante', value: 28 },
] as const;

export function normDeg(deg: number): number {
  let a = ((deg % 360) + 360) % 360;
  if (a > 180) {
    a -= 360;
  }
  return a;
}

export function createSim(scn: Scenario): SimState {
  const tracks: Record<string, HazardTrack> = {};
  for (const h of scn.hazards) {
    tracks[h.id] = { min: Number.POSITIVE_INFINITY, bearing: 0, done: false };
  }
  return {
    t: 0,
    x: scn.startX,
    y: scn.startY,
    heading: scn.startHeading,
    ordered: Math.round(scn.startHeading),
    speed: 20,
    throttle: 20,
    status: 'running',
    nextGate: 0,
    junctionDone: false,
    tracks,
    touched: [],
    events: [
      {
        id: 0,
        t: 0,
        kind: 'info',
        title: 'Entrada desde el mar',
        text: 'Navegue hacia puerto: verde (babor) a su izquierda, rojo (estribor) a su derecha.',
      },
    ],
    points: 0,
    evaluated: 0,
    nextEventId: 1,
  };
}

function pushEvent(sim: SimState, kind: EventKind, title: string, text: string): void {
  sim.events.unshift({ id: sim.nextEventId, t: sim.t, kind, title, text });
  sim.nextEventId += 1;
  if (kind === 'ok') {
    sim.points += 1;
    sim.evaluated += 1;
  } else if (kind === 'warn') {
    sim.points += 0.5;
    sim.evaluated += 1;
  } else if (kind === 'fail') {
    sim.evaluated += 1;
  }
}

const QUADRANT_ES = { N: 'Norte', E: 'Este', S: 'Sur', W: 'Oeste' } as const;

function quadrantOf(bearing: number): keyof typeof QUADRANT_ES {
  const a = Math.abs(bearing);
  if (a <= 45) {
    return 'N';
  }
  if (a >= 135) {
    return 'S';
  }
  return bearing > 0 ? 'E' : 'W';
}

/** Avanza la simulación dt segundos. Muta `sim`. */
export function stepSim(scn: Scenario, sim: SimState, dt: number): void {
  if (sim.status !== 'running') {
    return;
  }
  sim.t += dt;

  // Dinámica: rumbo ordenado y velocidad
  const diff = normDeg(sim.ordered - sim.heading);
  const rate = Math.max(-9, Math.min(9, diff * 1.4));
  sim.heading = normDeg(sim.heading + rate * dt);
  const dv = sim.throttle - sim.speed;
  sim.speed += Math.max(-4 * dt, Math.min(4 * dt, dv));
  const psi = (sim.heading * Math.PI) / 180;
  sim.x += Math.sin(psi) * sim.speed * dt;
  sim.y += Math.cos(psi) * sim.speed * dt;

  const W = scn.halfWidth;

  // Compuertas de marcas laterales
  while (sim.nextGate < scn.gates.length) {
    const g = scn.gates[sim.nextGate];
    const s = (sim.x - g.cx) * g.tx + (sim.y - g.cy) * g.ty;
    if (s < 0) {
      break;
    }
    const l = (sim.x - g.cx) * g.nx + (sim.y - g.cy) * g.ny;
    const n = g.index + 1;
    if (l > W) {
      pushEvent(sim, 'fail', `Pasaje ${n}: fuera del canal`, 'Pasó por fuera de la marca verde (babor). Las marcas de babor deben quedar a su izquierda.');
    } else if (l < -W) {
      pushEvent(sim, 'fail', `Pasaje ${n}: fuera del canal`, 'Pasó por fuera de la marca roja (estribor). Las marcas de estribor deben quedar a su derecha.');
    } else if (Math.abs(l) > W * 0.8) {
      pushEvent(sim, 'warn', `Pasaje ${n}: muy cerca del margen`, `Pasó entre verde y rojo pero a solo ${Math.round(W - Math.abs(l))} m de la ${l > 0 ? 'verde' : 'roja'}. Mantenga el eje del canal.`);
    } else {
      pushEvent(sim, 'ok', `Pasaje ${n}: correcto`, 'Entre la marca verde (babor) y la roja (estribor).');
    }
    sim.nextGate += 1;
  }

  // Bifurcación (canal preferido)
  const j = scn.junction;
  if (j && !sim.junctionDone && sim.y >= j.y) {
    sim.junctionDone = true;
    const dx = sim.x - j.x;
    const goodSide = j.mainSign * dx > 0;
    const rule =
      j.buoyId === 'pref-stbd'
        ? 'Es una marca de babor modificada: se deja a babor y el canal principal queda a ESTRIBOR.'
        : 'Es una marca de estribor modificada: se deja a estribor y el canal principal queda a BABOR.';
    if (goodSide) {
      pushEvent(sim, 'ok', 'Bifurcación: canal principal', rule);
    } else {
      pushEvent(sim, 'fail', 'Bifurcación: tomó el canal secundario', rule);
    }
  }

  // Peligros: seguimiento de máxima aproximación y encallamiento
  for (const h of scn.hazards) {
    const tr = sim.tracks[h.id];
    const dx = sim.x - h.x;
    const dy = sim.y - h.y;
    const d = Math.hypot(dx, dy);
    if (d < tr.min) {
      tr.min = d;
      tr.bearing = (Math.atan2(dx, dy) * 180) / Math.PI;
    }
    if (d < h.r + 4) {
      sim.status = 'grounded';
      pushEvent(sim, 'fail', 'Encallamiento', h.kind === 'cardinal' ? 'Se fue sobre el peligro marcado por las cardinales.' : 'Se fue sobre el peligro aislado. Debía pasar con holgura.');
      return;
    }
    if (!tr.done && sim.y > h.y + 45) {
      tr.done = true;
      if (h.kind === 'cardinal') {
        const q = quadrantOf(tr.bearing);
        if (tr.min >= h.ringR + 3) {
          pushEvent(sim, 'ok', `Cardinal ${QUADRANT_ES[q]}: correcto`, `Pasó por el cuadrante ${QUADRANT_ES[q]}, del lado seguro de la marca.`);
        } else {
          pushEvent(sim, 'fail', 'Cardinales: pasó por dentro', `Cruzó entre la marca cardinal ${QUADRANT_ES[q]} y el peligro. Debe pasar por fuera, del lado que indica el cono.`);
        }
      } else if (tr.min >= 24) {
        pushEvent(sim, 'ok', 'Peligro aislado: buena holgura', `Pasó a ${Math.round(tr.min)} m de la marca.`);
      } else {
        pushEvent(sim, 'warn', 'Peligro aislado: holgura justa', `Pasó a ${Math.round(tr.min)} m. Aumente la separación.`);
      }
    }
  }

  // Colisión con marcas (una vez por marca)
  for (const m of scn.marks) {
    if (!sim.touched.includes(m.id) && Math.hypot(sim.x - m.x, sim.y - m.y) < 5) {
      sim.touched.push(m.id);
      pushEvent(sim, 'warn', 'Contacto con baliza', `Rozó una marca (${getBuoy(m.buoyId).name}). Evite el contacto.`);
    }
  }

  // Aguas someras fuera de los canales
  if (sim.y > -60 && sim.y < scn.length) {
    const dMain = Math.abs(sim.x - scn.centerMain(sim.y));
    const dSec = scn.junction ? Math.abs(sim.x - scn.centerSec(sim.y)) : Number.POSITIVE_INFINITY;
    if (Math.min(dMain, dSec) > W + 14) {
      sim.status = 'grounded';
      pushEvent(sim, 'fail', 'Aguas someras', 'Abandonó el canal balizado y varó en aguas poco profundas.');
      return;
    }
  }

  if (sim.y >= scn.length) {
    sim.status = 'completed';
    const pct = Math.round((sim.points / Math.max(scn.plannedItems, 1)) * 100);
    pushEvent(sim, 'info', 'Recalada a puerto', `Travesía completada. Puntaje de maniobra: ${pct} %.`);
  }
}

/** Puntaje porcentual sobre todos los ítems previstos del escenario. */
export function scorePercent(scn: Scenario, sim: SimState): number {
  return Math.round((sim.points / Math.max(scn.plannedItems, 1)) * 100);
}
