/**
 * Evaluador práctico: identificación diurna, nocturna (solo ritmo de luz),
 * decisión táctica y luces de buques (RIPPA). Guarda aciertos y racha.
 */
import { useCallback, useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import { BUOYS } from '../data/ialaBData';
import type { BuoyDef, RhythmSpec } from '../data/ialaBData';
import { SHIP_SITUATIONS, visibleLights } from '../data/rippaData';
import type { ShipSituation } from '../data/rippaData';
import { recordAnswer, resetProgress } from '../engine/storage';
import type { ExamKind, Progress } from '../engine/storage';
import BuoyVisualizer from './BuoyVisualizer';
import ShipLightsVisualizer from './ShipLightsVisualizer';

type ExamMode = Exclude<ExamKind, 'sim'>;

const MODE_LABEL: Record<ExamKind, string> = {
  day: 'Identificación diurna',
  night: 'Identificación nocturna',
  tactical: 'Decisión táctica',
  ship: 'Luces de buques (RIPPA)',
  sim: 'Simulador de canal',
};

interface Option {
  id: string;
  label: string;
}

interface Question {
  mode: ExamMode;
  prompt: string;
  options: Option[];
  correctId: string;
  explanation: string;
  buoy?: BuoyDef;
  rhythm?: RhythmSpec;
  ship?: ShipSituation;
  bearing?: number;
  way?: boolean;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const MANEUVERS: Record<string, { id: string; label: string }> = {
  'lat-port': { id: 'm-port', label: 'Dejarla por babor (a mi izquierda)' },
  'lat-stbd': { id: 'm-stbd', label: 'Dejarla por estribor (a mi derecha)' },
  'pref-port': { id: 'm-stbd', label: 'Dejarla por estribor (a mi derecha)' },
  'pref-stbd': { id: 'm-port', label: 'Dejarla por babor (a mi izquierda)' },
  'card-n': { id: 'm-n', label: 'Pasar al norte de la marca' },
  'card-e': { id: 'm-e', label: 'Pasar al este de la marca' },
  'card-s': { id: 'm-s', label: 'Pasar al sur de la marca' },
  'card-w': { id: 'm-w', label: 'Pasar al oeste de la marca' },
  isolated: { id: 'm-iso', label: 'Pasar con holgura, por cualquier banda' },
  safe: { id: 'm-safe', label: 'Aguas libres: puedo pasar por cualquier lado' },
  special: { id: 'm-spec', label: 'No es marca de canal: consultar la carta' },
  emergency: { id: 'm-new', label: 'Nuevo peligro: alejarse y extremar precaución' },
};

const MANEUVER_POOL = Array.from(new Map(Object.values(MANEUVERS).map((m) => [m.id, m])).values());

function lightSignature(sit: ShipSituation, way: boolean, bearing: number): string {
  return visibleLights(sit, way, bearing)
    .map((l) => `${l.kind}${l.color}${l.h.toFixed(1)}${l.f}${l.s}`)
    .sort()
    .join('|');
}

function buildQuestion(mode: ExamMode): Question {
  if (mode === 'ship') {
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const sit = pick(SHIP_SITUATIONS);
      const way = Math.random() < 0.6;
      const side = Math.random() < 0.5 ? 1 : -1;
      const bearing = side * (10 + Math.floor(Math.random() * 150));
      const sig = lightSignature(sit, way, bearing);
      if (visibleLights(sit, way, bearing).length === 0) {
        continue;
      }
      const clash = SHIP_SITUATIONS.some((o) => o.id !== sit.id && lightSignature(o, way, bearing) === sig);
      if (clash) {
        continue;
      }
      const distract = shuffle(SHIP_SITUATIONS.filter((o) => o.id !== sit.id)).slice(0, 3);
      const options = shuffle([sit, ...distract]).map((o) => ({ id: o.id, label: o.name }));
      return {
        mode,
        prompt: '¿Qué tipo de buque es, según las luces que observa?',
        options,
        correctId: sit.id,
        explanation: `${sit.name} (${sit.rule} del RIPPA). ${sit.summary}`,
        ship: sit,
        bearing,
        way,
      };
    }
  }

  const buoy = pick(BUOYS);

  if (mode === 'tactical') {
    const right = MANEUVERS[buoy.id];
    const wrong = shuffle(MANEUVER_POOL.filter((m) => m.id !== right.id)).slice(0, 3);
    return {
      mode,
      prompt: 'Entra desde el mar hacia puerto. ¿Qué maniobra corresponde respecto de esta marca?',
      options: shuffle([right, ...wrong]),
      correctId: right.id,
      explanation: `${buoy.name}: ${buoy.rule}`,
      buoy,
    };
  }

  const sameCat = BUOYS.filter((b) => b.id !== buoy.id && b.category === buoy.category);
  const others = BUOYS.filter((b) => b.id !== buoy.id && b.category !== buoy.category);
  const distract = shuffle([...shuffle(sameCat).slice(0, 2), ...shuffle(others)]).slice(0, 3);
  const options = shuffle([buoy, ...distract]).map((b) => ({ id: b.id, label: b.name }));
  const rhythm = pick(buoy.lightOptions);

  return {
    mode,
    prompt:
      mode === 'night'
        ? 'Oscuridad total: solo ve esta luz. ¿Qué marca es?'
        : 'Identifique esta marca por su forma, color y marca de tope.',
    options,
    correctId: buoy.id,
    explanation: `${buoy.name}. ${buoy.meaning} Característica: ${rhythm.code}.`,
    buoy,
    rhythm,
  };
}

interface Props {
  progress: Progress;
  onProgress: (p: Progress) => void;
}

export default function ExamMode({ progress, onProgress }: Props): ReactElement {
  const [mode, setMode] = useState<ExamMode>('day');
  const [q, setQ] = useState<Question>(() => buildQuestion('day'));
  const [answer, setAnswer] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  const start = useCallback((m: ExamMode) => {
    setMode(m);
    setQ(buildQuestion(m));
    setAnswer(null);
    setNonce((n) => n + 1);
  }, []);

  const submit = (id: string): void => {
    if (answer !== null) {
      return;
    }
    setAnswer(id);
    const label = q.buoy?.name ?? q.ship?.name ?? q.mode;
    onProgress(recordAnswer(progress, q.mode, id === q.correctId, label));
  };

  const next = (): void => {
    setQ(buildQuestion(mode));
    setAnswer(null);
    setNonce((n) => n + 1);
  };

  const stats = progress.modes[mode];
  const pct = stats.total ? Math.round((stats.correct / stats.total) * 100) : 0;
  const answered = answer !== null;
  const ok = answer === q.correctId;
  const modes = useMemo<ExamMode[]>(() => ['day', 'night', 'tactical', 'ship'], []);

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap gap-2 text-xs">
          {modes.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => start(m)}
              className={`border px-3 py-2 ${mode === m ? 'border-gold bg-gold font-bold text-deep' : 'border-panel text-slate-300 hover:border-gold'}`}
            >
              {MODE_LABEL[m]}
            </button>
          ))}
        </div>

        <div key={`${mode}-${nonce}`}>
          {q.buoy ? (
            q.mode === 'day' ? (
              <BuoyVisualizer def={q.buoy} hideInfo hideScope forceNight={false} fixedRhythm={q.buoy.light} />
            ) : q.mode === 'night' ? (
              <BuoyVisualizer def={q.buoy} hideInfo forceNight fixedRhythm={q.rhythm} />
            ) : (
              <BuoyVisualizer def={q.buoy} hideInfo hideScope forceNight={false} fixedRhythm={q.buoy.light} />
            )
          ) : null}
          {q.ship ? (
            <ShipLightsVisualizer
              situation={q.ship}
              hideInfo
              locked
              initialBearing={q.bearing}
              initialWay={q.way}
            />
          ) : null}
        </div>

        <div className="border border-panel bg-deep p-3">
          <div className="text-sm font-semibold text-slate-100">{q.prompt}</div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {q.options.map((o) => {
              const isCorrect = o.id === q.correctId;
              const isPicked = o.id === answer;
              let cls = 'border-panel text-slate-200 hover:border-gold';
              if (answered && isCorrect) {
                cls = 'border-emerald-400 bg-emerald-950 text-emerald-100';
              } else if (answered && isPicked) {
                cls = 'border-red-500 bg-red-950 text-red-100';
              } else if (answered) {
                cls = 'border-panel text-slate-500';
              }
              return (
                <button
                  key={o.id}
                  type="button"
                  disabled={answered}
                  onClick={() => submit(o.id)}
                  className={`border px-3 py-2 text-left text-sm ${cls}`}
                >
                  {o.label}
                </button>
              );
            })}
          </div>

          {answered ? (
            <div className="mt-3 border-t border-panel pt-3 text-sm">
              <div className={`font-bold ${ok ? 'text-emerald-400' : 'text-red-400'}`}>{ok ? 'Correcto' : 'Incorrecto'}</div>
              <p className="mt-1 text-slate-300">{q.explanation}</p>
              <button type="button" onClick={next} className="mt-3 bg-gold px-4 py-2 text-sm font-bold text-deep">
                Siguiente
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <aside className="flex flex-col gap-3">
        <div className="border border-panel bg-deep p-3">
          <div className="text-[10px] uppercase tracking-widest text-gold">{MODE_LABEL[mode]}</div>
          <div className="mt-2 grid grid-cols-3 gap-px bg-panel text-center font-mono">
            <Stat label="ACIERTOS" value={`${stats.correct}/${stats.total}`} />
            <Stat label="EFECT." value={`${pct}%`} />
            <Stat label="RACHA" value={`${stats.streak}`} gold />
          </div>
          <div className="mt-2 text-xs text-slate-400">Mejor racha: {stats.best}</div>
        </div>

        <div className="border border-panel bg-deep p-3 text-xs">
          <div className="mb-2 text-[10px] uppercase tracking-widest text-gold">Resumen global</div>
          <table className="w-full font-mono">
            <tbody>
              {(Object.keys(MODE_LABEL) as ExamKind[]).map((k) => {
                const s = progress.modes[k];
                return (
                  <tr key={k} className="border-t border-panel">
                    <td className="py-1 pr-2 text-slate-300">{MODE_LABEL[k]}</td>
                    <td className="py-1 text-right text-slate-100">
                      {s.correct}/{s.total}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <button
            type="button"
            onClick={() => onProgress(resetProgress())}
            className="mt-3 border border-panel px-3 py-1.5 text-slate-400 hover:border-red-500 hover:text-red-400"
          >
            Borrar estadísticas
          </button>
        </div>

        <div className="border border-panel bg-deep p-3 text-xs">
          <div className="mb-2 text-[10px] uppercase tracking-widest text-gold">Últimas respuestas</div>
          {progress.history.length === 0 ? (
            <p className="text-slate-500">Sin historial todavía.</p>
          ) : (
            <ul className="max-h-48 space-y-1 overflow-y-auto">
              {progress.history.slice(0, 12).map((h) => (
                <li key={h.at} className="flex items-center gap-2">
                  <span className={`h-2 w-2 shrink-0 ${h.correct ? 'bg-emerald-400' : 'bg-red-500'}`} />
                  <span className="truncate text-slate-300">{h.label}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}

function Stat({ label, value, gold = false }: { label: string; value: string; gold?: boolean }): ReactElement {
  return (
    <div className="bg-deep px-2 py-2">
      <div className="text-[9px] tracking-widest text-slate-500">{label}</div>
      <div className={`text-lg ${gold ? 'text-gold' : 'text-slate-100'}`}>{value}</div>
    </div>
  );
}
