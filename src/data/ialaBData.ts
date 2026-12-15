/**
 * Catálogo del Sistema de Balizamiento Marítimo IALA – Región B.
 * Datos puramente declarativos: colores, franjas, cascos, marcas de tope,
 * ritmos lumínicos (en milisegundos) y regla de gobierno.
 */

export type LightColor = 'W' | 'R' | 'G' | 'Y' | 'Bu';

export const LIGHT_HEX: Record<LightColor, string> = {
  W: '#fff8dc',
  R: '#ff3030',
  G: '#22f065',
  Y: '#ffd21a',
  Bu: '#3b82ff',
};

export const LIGHT_NAME: Record<LightColor, string> = {
  W: 'Blanca',
  R: 'Roja',
  G: 'Verde',
  Y: 'Amarilla',
  Bu: 'Azul',
};

export type BodyColor = 'green' | 'red' | 'black' | 'yellow' | 'white' | 'blue';

export const BODY_HEX: Record<BodyColor, string> = {
  green: '#0f9d4a',
  red: '#d62828',
  black: '#14161a',
  yellow: '#f4c20d',
  white: '#f2f2ee',
  blue: '#1d5fd1',
};

export type BuoyCategory =
  | 'lateral'
  | 'cardinal'
  | 'isolated'
  | 'safe'
  | 'special'
  | 'emergency';

export const CATEGORY_LABEL: Record<BuoyCategory, string> = {
  lateral: 'Marcas laterales',
  cardinal: 'Marcas cardinales',
  isolated: 'Peligro aislado',
  safe: 'Aguas navegables',
  special: 'Marcas especiales',
  emergency: 'Nuevo peligro / Emergencia',
};

export type HullShape = 'can' | 'cone' | 'pillar' | 'spar' | 'sphere';

export const HULL_LABEL: Record<HullShape, string> = {
  can: 'Cilíndrica',
  cone: 'Cónica',
  pillar: 'Castillete',
  spar: 'Espeque',
  sphere: 'Esférica',
};

export type TopmarkType =
  | 'cylinder'
  | 'cone-up'
  | 'two-cones-up'
  | 'two-cones-down'
  | 'cones-base-together'
  | 'cones-point-together'
  | 'two-spheres'
  | 'sphere'
  | 'x-cross'
  | 'upright-cross';

export const TOPMARK_LABEL: Record<TopmarkType, string> = {
  cylinder: 'Cilindro',
  'cone-up': 'Cono vértice arriba',
  'two-cones-up': 'Dos conos vértice arriba (▲▲)',
  'two-cones-down': 'Dos conos vértice abajo (▼▼)',
  'cones-base-together': 'Dos conos base con base (▲▼)',
  'cones-point-together': 'Dos conos vértice con vértice (▼▲)',
  'two-spheres': 'Dos esferas superpuestas',
  sphere: 'Una esfera',
  'x-cross': 'Aspa (X)',
  'upright-cross': 'Cruz vertical (+)',
};

/* ------------------------------------------------------------------ */
/* Ritmos lumínicos                                                    */
/* ------------------------------------------------------------------ */

export interface Segment {
  on: boolean;
  ms: number;
  color?: LightColor;
}

export interface RhythmSpec {
  /** Abreviatura del ritmo, p. ej. "Fl(2+1)" */
  abbr: string;
  /** Característica completa, p. ej. "Fl(2+1) G 10s" */
  code: string;
  /** Período total del ciclo en milisegundos */
  periodMs: number;
  /** Secuencia luz/oscuridad que suma exactamente periodMs */
  segments: Segment[];
  /** Colores presentes en el ciclo */
  colors: LightColor[];
}

const on = (ms: number, color?: LightColor): Segment => ({ on: true, ms, color });
const off = (ms: number): Segment => ({ on: false, ms });

const sum = (segs: Segment[]): number => segs.reduce((a, s) => a + s.ms, 0);

function merge(segs: Segment[]): Segment[] {
  const out: Segment[] = [];
  for (const s of segs) {
    const last = out[out.length - 1];
    if (last && last.on === s.on && last.color === s.color && !s.on) {
      last.ms += s.ms;
    } else {
      out.push({ ...s });
    }
  }
  return out;
}

function flashes(n: number, onMs: number, offMs: number, color?: LightColor): Segment[] {
  const out: Segment[] = [];
  for (let i = 0; i < n; i += 1) {
    out.push(on(onMs, color), off(offMs));
  }
  return out;
}

function build(
  abbr: string,
  code: string,
  periodMs: number,
  color: LightColor,
  segs: Segment[],
): RhythmSpec {
  const tinted = segs.map((s) => (s.on && !s.color ? { ...s, color } : s));
  const total = sum(tinted);
  const full = merge(total < periodMs ? [...tinted, off(periodMs - total)] : tinted);
  const colors = Array.from(
    new Set(full.filter((s) => s.on && s.color).map((s) => s.color as LightColor)),
  );
  return { abbr, code, periodMs: sum(full), segments: full, colors };
}

const sec = (ms: number): string => `${ms / 1000}s`;

export const rhythms = {
  /** Destello simple Fl */
  fl: (c: LightColor, periodMs: number, onMs = 500): RhythmSpec =>
    build('Fl', `Fl ${c} ${sec(periodMs)}`, periodMs, c, [on(onMs)]),
  /** Destello largo LFl (2 s de luz) */
  lfl: (c: LightColor, periodMs: number): RhythmSpec =>
    build('LFl', `LFl ${c} ${sec(periodMs)}`, periodMs, c, [on(2000)]),
  /** Grupo de destellos Fl(n) */
  flGroup: (
    c: LightColor,
    n: number,
    periodMs: number,
    onMs = 300,
    offMs = 700,
  ): RhythmSpec =>
    build(`Fl(${n})`, `Fl(${n}) ${c} ${sec(periodMs)}`, periodMs, c, flashes(n, onMs, offMs)),
  /** Destello compuesto Fl(2+1) */
  fl21: (c: LightColor, periodMs = 10000): RhythmSpec =>
    build('Fl(2+1)', `Fl(2+1) ${c} ${sec(periodMs)}`, periodMs, c, [
      on(500),
      off(500),
      on(500),
      off(1500),
      on(500),
    ]),
  /** Isofase: luz y oscuridad de igual duración */
  iso: (c: LightColor, periodMs: number): RhythmSpec =>
    build('Iso', `Iso ${c} ${sec(periodMs)}`, periodMs, c, [on(periodMs / 2)]),
  /** Ocultaciones: la luz predomina sobre la oscuridad */
  oc: (c: LightColor, periodMs: number): RhythmSpec =>
    build('Oc', `Oc ${c} ${sec(periodMs)}`, periodMs, c, [on(periodMs * 0.75)]),
  /** Centelleante rápido Q (60/min) */
  q: (c: LightColor): RhythmSpec => build('Q', `Q ${c}`, 1000, c, [on(300)]),
  /** Centelleante muy rápido VQ (120/min) */
  vq: (c: LightColor): RhythmSpec => build('VQ', `VQ ${c}`, 500, c, [on(200)]),
  /** Q(3) 10 s – Este */
  q3: (): RhythmSpec => build('Q(3)', 'Q(3) W 10s', 10000, 'W', flashes(3, 300, 700)),
  /** VQ(3) 5 s – Este */
  vq3: (): RhythmSpec => build('VQ(3)', 'VQ(3) W 5s', 5000, 'W', flashes(3, 200, 300)),
  /** Q(6)+LFl 15 s – Sur */
  q6lfl: (): RhythmSpec =>
    build('Q(6)+LFl', 'Q(6)+LFl W 15s', 15000, 'W', [...flashes(6, 300, 700), on(2000)]),
  /** VQ(6)+LFl 10 s – Sur */
  vq6lfl: (): RhythmSpec =>
    build('VQ(6)+LFl', 'VQ(6)+LFl W 10s', 10000, 'W', [...flashes(6, 200, 300), on(2000)]),
  /** Q(9) 15 s – Oeste */
  q9: (): RhythmSpec => build('Q(9)', 'Q(9) W 15s', 15000, 'W', flashes(9, 300, 700)),
  /** VQ(9) 10 s – Oeste */
  vq9: (): RhythmSpec => build('VQ(9)', 'VQ(9) W 10s', 10000, 'W', flashes(9, 200, 300)),
  /** Morse "A" (· –) 6 s */
  moA: (c: LightColor = 'W'): RhythmSpec =>
    build('Mo(A)', `Mo(A) ${c} 6s`, 6000, c, [on(500), off(500), on(1500)]),
  /** Alternante azul/amarillo 3 s – Nuevo peligro */
  alBuY: (): RhythmSpec =>
    build('Al BuY', 'Al Oc BuY 3s', 3000, 'Bu', [on(1000, 'Bu'), off(500), on(1000, 'Y'), off(500)]),
};

/* ------------------------------------------------------------------ */
/* Catálogo de marcas                                                  */
/* ------------------------------------------------------------------ */

export interface BodyPattern {
  orientation: 'horizontal' | 'vertical';
  /** De arriba abajo (horizontal) o de izquierda a derecha (vertical) */
  stripes: BodyColor[];
}

export interface BuoyDef {
  id: string;
  name: string;
  category: BuoyCategory;
  hull: HullShape;
  hullAlternatives: HullShape[];
  body: BodyPattern;
  topmark: TopmarkType | null;
  topmarkColor: BodyColor;
  light: RhythmSpec;
  /** Ritmos válidos alternativos según la norma */
  lightOptions: RhythmSpec[];
  /** Regla de gobierno al navegar */
  rule: string;
  meaning: string;
  /** Regla mnemotécnica breve */
  hint: string;
}

const lateralOptions = (c: LightColor): RhythmSpec[] => [
  rhythms.fl(c, 3000),
  rhythms.fl(c, 5000),
  rhythms.flGroup(c, 2, 6000),
  rhythms.q(c),
  rhythms.vq(c),
  rhythms.iso(c, 4000),
  rhythms.oc(c, 4000),
];

export const BUOYS: BuoyDef[] = [
  {
    id: 'lat-port',
    name: 'Babor (lateral)',
    category: 'lateral',
    hull: 'can',
    hullAlternatives: ['pillar', 'spar'],
    body: { orientation: 'horizontal', stripes: ['green'] },
    topmark: 'cylinder',
    topmarkColor: 'green',
    light: rhythms.fl(
      'G',
      3000,
    ),
    lightOptions: lateralOptions('G'),
    rule: 'Entrando desde el mar, déjela por su banda de BABOR (a su izquierda).',
    meaning: 'Margen de babor del canal. Luz verde con cualquier ritmo salvo Fl(2+1).',
    hint: 'Verde a babor al entrar. Marca de tope: cilindro.',
  },
  {
    id: 'lat-stbd',
    name: 'Estribor (lateral)',
    category: 'lateral',
    hull: 'cone',
    hullAlternatives: ['pillar', 'spar'],
    body: { orientation: 'horizontal', stripes: ['red'] },
    topmark: 'cone-up',
    topmarkColor: 'red',
    light: rhythms.fl('R', 3000),
    lightOptions: lateralOptions('R'),
    rule: 'Entrando desde el mar, déjela por su banda de ESTRIBOR (a su derecha).',
    meaning: 'Margen de estribor del canal. Luz roja con cualquier ritmo salvo Fl(2+1).',
    hint: 'Rojo a estribor al entrar. Marca de tope: cono vértice arriba.',
  },
  {
    id: 'pref-port',
    name: 'Canal preferido a babor',
    category: 'lateral',
    hull: 'cone',
    hullAlternatives: ['pillar', 'spar'],
    body: { orientation: 'horizontal', stripes: ['red', 'green', 'red'] },
    topmark: 'cone-up',
    topmarkColor: 'red',
    light: rhythms.fl21('R'),
    lightOptions: [rhythms.fl21('R')],
    rule: 'Se trata como marca de estribor: déjela a estribor. El canal principal queda a BABOR de la marca.',
    meaning: 'Bifurcación: canal preferido por babor. Roja con banda ancha verde; luz roja Fl(2+1).',
    hint: 'Predomina el rojo: estribor modificada. Luz Fl(2+1) roja.',
  },
  {
    id: 'pref-stbd',
    name: 'Canal preferido a estribor',
    category: 'lateral',
    hull: 'can',
    hullAlternatives: ['pillar', 'spar'],
    body: { orientation: 'horizontal', stripes: ['green', 'red', 'green'] },
    topmark: 'cylinder',
    topmarkColor: 'green',
    light: rhythms.fl21('G'),
    lightOptions: [rhythms.fl21('G')],
    rule: 'Se trata como marca de babor: déjela a babor. El canal principal queda a ESTRIBOR de la marca.',
    meaning: 'Bifurcación: canal preferido por estribor. Verde con banda ancha roja; luz verde Fl(2+1).',
    hint: 'Predomina el verde: babor modificada. Luz Fl(2+1) verde.',
  },
  {
    id: 'card-n',
    name: 'Cardinal Norte',
    category: 'cardinal',
    hull: 'pillar',
    hullAlternatives: ['spar'],
    body: { orientation: 'horizontal', stripes: ['black', 'yellow'] },
    topmark: 'two-cones-up',
    topmarkColor: 'black',
    light: rhythms.q('W'),
    lightOptions: [rhythms.q('W'), rhythms.vq('W')],
    rule: 'Pase al NORTE de la marca. Aguas seguras al norte.',
    meaning: 'Negro sobre amarillo. Conos hacia arriba (▲▲). Q o VQ continuo.',
    hint: 'Conos arriba = negro arriba. Luz continua: las 12 del reloj.',
  },
  {
    id: 'card-e',
    name: 'Cardinal Este',
    category: 'cardinal',
    hull: 'pillar',
    hullAlternatives: ['spar'],
    body: { orientation: 'horizontal', stripes: ['black', 'yellow', 'black'] },
    topmark: 'cones-base-together',
    topmarkColor: 'black',
    light: rhythms.q3(),
    lightOptions: [rhythms.q3(), rhythms.vq3()],
    rule: 'Pase al ESTE de la marca. Aguas seguras al este.',
    meaning: 'Negro–amarillo–negro. Conos base con base (▲▼). Q(3) o VQ(3): las 3 del reloj.',
    hint: 'Cono en forma de huevo (▲▼). 3 destellos.',
  },
  {
    id: 'card-s',
    name: 'Cardinal Sur',
    category: 'cardinal',
    hull: 'pillar',
    hullAlternatives: ['spar'],
    body: { orientation: 'horizontal', stripes: ['yellow', 'black'] },
    topmark: 'two-cones-down',
    topmarkColor: 'black',
    light: rhythms.q6lfl(),
    lightOptions: [rhythms.q6lfl(), rhythms.vq6lfl()],
    rule: 'Pase al SUR de la marca. Aguas seguras al sur.',
    meaning: 'Amarillo sobre negro. Conos hacia abajo (▼▼). 6 destellos + 1 largo.',
    hint: 'Conos abajo = negro abajo. 6 destellos + largo: las 6 del reloj.',
  },
  {
    id: 'card-w',
    name: 'Cardinal Oeste',
    category: 'cardinal',
    hull: 'pillar',
    hullAlternatives: ['spar'],
    body: { orientation: 'horizontal', stripes: ['yellow', 'black', 'yellow'] },
    topmark: 'cones-point-together',
    topmarkColor: 'black',
    light: rhythms.q9(),
    lightOptions: [rhythms.q9(), rhythms.vq9()],
    rule: 'Pase al OESTE de la marca. Aguas seguras al oeste.',
    meaning: 'Amarillo–negro–amarillo. Conos vértice con vértice (▼▲). 9 destellos: las 9 del reloj.',
    hint: 'Cono en forma de reloj de arena (▼▲). 9 destellos.',
  },
  {
    id: 'isolated',
    name: 'Peligro aislado',
    category: 'isolated',
    hull: 'pillar',
    hullAlternatives: ['spar'],
    body: { orientation: 'horizontal', stripes: ['black', 'red', 'black'] },
    topmark: 'two-spheres',
    topmarkColor: 'black',
    light: rhythms.flGroup('W', 2, 5000),
    lightOptions: [rhythms.flGroup('W', 2, 5000)],
    rule: 'Peligro de extensión limitada. Pase con holgura por cualquier lado.',
    meaning: 'Negra con banda(s) ancha(s) roja(s). Dos esferas negras. Luz blanca Fl(2).',
    hint: 'Dos esferas, dos destellos.',
  },
  {
    id: 'safe',
    name: 'Aguas navegables',
    category: 'safe',
    hull: 'sphere',
    hullAlternatives: ['pillar', 'spar'],
    body: { orientation: 'vertical', stripes: ['red', 'white', 'red', 'white', 'red', 'white'] },
    topmark: 'sphere',
    topmarkColor: 'red',
    light: rhythms.iso('W', 4000),
    lightOptions: [
      rhythms.iso('W', 4000),
      rhythms.oc('W', 4000),
      rhythms.lfl('W', 10000),
      rhythms.moA('W'),
    ],
    rule: 'Aguas libres a su alrededor. Se puede pasar por cualquier lado; marca de eje o de recalada.',
    meaning: 'Franjas verticales rojas y blancas. Una esfera roja. Luz blanca Iso, Oc, LFl 10s o Mo(A).',
    hint: 'Esfera roja, luz blanca de ritmo "plano": Iso, Oc, LFl o Mo(A).',
  },
  {
    id: 'special',
    name: 'Marca especial',
    category: 'special',
    hull: 'can',
    hullAlternatives: ['cone', 'pillar', 'spar', 'sphere'],
    body: { orientation: 'horizontal', stripes: ['yellow'] },
    topmark: 'x-cross',
    topmarkColor: 'yellow',
    light: rhythms.fl('Y', 5000),
    lightOptions: [
      rhythms.fl('Y', 5000),
      rhythms.flGroup('Y', 4, 20000, 500, 1500),
      rhythms.flGroup('Y', 5, 20000, 500, 1500),
    ],
    rule: 'No sirve para navegar el canal: delimita zonas especiales (cables, ejercicios, ODAS, áreas reservadas). Consulte la carta.',
    meaning: 'Amarilla con aspa amarilla. Luz amarilla con ritmo distinto de las marcas blancas.',
    hint: 'Amarillo + X: no es una marca de canal.',
  },
  {
    id: 'emergency',
    name: 'Nuevo peligro / Emergencia',
    category: 'emergency',
    hull: 'pillar',
    hullAlternatives: ['spar'],
    body: { orientation: 'vertical', stripes: ['blue', 'yellow', 'blue', 'yellow', 'blue', 'yellow'] },
    topmark: 'upright-cross',
    topmarkColor: 'yellow',
    light: rhythms.alBuY(),
    lightOptions: [rhythms.alBuY()],
    rule: 'Peligro nuevo y no cartografiado (p. ej. naufragio). Navegue con máxima precaución y manténgase bien alejado.',
    meaning: 'Franjas verticales azules y amarillas. Cruz amarilla vertical. Luz alternante azul/amarilla.',
    hint: 'Azul y amarillo alternados: algo se hundió hace poco.',
  },
];

export const getBuoy = (id: string): BuoyDef => {
  const found = BUOYS.find((b) => b.id === id);
  if (!found) {
    throw new Error(`Baliza desconocida: ${id}`);
  }
  return found;
};
