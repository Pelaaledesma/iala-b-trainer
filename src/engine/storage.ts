/** Persistencia local (localStorage) de estadísticas y racha. Tolerante a fallos. */

export type ExamKind = 'day' | 'night' | 'tactical' | 'ship' | 'sim';

export interface ModeStats {
  correct: number;
  total: number;
  streak: number;
  best: number;
}

export interface HistoryEntry {
  at: number;
  mode: ExamKind;
  correct: boolean;
  label: string;
}

export interface Progress {
  modes: Record<ExamKind, ModeStats>;
  history: HistoryEntry[];
  sims: Array<{ at: number; difficulty: string; score: number }>;
}

const KEY = 'iala-b-trainer/progress/v1';
const emptyMode = (): ModeStats => ({ correct: 0, total: 0, streak: 0, best: 0 });

export const emptyProgress = (): Progress => ({
  modes: {
    day: emptyMode(),
    night: emptyMode(),
    tactical: emptyMode(),
    ship: emptyMode(),
    sim: emptyMode(),
  },
  history: [],
  sims: [],
});

export function loadProgress(): Progress {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) {
      return emptyProgress();
    }
    const parsed = JSON.parse(raw) as Partial<Progress>;
    const base = emptyProgress();
    return {
      modes: { ...base.modes, ...(parsed.modes ?? {}) },
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 100) : [],
      sims: Array.isArray(parsed.sims) ? parsed.sims.slice(0, 50) : [],
    };
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(p: Progress): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* almacenamiento no disponible: se ignora */
  }
}

export function recordAnswer(p: Progress, mode: ExamKind, correct: boolean, label: string): Progress {
  const m = p.modes[mode];
  const streak = correct ? m.streak + 1 : 0;
  const next: Progress = {
    ...p,
    modes: {
      ...p.modes,
      [mode]: {
        correct: m.correct + (correct ? 1 : 0),
        total: m.total + 1,
        streak,
        best: Math.max(m.best, streak),
      },
    },
    history: [{ at: Date.now(), mode, correct, label }, ...p.history].slice(0, 100),
  };
  saveProgress(next);
  return next;
}

export function recordSim(p: Progress, difficulty: string, score: number): Progress {
  const m = p.modes.sim;
  const good = score >= 70;
  const streak = good ? m.streak + 1 : 0;
  const next: Progress = {
    ...p,
    modes: {
      ...p.modes,
      sim: { correct: m.correct + (good ? 1 : 0), total: m.total + 1, streak, best: Math.max(m.best, streak) },
    },
    sims: [{ at: Date.now(), difficulty, score }, ...p.sims].slice(0, 50),
  };
  saveProgress(next);
  return next;
}

export function resetProgress(): Progress {
  const p = emptyProgress();
  saveProgress(p);
  return p;
}
