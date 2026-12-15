/**
 * Simulador táctico en vista cenital (estilo carta electrónica / radar).
 * El buque entra desde el mar hacia puerto; el usuario gobierna el rumbo.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { BODY_HEX, LIGHT_HEX, getBuoy } from '../data/ialaBData';
import type { BuoyDef } from '../data/ialaBData';
import { getLightState } from '../engine/lightEngine';
import {
  DIFFICULTY_LABEL,
  THROTTLES,
  createSim,
  generateScenario,
  normDeg,
  scorePercent,
  stepSim,
} from '../engine/scenario';
import type { Difficulty, Mark, Scenario, SimState } from '../engine/scenario';

interface Props {
  onFinish?: (difficulty: Difficulty, score: number) => void;
}

const VIEW_W = 420;
const VIEW_H = 520;

function newSeed(): number {
  return Math.floor(Math.random() * 1e9);
}

function markSymbol(def: BuoyDef, lit: string | null): ReactElement {
  const fill = BODY_HEX[def.body.stripes[0]];
  const stroke = lit ?? '#0b132b';
  switch (def.id) {
    case 'lat-port':
      return <rect x={-4} y={-4} width={8} height={8} fill={fill} stroke={stroke} strokeWidth={1.5} />;
    case 'lat-stbd':
      return <polygon points="0,-5 5,4 -5,4" fill={fill} stroke={stroke} strokeWidth={1.5} />;
    case 'pref-port':
      return (
        <g>
          <polygon points="0,-6 6,5 -6,5" fill={BODY_HEX.red} stroke={stroke} strokeWidth={1.5} />
          <rect x={-4} y={-0.5} width={8} height={3} fill={BODY_HEX.green} />
        </g>
      );
    case 'pref-stbd':
      return (
        <g>
          <rect x={-5} y={-5} width={10} height={10} fill={BODY_HEX.green} stroke={stroke} strokeWidth={1.5} />
          <rect x={-5} y={-1.5} width={10} height={3} fill={BODY_HEX.red} />
        </g>
      );
    case 'isolated':
      return (
        <g>
          <circle r={5} fill="#14161a" stroke={stroke} strokeWidth={1.5} />
          <rect x={-5} y={-1.2} width={10} height={2.4} fill={BODY_HEX.red} />
        </g>
      );
    default:
      return (
        <g>
          <circle r={5} fill={BODY_HEX.yellow} stroke={stroke} strokeWidth={1.5} />
          <circle r={2.4} fill="#14161a" />
        </g>
      );
  }
}

const CARD_LABEL: Record<string, string> = { 'card-n': 'N', 'card-e': 'E', 'card-s': 'S', 'card-w': 'W' };

export default function TacticalChannelSim({ onFinish }: Props): ReactElement {
  const [difficulty, setDifficulty] = useState<Difficulty>('basic');
  const [seed, setSeed] = useState<number>(newSeed);
  const scn: Scenario = useMemo(() => generateScenario(seed, difficulty), [seed, difficulty]);
  const simRef = useRef<SimState>(createSim(scn));
  const [, setTick] = useState(0);
  const [paused, setPaused] = useState(false);
  const [showHints, setShowHints] = useState(true);
  const reportedRef = useRef(false);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const restart = useCallback(
    (nextSeed?: number) => {
      if (nextSeed !== undefined) {
        setSeed(nextSeed);
      }
      reportedRef.current = false;
      setPaused(false);
    },
    [],
  );

  useEffect(() => {
    simRef.current = createSim(scn);
    reportedRef.current = false;
    setTick((n) => n + 1);
  }, [scn]);

  // Bucle de simulación (requestAnimationFrame + performance.now)
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = () => {
      const now = performance.now();
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      const sim = simRef.current;
      if (!pausedRef.current && sim.status === 'running') {
        stepSim(scn, sim, dt);
        if (sim.status !== 'running' && !reportedRef.current) {
          reportedRef.current = true;
          onFinishRef.current?.(scn.difficulty, scorePercent(scn, sim));
        }
      }
      setTick((n) => (n + 1) % 1000000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [scn]);

  const order = useCallback((deltaDeg: number) => {
    const s = simRef.current;
    s.ordered = Math.round(normDeg(s.ordered + deltaDeg));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT')) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        order(e.shiftKey ? -10 : -2);
        e.preventDefault();
      } else if (e.key === 'ArrowRight') {
        order(e.shiftKey ? 10 : 2);
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [order]);

  const sim = simRef.current;
  const tMs = sim.t * 1000;
  const score = scorePercent(scn, sim);

  // Cámara centrada en el buque, norte arriba. Se dibuja con y invertida.
  const camX = sim.x;
  const camY = sim.y + 60;
  const sx = (x: number): number => VIEW_W / 2 + (x - camX);
  const sy = (y: number): number => VIEW_H / 2 - (y - camY);

  const visible = (m: { x: number; y: number }): boolean =>
    Math.abs(m.x - camX) < VIEW_W / 2 + 20 && Math.abs(m.y - camY) < VIEW_H / 2 + 20;

  const channelLine = (fn: (y: number) => number): string => {
    const pts: string[] = [];
    for (let y = camY - VIEW_H / 2 - 20; y <= camY + VIEW_H / 2 + 20; y += 20) {
      pts.push(`${sx(fn(y)).toFixed(1)},${sy(y).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  const lightOf = (m: Mark): string | null => {
    const st = getLightState(m.rhythm, tMs + m.phaseMs);
    return st.on && st.color ? LIGHT_HEX[st.color] : null;
  };

  const statusText =
    sim.status === 'completed' ? 'RECALADA COMPLETADA' : sim.status === 'grounded' ? 'VARADURA' : 'EN NAVEGACIÓN';

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,460px)_1fr]">
      <div className="flex flex-col gap-2">
        <div className="relative overflow-hidden border border-panel bg-[#050b1c]">
          <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} className="block w-full touch-none" role="img" aria-label="Carta electrónica">
            <defs>
              <pattern id="grid" width="50" height="50" patternUnits="userSpaceOnUse">
                <path d="M50 0H0V50" fill="none" stroke="#10204a" strokeWidth={0.6} />
              </pattern>
            </defs>
            <rect width={VIEW_W} height={VIEW_H} fill="#050b1c" />
            <rect width={VIEW_W} height={VIEW_H} fill="url(#grid)" />

            {/* Sectores de agua profunda (canal) */}
            {showHints ? (
              <g fill="none" strokeLinecap="round">
                <polyline points={channelLine(scn.centerMain)} stroke="#1a3a66" strokeWidth={scn.halfWidth * 2 + 20} opacity={0.35} />
                {scn.junction ? (
                  <polyline points={channelLine(scn.centerSec)} stroke="#1a3a66" strokeWidth={scn.halfWidth * 2 + 20} opacity={0.35} />
                ) : null}
              </g>
            ) : null}

            {/* Línea de recalada y de arranque */}
            <line x1={0} x2={VIEW_W} y1={sy(scn.length)} y2={sy(scn.length)} stroke="#fca311" strokeDasharray="6 4" strokeWidth={1} opacity={0.7} />
            <text x={8} y={sy(scn.length) - 4} fontSize={9} fill="#fca311" fontFamily="ui-monospace, monospace">
              PUERTO
            </text>

            {/* Peligros */}
            {scn.hazards.map((h) =>
              visible(h) ? (
                <g key={h.id}>
                  <circle cx={sx(h.x)} cy={sy(h.y)} r={h.r} fill="#3a1010" stroke="#d62828" strokeWidth={1} strokeDasharray="3 2" />
                  <text x={sx(h.x)} y={sy(h.y) + 3} textAnchor="middle" fontSize={8} fill="#ff6b6b" fontFamily="ui-monospace, monospace">
                    +
                  </text>
                </g>
              ) : null,
            )}

            {/* Marcas */}
            {scn.marks.map((m) => {
              if (!visible(m)) {
                return null;
              }
              const def = getBuoy(m.buoyId);
              const lit = lightOf(m);
              const x = sx(m.x);
              const y = sy(m.y);
              return (
                <g key={m.id} transform={`translate(${x} ${y})`}>
                  {lit ? <circle r={14} fill={lit} opacity={0.35} /> : null}
                  {markSymbol(def, lit)}
                  {CARD_LABEL[def.id] ? (
                    <text x={9} y={-6} fontSize={9} fill="#fca311" fontFamily="ui-monospace, monospace" fontWeight={700}>
                      {CARD_LABEL[def.id]}
                    </text>
                  ) : null}
                </g>
              );
            })}

            {/* Línea de rumbo y buque */}
            <g transform={`translate(${sx(sim.x)} ${sy(sim.y)})`}>
              <line
                x1={0}
                y1={0}
                x2={Math.sin((sim.ordered * Math.PI) / 180) * 70}
                y2={-Math.cos((sim.ordered * Math.PI) / 180) * 70}
                stroke="#fca311"
                strokeDasharray="4 3"
                strokeWidth={1}
                opacity={0.8}
              />
              <g transform={`rotate(${sim.heading})`}>
                <polygon points="0,-11 5,8 0,5 -5,8" fill="#e8eefc" stroke="#fca311" strokeWidth={1.2} />
              </g>
            </g>

            <text x={8} y={16} fontSize={10} fill="#fca311" fontFamily="ui-monospace, monospace">
              {statusText}
            </text>
            <g transform={`translate(${VIEW_W - 26} 26)`}>
              <circle r={14} fill="none" stroke="#2a3558" />
              <text y={-17} textAnchor="middle" fontSize={8} fill="#fca311" fontFamily="ui-monospace, monospace">
                N
              </text>
              <line y1={-12} y2={12} stroke="#6f7ea3" />
              <line x1={-12} x2={12} stroke="#6f7ea3" />
            </g>
          </svg>

          {sim.status !== 'running' ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-deep/85 p-4 text-center">
              <div className="font-mono text-xs uppercase tracking-widest text-gold">{statusText}</div>
              <div className="text-4xl font-bold text-slate-100">{score}%</div>
              <div className="text-sm text-slate-300">Puntaje de maniobra</div>
              <div className="flex gap-2">
                <button type="button" onClick={() => restart(newSeed())} className="bg-gold px-4 py-2 text-sm font-bold text-deep">
                  Nuevo escenario
                </button>
                <button
                  type="button"
                  onClick={() => {
                    simRef.current = createSim(scn);
                    restart();
                  }}
                  className="border border-panel px-4 py-2 text-sm text-slate-200"
                >
                  Repetir
                </button>
              </div>
            </div>
          ) : null}
        </div>

        <div className="grid grid-cols-4 gap-px bg-panel font-mono text-[11px]">
          <Telemetry label="RUMBO" value={`${String(Math.round((sim.heading + 360) % 360)).padStart(3, '0')}°`} />
          <Telemetry label="ORDENADO" value={`${String(Math.round((sim.ordered + 360) % 360)).padStart(3, '0')}°`} gold />
          <Telemetry label="VEL" value={`${sim.speed.toFixed(0)} u/s`} />
          <Telemetry label="PUNTAJE" value={`${score}%`} />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <div className="border border-panel bg-deep p-3">
          <div className="mb-2 text-[10px] uppercase tracking-widest text-gold">Gobierno</div>
          <div className="flex flex-wrap gap-2 text-sm">
            {[-10, -2, 2, 10].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => order(d)}
                className="min-w-[3.5rem] border border-panel px-3 py-2 font-mono text-slate-100 hover:border-gold"
              >
                {d < 0 ? `◄ ${-d}°` : `${d}° ►`}
              </button>
            ))}
            <button type="button" onClick={() => (simRef.current.ordered = Math.round(scn.startHeading))} className="border border-panel px-3 py-2 text-slate-300 hover:border-gold">
              Rumbo inicial
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            {THROTTLES.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => (simRef.current.throttle = t.value)}
                className={`border px-3 py-1.5 ${sim.throttle === t.value ? 'border-gold bg-gold font-bold text-deep' : 'border-panel text-slate-300'}`}
              >
                {t.label}
              </button>
            ))}
            <button type="button" onClick={() => setPaused((p) => !p)} className="border border-panel px-3 py-1.5 text-slate-300">
              {paused ? 'Reanudar' : 'Pausa'}
            </button>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">Teclado: ← → (2°) · Shift + ← → (10°).</p>
        </div>

        <div className="border border-panel bg-deep p-3 text-xs">
          <div className="mb-2 text-[10px] uppercase tracking-widest text-gold">Escenario</div>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(DIFFICULTY_LABEL) as Difficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setDifficulty(d);
                  setSeed(newSeed());
                }}
                className={`border px-3 py-1.5 text-left ${difficulty === d ? 'border-gold text-gold' : 'border-panel text-slate-300'}`}
              >
                {DIFFICULTY_LABEL[d]}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={() => restart(newSeed())} className="border border-panel px-3 py-1.5 text-slate-300 hover:border-gold">
              Nuevo escenario
            </button>
            <label className="flex items-center gap-2 text-slate-400">
              <input type="checkbox" checked={showHints} onChange={(e) => setShowHints(e.target.checked)} className="accent-[#FCA311]" />
              Mostrar canal
            </label>
          </div>
        </div>

        <div className="border border-panel bg-deep">
          <div className="border-b border-panel px-3 py-2 text-[10px] uppercase tracking-widest text-gold">Evaluación de maniobra</div>
          <ul className="max-h-72 divide-y divide-panel overflow-y-auto">
            {sim.events.map((e) => (
              <li key={e.id} className="flex gap-3 px-3 py-2 text-sm">
                <span
                  className={`mt-1 h-2.5 w-2.5 shrink-0 ${
                    e.kind === 'ok' ? 'bg-emerald-400' : e.kind === 'warn' ? 'bg-gold' : e.kind === 'fail' ? 'bg-red-500' : 'bg-slate-500'
                  }`}
                />
                <div>
                  <div className="font-semibold text-slate-100">{e.title}</div>
                  <div className="text-slate-400">{e.text}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function Telemetry({ label, value, gold = false }: { label: string; value: string; gold?: boolean }): ReactElement {
  return (
    <div className="bg-deep px-2 py-2">
      <div className="text-[9px] tracking-widest text-slate-500">{label}</div>
      <div className={gold ? 'text-gold' : 'text-slate-100'}>{value}</div>
    </div>
  );
}
