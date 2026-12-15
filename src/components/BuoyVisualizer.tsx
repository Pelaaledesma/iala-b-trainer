/**
 * Visualizador de una baliza IALA B sobre un horizonte marítimo.
 * Conmutador día/noche, velocidad 1x/2x y osciloscopio lumínico en vivo.
 */
import { useEffect, useId, useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import {
  CATEGORY_LABEL,
  HULL_LABEL,
  LIGHT_HEX,
  LIGHT_NAME,
  TOPMARK_LABEL,
} from '../data/ialaBData';
import type { BodyColor, BuoyDef, HullShape, RhythmSpec } from '../data/ialaBData';
import { dutyCycle, countFlashes, getLightState, sampleTrace, useSimClock } from '../engine/lightEngine';
import BuoyShape from './BuoyShape';

const COLOR_ES: Record<BodyColor, string> = {
  green: 'verde',
  red: 'roja',
  black: 'negra',
  yellow: 'amarilla',
  white: 'blanca',
  blue: 'azul',
};

/** Estrellas deterministas para la escena nocturna. */
const STARS: Array<{ x: number; y: number; r: number }> = (() => {
  let seed = 7;
  const rnd = (): number => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  return Array.from({ length: 46 }, () => ({ x: rnd() * 640, y: rnd() * 160, r: 0.5 + rnd() * 1.1 }));
})();

function bodyText(def: BuoyDef): string {
  const names = def.body.stripes.map((c) => COLOR_ES[c]);
  if (names.length === 1) {
    return `Totalmente ${names[0]}`;
  }
  const uniq = Array.from(new Set(names));
  const dir = def.body.orientation === 'horizontal' ? 'franjas horizontales' : 'franjas verticales';
  return `${dir} (${uniq.join(' / ')})`;
}

interface OscilloscopeProps {
  rhythm: RhythmSpec;
  timeMs: number;
  /** Oculta el código del ritmo (modo examen) */
  hideCode: boolean;
}

function Oscilloscope({ rhythm, timeMs, hideCode }: OscilloscopeProps): ReactElement {
  const windowMs = Math.min(Math.max(rhythm.periodMs * 2, 4000), 30000);
  const x0 = 10;
  const w = 620;
  const k = w / windowMs;
  const t0 = timeMs - windowMs;
  const spans = sampleTrace(rhythm, t0, timeMs);
  const stepS = windowMs / 1000 <= 10 ? 1 : windowMs / 1000 <= 20 ? 2 : 5;
  const stepMs = stepS * 1000;
  const ticks: number[] = [];
  for (let t = Math.ceil(t0 / stepMs) * stepMs; t <= timeMs; t += stepMs) {
    ticks.push(t);
  }
  const state = getLightState(rhythm, timeMs);
  const cycleY = 118;

  let acc = 0;
  const cycleRects = rhythm.segments.map((s, i) => {
    const rx = x0 + (acc / rhythm.periodMs) * w;
    const rw = (s.ms / rhythm.periodMs) * w;
    acc += s.ms;
    return (
      <g key={i}>
        <rect
          x={rx}
          y={cycleY}
          width={Math.max(rw, 0.8)}
          height={16}
          fill={s.on && s.color ? LIGHT_HEX[s.color] : '#0b132b'}
          opacity={s.on ? 0.95 : 1}
        />
        {s.on && rw > 26 ? (
          <text x={rx + rw / 2} y={cycleY + 12} textAnchor="middle" fontSize={9} fill="#0b132b" fontWeight={700}>
            {(s.ms / 1000).toFixed(1)}s
          </text>
        ) : null}
      </g>
    );
  });

  return (
    <svg viewBox="0 0 640 146" className="w-full" role="img" aria-label="Osciloscopio lumínico">
      <rect x={0} y={0} width={640} height={146} fill="#070d20" />
      {ticks.map((t) => {
        const x = x0 + (t - t0) * k;
        return (
          <g key={t}>
            <line x1={x} y1={14} x2={x} y2={78} stroke="#1c2541" strokeWidth={1} />
            <text x={x} y={90} textAnchor="middle" fontSize={8.5} fill="#6f7ea3" fontFamily="ui-monospace, monospace">
              {t / 1000}s
            </text>
          </g>
        );
      })}
      <line x1={x0} y1={74} x2={x0 + w} y2={74} stroke="#2a3558" strokeWidth={1} />
      {spans
        .filter((s) => s.on)
        .map((s, i) => (
          <rect
            key={i}
            x={x0 + s.startMs * k}
            y={20}
            width={Math.max((s.endMs - s.startMs) * k, 0.8)}
            height={54}
            fill={s.color ? LIGHT_HEX[s.color] : '#fff'}
            opacity={0.92}
          />
        ))}
      <line x1={x0 + w} y1={10} x2={x0 + w} y2={80} stroke="#fca311" strokeWidth={1.5} />
      <text x={x0} y={10} fontSize={9} fill="#fca311" fontFamily="ui-monospace, monospace">
        OSCILOSCOPIO · ventana {windowMs / 1000}s
      </text>

      <text x={x0} y={cycleY - 5} fontSize={9} fill="#fca311" fontFamily="ui-monospace, monospace">
        CICLO {rhythm.periodMs / 1000}s{hideCode ? '' : ` · ${rhythm.code}`}
      </text>
      {cycleRects}
      <rect x={x0} y={cycleY} width={w} height={16} fill="none" stroke="#2a3558" />
      <line
        x1={x0 + (state.cycleMs / rhythm.periodMs) * w}
        y1={cycleY - 3}
        x2={x0 + (state.cycleMs / rhythm.periodMs) * w}
        y2={cycleY + 19}
        stroke="#fca311"
        strokeWidth={2}
      />
    </svg>
  );
}

interface Props {
  def: BuoyDef;
  /** Si es true oculta el texto de regla/significado (modo examen). */
  hideInfo?: boolean;
  /** Fuerza el modo noche y oculta el conmutador. */
  forceNight?: boolean;
  /** Ritmo fijo (modo examen). Si no se pasa, el usuario puede elegir. */
  fixedRhythm?: RhythmSpec;
  /** Oculta osciloscopio y lecturas de luz (examen diurno) */
  hideScope?: boolean;
}

export default function BuoyVisualizer({ def, hideInfo = false, forceNight, fixedRhythm, hideScope = false }: Props): ReactElement {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [nightState, setNight] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [paused, setPaused] = useState(false);
  const [optIdx, setOptIdx] = useState(0);
  const [hull, setHull] = useState<HullShape>(def.hull);
  const { timeMs, reset } = useSimClock(speed, !paused);

  useEffect(() => {
    setOptIdx(0);
    setHull(def.hull);
    reset();
  }, [def.id, def.hull, reset]);

  const night = forceNight ?? nightState;
  const options = useMemo(() => (def.lightOptions.length ? def.lightOptions : [def.light]), [def]);
  const rhythm = fixedRhythm ?? options[Math.min(optIdx, options.length - 1)];
  const state = getLightState(rhythm, timeMs);
  const hulls: HullShape[] = [def.hull, ...def.hullAlternatives.filter((h) => h !== def.hull)];

  const bob = Math.sin(timeMs / 700) * 2.5;
  const tilt = Math.sin(timeMs / 1100) * 1.4;
  const waterTop = 268;
  const wavePts: string[] = [];
  for (let x = 0; x <= 640; x += 16) {
    wavePts.push(`${x},${(waterTop + 3 * Math.sin((x + timeMs / 14) / 24)).toFixed(1)}`);
  }
  const waterPoly = `${wavePts.join(' ')} 640,330 0,330`;

  const seaFar = night ? '#050c1f' : '#2c6f9c';
  const seaNear = night ? '#020510' : '#0d3a5f';

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-hidden border border-panel bg-black">
        <svg viewBox="0 0 640 330" className="block w-full" role="img" aria-label={`Escena: ${def.name}`}>
          <defs>
            <linearGradient id={`sky${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={night ? '#02050d' : '#5f9fd4'} />
              <stop offset="100%" stopColor={night ? '#0b1632' : '#d6e9f6'} />
            </linearGradient>
            <linearGradient id={`sea${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={seaFar} />
              <stop offset="100%" stopColor={seaNear} />
            </linearGradient>
            <radialGradient id={`refl${uid}`}>
              <stop offset="0%" stopColor={state.color ? LIGHT_HEX[state.color] : '#000'} stopOpacity={0.55} />
              <stop offset="100%" stopColor={state.color ? LIGHT_HEX[state.color] : '#000'} stopOpacity={0} />
            </radialGradient>
          </defs>

          <rect x={0} y={0} width={640} height={172} fill={`url(#sky${uid})`} />
          {night
            ? STARS.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#cfd8ff" opacity={0.75} />)
            : null}
          {night ? (
            <circle cx={520} cy={52} r={14} fill="#e8ecf8" opacity={0.85} />
          ) : (
            <circle cx={520} cy={58} r={22} fill="#fff6d0" opacity={0.95} />
          )}
          <rect x={0} y={172} width={640} height={158} fill={`url(#sea${uid})`} />
          <line x1={0} y1={172} x2={640} y2={172} stroke={night ? '#16254a' : '#a9cde6'} strokeWidth={1.2} />

          {[196, 214, 234, 252].map((y, i) => (
            <path
              key={y}
              d={`M${-40 + ((timeMs / (30 + i * 9)) % 60)},${y} q15,-3 30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0`}
              fill="none"
              stroke={night ? '#0d1a3a' : '#5f9cc6'}
              strokeWidth={1}
              opacity={0.7}
            />
          ))}

          {night && state.on && state.color && !hideScope ? (
            <ellipse cx={320} cy={waterTop + 24} rx={120} ry={22} fill={`url(#refl${uid})`} />
          ) : null}

          <g transform={`translate(320 ${waterTop + bob}) rotate(${tilt}) scale(1.18)`}>
            <BuoyShape def={def} hull={hull} night={night} lightOn={state.on && !hideScope} lightColor={hideScope ? null : state.color} blackout={hideInfo && forceNight === true} />
          </g>

          <polygon points={waterPoly} fill={night ? '#030816' : '#0f4670'} opacity={0.94} />
          <polyline
            points={wavePts.join(' ')}
            fill="none"
            stroke={night ? '#12224a' : '#8fc0de'}
            strokeWidth={1.2}
            opacity={0.8}
          />

          <text x={12} y={22} fontSize={11} fill={night ? '#fca311' : '#0b132b'} fontFamily="ui-monospace, monospace">
            {night ? 'NOCHE · solo luz' : 'DÍA · forma, color y marca de tope'}
          </text>
        </svg>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        {forceNight === undefined ? (
          <div className="flex border border-panel">
            <button
              type="button"
              onClick={() => setNight(false)}
              className={`px-3 py-1.5 ${!night ? 'bg-gold text-deep font-bold' : 'text-slate-300'}`}
            >
              Día
            </button>
            <button
              type="button"
              onClick={() => setNight(true)}
              className={`px-3 py-1.5 ${night ? 'bg-gold text-deep font-bold' : 'text-slate-300'}`}
            >
              Noche
            </button>
          </div>
        ) : null}
        <div className="flex border border-panel">
          {([1, 2] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSpeed(s)}
              className={`px-3 py-1.5 font-mono ${speed === s ? 'bg-gold text-deep font-bold' : 'text-slate-300'}`}
            >
              {s}x
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          className="border border-panel px-3 py-1.5 text-slate-300"
        >
          {paused ? 'Reanudar' : 'Pausa'}
        </button>
        <button type="button" onClick={reset} className="border border-panel px-3 py-1.5 text-slate-300">
          Reiniciar ciclo
        </button>
        {!hideInfo && hulls.length > 1 ? (
          <select
            value={hull}
            onChange={(e) => setHull(e.target.value as HullShape)}
            className="border border-panel bg-deep px-2 py-1.5 text-slate-200"
            aria-label="Forma de casco"
          >
            {hulls.map((h) => (
              <option key={h} value={h}>
                {HULL_LABEL[h]}
              </option>
            ))}
          </select>
        ) : null}
        {!fixedRhythm && options.length > 1 ? (
          <select
            value={optIdx}
            onChange={(e) => {
              setOptIdx(Number(e.target.value));
              reset();
            }}
            className="border border-panel bg-deep px-2 py-1.5 font-mono text-slate-200"
            aria-label="Ritmo lumínico"
          >
            {options.map((o, i) => (
              <option key={o.code} value={i}>
                {o.code}
              </option>
            ))}
          </select>
        ) : null}
      </div>

      {hideScope ? null : (
      <div className="border border-panel bg-deep">
        <Oscilloscope rhythm={rhythm} timeMs={timeMs} hideCode={hideInfo} />
        <div className="grid grid-cols-2 gap-px bg-panel font-mono text-[11px] sm:grid-cols-4">
          <Readout label="LUZ" value={state.on ? LIGHT_NAME[state.color ?? 'W'].toUpperCase() : 'OSCURIDAD'} active={state.on} />
          <Readout label="PERÍODO" value={`${rhythm.periodMs / 1000} s`} />
          <Readout label="DESTELLOS" value={String(countFlashes(rhythm))} />
          <Readout label="LUZ / CICLO" value={`${Math.round(dutyCycle(rhythm) * 100)} %`} />
        </div>
      </div>
      )}

      {hideInfo ? null : (
        <div className="grid gap-px border border-panel bg-panel text-sm sm:grid-cols-2">
          <Info label="Categoría" value={CATEGORY_LABEL[def.category]} />
          <Info label="Casco" value={`${HULL_LABEL[def.hull]} (alt.: ${def.hullAlternatives.map((h) => HULL_LABEL[h]).join(', ') || '—'})`} />
          <Info label="Cuerpo" value={bodyText(def)} />
          <Info label="Marca de tope" value={def.topmark ? TOPMARK_LABEL[def.topmark] : '—'} />
          <Info label="Característica" value={rhythm.code} mono />
          <Info label="Regla de gobierno" value={def.rule} />
          <div className="bg-deep p-3 sm:col-span-2">
            <div className="text-[10px] uppercase tracking-widest text-gold">Significado</div>
            <p className="mt-1 text-slate-200">{def.meaning}</p>
            <p className="mt-2 text-xs italic text-slate-400">{def.hint}</p>
          </div>
        </div>
      )}
    </div>
  );
}

function Readout({ label, value, active = false }: { label: string; value: string; active?: boolean }): ReactElement {
  return (
    <div className="bg-deep px-3 py-2">
      <div className="text-[9px] tracking-widest text-slate-500">{label}</div>
      <div className={active ? 'text-gold' : 'text-slate-200'}>{value}</div>
    </div>
  );
}

function Info({ label, value, mono = false }: { label: string; value: string; mono?: boolean }): ReactElement {
  return (
    <div className="bg-deep p-3">
      <div className="text-[10px] uppercase tracking-widest text-gold">{label}</div>
      <div className={`mt-1 text-slate-200 ${mono ? 'font-mono' : ''}`}>{value}</div>
    </div>
  );
}
