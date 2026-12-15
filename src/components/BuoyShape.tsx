/**
 * Dibujo vectorial de una baliza IALA. El origen local (0,0) es la línea de
 * flotación en el eje de la baliza; el eje Y negativo apunta hacia arriba.
 */
import { useId } from 'react';
import type { ReactElement } from 'react';
import { BODY_HEX, LIGHT_HEX } from '../data/ialaBData';
import type { BodyColor, BuoyDef, HullShape, LightColor, TopmarkType } from '../data/ialaBData';

interface Geo {
  path: string;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

function hullGeo(shape: HullShape): Geo {
  switch (shape) {
    case 'can':
      return { path: 'M-28,-72 H28 V6 H-28 Z', x0: -28, x1: 28, y0: -72, y1: 6 };
    case 'cone':
      return { path: 'M-6,-96 H6 L34,6 H-34 Z', x0: -34, x1: 34, y0: -96, y1: 6 };
    case 'pillar':
      return {
        path: 'M-26,6 L-26,-34 L-8,-34 L-8,-120 L8,-120 L8,-34 L26,-34 L26,6 Z',
        x0: -26,
        x1: 26,
        y0: -120,
        y1: 6,
      };
    case 'spar':
      return { path: 'M-6,-140 H6 V6 H-6 Z', x0: -6, x1: 6, y0: -140, y1: 6 };
    case 'sphere':
    default:
      return {
        path: 'M-34,-30 a34,34 0 1,0 68,0 a34,34 0 1,0 -68,0 Z',
        x0: -34,
        x1: 34,
        y0: -64,
        y1: 4,
      };
  }
}

function stripeWeights(n: number): number[] {
  if (n === 1) {
    return [1];
  }
  if (n === 2) {
    return [0.5, 0.5];
  }
  if (n === 3) {
    return [0.3, 0.4, 0.3];
  }
  return Array.from({ length: n }, () => 1 / n);
}

const OUTLINE = '#6b7686';

interface TopmarkOut {
  node: ReactElement;
  height: number;
}

function drawTopmark(type: TopmarkType, color: BodyColor, base: number): TopmarkOut {
  const fill = BODY_HEX[color];
  const common = { fill, stroke: OUTLINE, strokeWidth: 1 };
  const coneUp = (b: number, key: string) => (
    <polygon key={key} points={`-13,${b} 13,${b} 0,${b - 24}`} {...common} />
  );
  const coneDown = (b: number, key: string) => (
    <polygon key={key} points={`-13,${b - 24} 13,${b - 24} 0,${b}`} {...common} />
  );
  switch (type) {
    case 'cylinder':
      return {
        node: <rect x={-10} y={base - 26} width={20} height={26} {...common} />,
        height: 26,
      };
    case 'cone-up':
      return { node: coneUp(base, 'c'), height: 24 };
    case 'two-cones-up':
      return { node: <g>{coneUp(base, 'a')}{coneUp(base - 26, 'b')}</g>, height: 50 };
    case 'two-cones-down':
      return { node: <g>{coneDown(base, 'a')}{coneDown(base - 26, 'b')}</g>, height: 50 };
    case 'cones-base-together':
      return { node: <g>{coneDown(base, 'a')}{coneUp(base - 26, 'b')}</g>, height: 50 };
    case 'cones-point-together':
      return { node: <g>{coneUp(base, 'a')}{coneDown(base - 26, 'b')}</g>, height: 50 };
    case 'two-spheres':
      return {
        node: (
          <g>
            <circle cx={0} cy={base - 11} r={11} {...common} />
            <circle cx={0} cy={base - 35} r={11} {...common} />
          </g>
        ),
        height: 46,
      };
    case 'sphere':
      return { node: <circle cx={0} cy={base - 14} r={14} {...common} />, height: 28 };
    case 'x-cross':
      return {
        node: (
          <g stroke={fill} strokeWidth={6} strokeLinecap="butt">
            <line x1={-14} y1={base - 2} x2={14} y2={base - 30} />
            <line x1={14} y1={base - 2} x2={-14} y2={base - 30} />
          </g>
        ),
        height: 32,
      };
    case 'upright-cross':
    default:
      return {
        node: (
          <g stroke={fill} strokeWidth={6} strokeLinecap="butt">
            <line x1={0} y1={base} x2={0} y2={base - 34} />
            <line x1={-14} y1={base - 20} x2={14} y2={base - 20} />
          </g>
        ),
        height: 34,
      };
  }
}

interface Props {
  def: BuoyDef;
  hull?: HullShape;
  night?: boolean;
  lightOn?: boolean;
  lightColor?: LightColor | null;
  /** Dibuja el alcance luminoso (halo) cuando la luz está encendida */
  glow?: boolean;
  /** Oscuridad total: solo se ve la luz, nada del cuerpo ni la marca de tope */
  blackout?: boolean;
}

export default function BuoyShape({
  def,
  hull,
  night = false,
  lightOn = false,
  lightColor = null,
  glow = true,
  blackout = false,
}: Props): ReactElement {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9]/g, '');
  const geo = hullGeo(hull ?? def.hull);
  const bodyHeight = geo.y1 - geo.y0;
  const bodyWidth = geo.x1 - geo.x0;
  const horizontal = def.body.orientation === 'horizontal';
  const weights = stripeWeights(def.body.stripes.length);

  let cursor = horizontal ? geo.y0 : geo.x0;
  const stripes = def.body.stripes.map((c, i) => {
    const size = (horizontal ? bodyHeight : bodyWidth) * weights[i];
    const rect = horizontal ? (
      <rect key={i} x={geo.x0 - 1} y={cursor} width={bodyWidth + 2} height={size + 0.6} fill={BODY_HEX[c]} />
    ) : (
      <rect key={i} x={cursor} y={geo.y0 - 1} width={size + 0.6} height={bodyHeight + 2} fill={BODY_HEX[c]} />
    );
    cursor += size;
    return rect;
  });

  const markBase = geo.y0 - 8;
  const topmark = def.topmark ? drawTopmark(def.topmark, def.topmarkColor, markBase) : null;
  const markTop = topmark ? markBase - topmark.height : markBase;
  const lanternY = markTop - 18;
  const dimOpacity = blackout ? 0 : night ? 0.1 : 1;
  const lensColor = lightOn && lightColor ? LIGHT_HEX[lightColor] : '#2b313d';

  return (
    <g>
      <defs>
        <clipPath id={`clip${uid}`}>
          <path d={geo.path} />
        </clipPath>
        <radialGradient id={`glow${uid}`}>
          <stop offset="0%" stopColor={lensColor} stopOpacity={0.95} />
          <stop offset="25%" stopColor={lensColor} stopOpacity={0.55} />
          <stop offset="100%" stopColor={lensColor} stopOpacity={0} />
        </radialGradient>
      </defs>

      <g opacity={dimOpacity}>
        <g clipPath={`url(#clip${uid})`}>{stripes}</g>
        <path d={geo.path} fill="none" stroke={OUTLINE} strokeWidth={1} />
      </g>

      <line x1={0} y1={geo.y0} x2={0} y2={lanternY + 8} stroke="#39414f" strokeWidth={3} opacity={dimOpacity} />
      {topmark ? <g opacity={dimOpacity}>{topmark.node}</g> : null}

      <g>
        <rect x={-8} y={lanternY - 2} width={16} height={20} rx={2} fill="#1b202a" stroke="#4a5363" strokeWidth={1} opacity={blackout ? 0 : night ? 0.5 : 1} />
        {lightOn && lightColor && glow ? (
          <circle cx={0} cy={lanternY + 8} r={night ? 74 : 46} fill={`url(#glow${uid})`} />
        ) : null}
        <circle cx={0} cy={lanternY + 8} r={5.5} fill={lensColor} />
        {lightOn && lightColor ? (
          <circle cx={0} cy={lanternY + 8} r={2.4} fill="#ffffff" opacity={0.9} />
        ) : null}
      </g>
    </g>
  );
}
