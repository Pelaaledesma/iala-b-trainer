/**
 * Visualizador de luces de buques según el RIPPA.
 * Muestra la configuración de luces vista desde una marcación relativa
 * ajustable, aplicando los arcos de visibilidad reglamentarios.
 */
import { useId, useState } from 'react';
import type { ReactElement } from 'react';
import { LIGHT_HEX } from '../data/ialaBData';
import {
  GROUP_LABEL,
  SECTORS,
  apparentU,
  describeAspect,
  normalizeAngle,
  visibleLights,
} from '../data/rippaData';
import type { ShipSituation } from '../data/rippaData';

const BASE_Y = 226;
const SCALE = 7.2;
const CX = 320;

interface Props {
  situation: ShipSituation;
  /** Oculta textos de nombre/regla (modo examen) */
  hideInfo?: boolean;
  /** Marcación inicial en grados (0 = proa, 90 = estribor, 180 = popa) */
  initialBearing?: number;
  /** Estado inicial de arrancada */
  initialWay?: boolean;
  /** Bloquea los controles de marcación y arrancada */
  locked?: boolean;
}

export default function ShipLightsVisualizer({
  situation,
  hideInfo = false,
  initialBearing = 0,
  initialWay = true,
  locked = false,
}: Props): ReactElement {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [bearing, setBearing] = useState(initialBearing);
  const [way, setWay] = useState(initialWay);
  const [hullOutline, setHullOutline] = useState(false);

  const b = normalizeAngle(bearing);
  const lights = visibleLights(situation, way, b).slice().sort((x, y) => x.h - y.h);

  // Silueta del casco proyectada con la misma transformación que las luces
  const corners = [
    { s: 0, f: 20 },
    { s: 5.5, f: 12 },
    { s: 5.5, f: -18 },
    { s: -5.5, f: -18 },
    { s: -5.5, f: 12 },
  ].map((c) => apparentU({ id: 'c', kind: 'allround', color: 'W', s: c.s, f: c.f, h: 0 }, b));
  const hullL = CX + Math.min(...corners) * SCALE;
  const hullR = CX + Math.max(...corners) * SCALE;

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-hidden border border-panel bg-black">
        <svg viewBox="0 0 640 300" className="block w-full" role="img" aria-label="Luces del buque en la noche">
          <defs>
            <linearGradient id={`sky${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#01030a" />
              <stop offset="100%" stopColor="#0a1430" />
            </linearGradient>
            <linearGradient id={`sea${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#050b1d" />
              <stop offset="100%" stopColor="#01040c" />
            </linearGradient>
            {(['W', 'R', 'G', 'Y'] as const).map((c) => (
              <radialGradient key={c} id={`g${c}${uid}`}>
                <stop offset="0%" stopColor={LIGHT_HEX[c]} stopOpacity={0.95} />
                <stop offset="30%" stopColor={LIGHT_HEX[c]} stopOpacity={0.45} />
                <stop offset="100%" stopColor={LIGHT_HEX[c]} stopOpacity={0} />
              </radialGradient>
            ))}
          </defs>
          <rect x={0} y={0} width={640} height={BASE_Y - 20} fill={`url(#sky${uid})`} />
          <rect x={0} y={BASE_Y - 20} width={640} height={300 - BASE_Y + 20} fill={`url(#sea${uid})`} />
          <line x1={0} y1={BASE_Y - 20} x2={640} y2={BASE_Y - 20} stroke="#16254a" strokeWidth={1} />

          {hullOutline ? (
            <rect
              x={hullL}
              y={BASE_Y - 6 * SCALE * 0.5}
              width={Math.max(hullR - hullL, 4)}
              height={6 * SCALE * 0.5}
              fill="#0c1426"
              stroke="#33415f"
              strokeWidth={1}
            />
          ) : null}

          {lights.map((l) => {
            const x = CX + apparentU(l, b) * SCALE;
            const y = BASE_Y - l.h * SCALE * 0.9;
            return (
              <g key={l.id}>
                <circle cx={x} cy={y} r={26} fill={`url(#g${l.color}${uid})`} />
                <circle cx={x} cy={y} r={4.2} fill={LIGHT_HEX[l.color]} />
                <circle cx={x} cy={y} r={1.8} fill="#ffffff" opacity={0.9} />
              </g>
            );
          })}

          <polygon points={`0,${BASE_Y + 4} 640,${BASE_Y + 4} 640,300 0,300`} fill="#02050f" opacity={0.55} />

          <text x={12} y={20} fontSize={11} fill="#fca311" fontFamily="ui-monospace, monospace">
            NOCHE · {describeAspect(b).toUpperCase()} · {Math.round(b)}°
          </text>
          {lights.length === 0 ? (
            <text x={CX} y={150} textAnchor="middle" fontSize={12} fill="#6f7ea3" fontFamily="ui-monospace, monospace">
              Sin luces visibles desde esta marcación
            </text>
          ) : null}
        </svg>
      </div>

      {locked ? null : (
        <div className="flex flex-col gap-3 text-xs">
          <label className="flex flex-col gap-1">
            <span className="uppercase tracking-widest text-gold">
              Marcación del observador: {Math.round(b)}° · {describeAspect(b)}
            </span>
            <input
              type="range"
              min={-180}
              max={180}
              step={1}
              value={b}
              onChange={(e) => setBearing(Number(e.target.value))}
              className="w-full accent-[#FCA311]"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {[
              { label: 'Proa', v: 0 },
              { label: 'Estribor', v: 90 },
              { label: 'Popa', v: 180 },
              { label: 'Babor', v: -90 },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setBearing(p.v)}
                className="border border-panel px-3 py-1.5 text-slate-300 hover:text-gold"
              >
                {p.label}
              </button>
            ))}
            {situation.hasWayToggle ? (
              <button
                type="button"
                onClick={() => setWay((w) => !w)}
                className={`border px-3 py-1.5 ${way ? 'border-gold bg-gold font-bold text-deep' : 'border-panel text-slate-300'}`}
              >
                {situation.wayLabel}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setHullOutline((h) => !h)}
              className={`border px-3 py-1.5 ${hullOutline ? 'border-gold text-gold' : 'border-panel text-slate-300'}`}
            >
              Silueta del casco
            </button>
          </div>
        </div>
      )}

      {hideInfo ? null : (
        <div className="grid gap-px border border-panel bg-panel text-sm">
          <div className="bg-deep p-3">
            <div className="text-[10px] uppercase tracking-widest text-gold">
              {GROUP_LABEL[situation.group]} · {situation.rule} RIPPA
            </div>
            <div className="mt-1 font-semibold text-slate-100">{situation.name}</div>
            <p className="mt-1 text-slate-300">{situation.summary}</p>
          </div>
          <div className="bg-deep p-3 font-mono text-[11px] text-slate-400">
            Arcos: luz de tope {SECTORS.masthead}° · luces de costado {SECTORS.side}° cada una · luz de alcance{' '}
            {SECTORS.stern}° · todo horizonte 360°
          </div>
        </div>
      )}
    </div>
  );
}
