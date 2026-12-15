/**
 * Luces de buques según el RIPPA (Reglamento Internacional para Prevenir los
 * Abordajes en el Mar, COLREG 1972), Reglas 20 a 30.
 *
 * Sistema de coordenadas del buque (unidades relativas, eslora ≈ 40):
 *  s = desplazamiento lateral (+ estribor, − babor)
 *  f = posición longitudinal (+ proa, − popa)
 *  h = altura sobre la flotación
 */
import type { LightColor } from './ialaBData';

export type ShipLightKind = 'masthead' | 'sideG' | 'sideR' | 'stern' | 'towing' | 'allround';

export interface ShipLight {
  id: string;
  kind: ShipLightKind;
  color: LightColor;
  s: number;
  f: number;
  h: number;
}

export type ShipGroup = 'motor' | 'sail' | 'fishing' | 'tow' | 'restricted' | 'anchor' | 'special';

export const GROUP_LABEL: Record<ShipGroup, string> = {
  motor: 'Propulsión mecánica',
  sail: 'Vela',
  fishing: 'Pesca',
  tow: 'Remolque',
  restricted: 'Maniobra limitada',
  anchor: 'Fondeo / varada',
  special: 'Servicios especiales',
};

export interface ShipSituation {
  id: string;
  name: string;
  group: ShipGroup;
  /** Regla del RIPPA que lo establece */
  rule: string;
  summary: string;
  /** Luces siempre presentes */
  base: ShipLight[];
  /** Luces adicionales que se exhiben solo cuando el buque tiene arrancada */
  way: ShipLight[];
  hasWayToggle: boolean;
  wayLabel: string;
}

/** Arcos de visibilidad reglamentarios (Regla 21), marcación relativa en grados. */
export const SECTORS = {
  masthead: 225, // 112,5° a cada lado de la proa
  side: 112.5, // desde la proa hasta 22,5° a popa del través
  stern: 135, // 67,5° a cada lado de la popa
} as const;

/** Normaliza un ángulo a (−180, 180]. */
export function normalizeAngle(deg: number): number {
  let a = ((deg % 360) + 360) % 360;
  if (a > 180) {
    a -= 360;
  }
  return a;
}

/**
 * Indica si una luz es visible para un observador situado en la marcación
 * relativa `bearing` (0° = por la proa del buque observado, 90° = por su
 * estribor, 180° = por su popa).
 */
export function isLightVisible(kind: ShipLightKind, bearing: number): boolean {
  const b = normalizeAngle(bearing);
  const a = Math.abs(b);
  switch (kind) {
    case 'masthead':
      return a <= 112.5;
    case 'sideG':
      return b >= 0 && b <= 112.5;
    case 'sideR':
      return b <= 0 && b >= -112.5;
    case 'stern':
    case 'towing':
      return a >= 112.5;
    case 'allround':
    default:
      return true;
  }
}

/** Posición horizontal aparente de una luz para el observador (unidades). */
export function apparentU(light: ShipLight, bearing: number): number {
  const t = (normalizeAngle(bearing) * Math.PI) / 180;
  return -Math.cos(t) * light.s + Math.sin(t) * light.f;
}

export function describeAspect(bearing: number): string {
  const b = normalizeAngle(bearing);
  const a = Math.abs(b);
  if (a <= 5) {
    return 'Por la proa';
  }
  if (a >= 175) {
    return 'Por la popa';
  }
  const side = b > 0 ? 'estribor' : 'babor';
  if (a < 85) {
    return `Por la amura de ${side}`;
  }
  if (a <= 95) {
    return `Por el través de ${side}`;
  }
  return `Por la aleta de ${side}`;
}

/* ------------------------------------------------------------------ */
/* Constructores de luces                                              */
/* ------------------------------------------------------------------ */

const sides = (): ShipLight[] => [
  { id: 'sg', kind: 'sideG', color: 'G', s: 4.5, f: 10, h: 7 },
  { id: 'sr', kind: 'sideR', color: 'R', s: -4.5, f: 10, h: 7 },
];

const stern = (): ShipLight => ({ id: 'st', kind: 'stern', color: 'W', s: 0, f: -18, h: 7 });

const masthead = (id = 'mh', h = 16, f = 12): ShipLight => ({
  id,
  kind: 'masthead',
  color: 'W',
  s: 0,
  f,
  h,
});

const aftMasthead = (): ShipLight => masthead('mh2', 22, -8);

/** Pila de luces todo horizonte de arriba hacia abajo. */
const stack = (prefix: string, colors: LightColor[], hTop: number, f = 2, s = 0): ShipLight[] =>
  colors.map((color, i) => ({
    id: `${prefix}${i}`,
    kind: 'allround' as const,
    color,
    s,
    f,
    h: hTop - i * 4.5,
  }));

const navLights = (): ShipLight[] => [...sides(), stern()];

/* ------------------------------------------------------------------ */
/* Catálogo de situaciones                                             */
/* ------------------------------------------------------------------ */

export const SHIP_SITUATIONS: ShipSituation[] = [
  {
    id: 'power-lt50',
    name: 'Buque de propulsión mecánica en navegación (eslora < 50 m)',
    group: 'motor',
    rule: 'Regla 23(a)',
    summary: 'Una luz de tope blanca a proa, luces de costado verde y roja, y luz de alcance blanca.',
    base: [masthead(), ...navLights()],
    way: [],
    hasWayToggle: false,
    wayLabel: '',
  },
  {
    id: 'power-ge50',
    name: 'Buque de propulsión mecánica en navegación (eslora ≥ 50 m)',
    group: 'motor',
    rule: 'Regla 23(a)(i)',
    summary: 'Dos luces de tope blancas: la de popa más alta que la de proa. Más costado y alcance.',
    base: [masthead(), aftMasthead(), ...navLights()],
    way: [],
    hasWayToggle: false,
    wayLabel: '',
  },
  {
    id: 'sail',
    name: 'Buque de vela en navegación',
    group: 'sail',
    rule: 'Regla 25(b)',
    summary: 'Solo luces de costado (verde y roja) y luz de alcance blanca. Sin luz de tope.',
    base: navLights(),
    way: [],
    hasWayToggle: false,
    wayLabel: '',
  },
  {
    id: 'sail-optional',
    name: 'Buque de vela con luces facultativas en el tope del palo',
    group: 'sail',
    rule: 'Regla 25(c)',
    summary: 'Costado y alcance, más dos luces todo horizonte en vertical: roja arriba y verde abajo.',
    base: [...navLights(), ...stack('sl', ['R', 'G'], 30, 0)],
    way: [],
    hasWayToggle: false,
    wayLabel: '',
  },
  {
    id: 'trawl',
    name: 'Buque pesquero de arrastre',
    group: 'fishing',
    rule: 'Regla 26(b)',
    summary:
      'Dos luces todo horizonte: verde arriba y blanca abajo. Luz de tope blanca a popa y más alta que la verde. Con arrancada: costado y alcance.',
    base: [...stack('tr', ['G', 'W'], 26, 4), masthead('mh', 31, -8)],
    way: navLights(),
    hasWayToggle: true,
    wayLabel: 'Con arrancada',
  },
  {
    id: 'fishing',
    name: 'Buque pesquero que no es de arrastre',
    group: 'fishing',
    rule: 'Regla 26(c)',
    summary: 'Dos luces todo horizonte: roja arriba y blanca abajo. Con arrancada: costado y alcance.',
    base: stack('fs', ['R', 'W'], 26, 4),
    way: navLights(),
    hasWayToggle: true,
    wayLabel: 'Con arrancada',
  },
  {
    id: 'tow-short',
    name: 'Remolcador, remolque de hasta 200 m',
    group: 'tow',
    rule: 'Regla 24(a)(i)',
    summary:
      'Dos luces de tope blancas en vertical, costado, alcance y luz de remolque amarilla sobre la luz de alcance.',
    base: [
      masthead('mh', 16),
      masthead('mh-b', 20.5),
      ...navLights(),
      { id: 'tw', kind: 'towing', color: 'Y', s: 0, f: -18, h: 11.5 },
    ],
    way: [],
    hasWayToggle: false,
    wayLabel: '',
  },
  {
    id: 'tow-long',
    name: 'Remolcador, remolque de más de 200 m',
    group: 'tow',
    rule: 'Regla 24(a)(ii)',
    summary:
      'Tres luces de tope blancas en vertical, costado, alcance y luz de remolque amarilla sobre la luz de alcance.',
    base: [
      masthead('mh', 16),
      masthead('mh-b', 20.5),
      masthead('mh-c', 25),
      ...navLights(),
      { id: 'tw', kind: 'towing', color: 'Y', s: 0, f: -18, h: 11.5 },
    ],
    way: [],
    hasWayToggle: false,
    wayLabel: '',
  },
  {
    id: 'towed',
    name: 'Buque remolcado',
    group: 'tow',
    rule: 'Regla 24(e)',
    summary: 'Solo luces de costado (verde y roja) y luz de alcance blanca.',
    base: navLights(),
    way: [],
    hasWayToggle: false,
    wayLabel: '',
  },
  {
    id: 'nuc',
    name: 'Buque sin gobierno',
    group: 'restricted',
    rule: 'Regla 27(a)',
    summary: 'Dos luces rojas todo horizonte en vertical. Con arrancada: costado y alcance.',
    base: stack('nc', ['R', 'R'], 26),
    way: navLights(),
    hasWayToggle: true,
    wayLabel: 'Con arrancada',
  },
  {
    id: 'ram',
    name: 'Buque con capacidad de maniobra restringida',
    group: 'restricted',
    rule: 'Regla 27(b)',
    summary:
      'Tres luces todo horizonte en vertical: roja, blanca, roja. Con arrancada: luz(es) de tope, costado y alcance.',
    base: stack('rm', ['R', 'W', 'R'], 29),
    way: [masthead(), ...navLights()],
    hasWayToggle: true,
    wayLabel: 'Con arrancada',
  },
  {
    id: 'dredge',
    name: 'Draga con obstrucción por babor',
    group: 'restricted',
    rule: 'Regla 27(d)',
    summary:
      'Roja-blanca-roja en vertical, dos rojas verticales del lado de la obstrucción (babor) y dos verdes verticales del lado por donde se puede pasar (estribor).',
    base: [
      ...stack('dr', ['R', 'W', 'R'], 29),
      ...stack('do', ['R', 'R'], 24, 2, -7),
      ...stack('dc', ['G', 'G'], 24, 2, 7),
    ],
    way: [masthead(), ...navLights()],
    hasWayToggle: true,
    wayLabel: 'Con arrancada',
  },
  {
    id: 'cbd',
    name: 'Buque restringido por su calado',
    group: 'restricted',
    rule: 'Regla 28',
    summary: 'Luces de buque de propulsión mecánica más tres luces rojas todo horizonte en vertical.',
    base: [masthead(), ...navLights(), ...stack('cd', ['R', 'R', 'R'], 30)],
    way: [],
    hasWayToggle: false,
    wayLabel: '',
  },
  {
    id: 'pilot',
    name: 'Buque de práctico en servicio',
    group: 'special',
    rule: 'Regla 29(a)',
    summary: 'Dos luces todo horizonte: blanca arriba y roja abajo. En navegación: costado y alcance.',
    base: stack('pl', ['W', 'R'], 26),
    way: navLights(),
    hasWayToggle: true,
    wayLabel: 'En navegación',
  },
  {
    id: 'anchor-lt50',
    name: 'Buque fondeado (eslora < 50 m)',
    group: 'anchor',
    rule: 'Regla 30(a)',
    summary: 'Una luz blanca todo horizonte en la parte de proa.',
    base: [{ id: 'an', kind: 'allround', color: 'W', s: 0, f: 14, h: 12 }],
    way: [],
    hasWayToggle: false,
    wayLabel: '',
  },
  {
    id: 'anchor-ge50',
    name: 'Buque fondeado (eslora ≥ 50 m)',
    group: 'anchor',
    rule: 'Regla 30(a)',
    summary: 'Una luz blanca todo horizonte a proa y otra, más baja, a popa.',
    base: [
      { id: 'an', kind: 'allround', color: 'W', s: 0, f: 14, h: 14 },
      { id: 'an2', kind: 'allround', color: 'W', s: 0, f: -14, h: 8 },
    ],
    way: [],
    hasWayToggle: false,
    wayLabel: '',
  },
  {
    id: 'aground',
    name: 'Buque varado (eslora < 50 m)',
    group: 'anchor',
    rule: 'Regla 30(d)',
    summary: 'Luz de fondeo (blanca todo horizonte) más dos luces rojas todo horizonte en vertical.',
    base: [
      { id: 'an', kind: 'allround', color: 'W', s: 0, f: 14, h: 12 },
      ...stack('ag', ['R', 'R'], 26),
    ],
    way: [],
    hasWayToggle: false,
    wayLabel: '',
  },
];

export const getSituation = (id: string): ShipSituation => {
  const found = SHIP_SITUATIONS.find((s) => s.id === id);
  if (!found) {
    throw new Error(`Situación desconocida: ${id}`);
  }
  return found;
};

/** Luces exhibidas por la situación (según haya arrancada o no). */
export function activeLights(sit: ShipSituation, wayOn: boolean): ShipLight[] {
  return wayOn && sit.hasWayToggle ? [...sit.base, ...sit.way] : sit.base;
}

/** Luces realmente visibles desde una marcación dada. */
export function visibleLights(sit: ShipSituation, wayOn: boolean, bearing: number): ShipLight[] {
  return activeLights(sit, wayOn).filter((l) => isLightVisible(l.kind, bearing));
}

const KIND_ES: Record<ShipLightKind, string> = {
  masthead: 'tope',
  sideG: 'costado verde',
  sideR: 'costado roja',
  stern: 'alcance',
  towing: 'remolque',
  allround: 'todo horizonte',
};

const COLOR_ES: Record<LightColor, string> = {
  W: 'blanca',
  R: 'roja',
  G: 'verde',
  Y: 'amarilla',
  Bu: 'azul',
};

/** Descripción textual de una luz: "tope blanca", "todo horizonte roja"... */
export function lightLabel(l: ShipLight): string {
  if (l.kind === 'sideG' || l.kind === 'sideR') {
    return KIND_ES[l.kind];
  }
  return `${KIND_ES[l.kind]} ${COLOR_ES[l.color]}`;
}
