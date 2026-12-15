/**
 * Motor de temporización de luces de ayudas a la navegación.
 *
 * El estado de una luz es una función pura del tiempo de simulación:
 * no hay acumulación de errores ni derivas como ocurre con setInterval.
 * El reloj de simulación se alimenta de performance.now() dentro de un
 * bucle requestAnimationFrame.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { LightColor, RhythmSpec } from '../data/ialaBData';

export interface LightState {
  on: boolean;
  color: LightColor | null;
  /** Índice del segmento activo dentro del ciclo */
  segmentIndex: number;
  /** Milisegundos transcurridos dentro del ciclo */
  cycleMs: number;
  /** Milisegundos transcurridos dentro del segmento activo */
  segmentElapsedMs: number;
}

/** Estado exacto de la luz en el instante t (ms de simulación). */
export function getLightState(rhythm: RhythmSpec, tMs: number): LightState {
  const period = rhythm.periodMs;
  const cycleMs = ((tMs % period) + period) % period;
  let acc = 0;
  for (let i = 0; i < rhythm.segments.length; i += 1) {
    const seg = rhythm.segments[i];
    if (cycleMs < acc + seg.ms) {
      return {
        on: seg.on,
        color: seg.on ? seg.color ?? null : null,
        segmentIndex: i,
        cycleMs,
        segmentElapsedMs: cycleMs - acc,
      };
    }
    acc += seg.ms;
  }
  return { on: false, color: null, segmentIndex: 0, cycleMs, segmentElapsedMs: 0 };
}

export interface TraceSpan {
  /** Inicio relativo a t0 (ms) */
  startMs: number;
  endMs: number;
  on: boolean;
  color: LightColor | null;
}

/**
 * Devuelve los tramos luz/oscuridad que cubren la ventana [t0, t1].
 * Se usa para dibujar el osciloscopio lumínico.
 */
export function sampleTrace(rhythm: RhythmSpec, t0: number, t1: number): TraceSpan[] {
  const spans: TraceSpan[] = [];
  const period = rhythm.periodMs;
  const firstCycle = Math.floor(t0 / period);
  const lastCycle = Math.floor(t1 / period);
  for (let c = firstCycle; c <= lastCycle; c += 1) {
    let acc = c * period;
    for (const seg of rhythm.segments) {
      const s = acc;
      const e = acc + seg.ms;
      acc = e;
      if (e <= t0 || s >= t1) {
        continue;
      }
      spans.push({
        startMs: Math.max(s, t0) - t0,
        endMs: Math.min(e, t1) - t0,
        on: seg.on,
        color: seg.on ? seg.color ?? null : null,
      });
    }
  }
  return spans;
}

/** Cantidad de destellos (tramos encendidos) por ciclo. */
export function countFlashes(rhythm: RhythmSpec): number {
  return rhythm.segments.filter((s) => s.on).length;
}

/** Porcentaje del ciclo con luz encendida. */
export function dutyCycle(rhythm: RhythmSpec): number {
  const lit = rhythm.segments.filter((s) => s.on).reduce((a, s) => a + s.ms, 0);
  return lit / rhythm.periodMs;
}

/** Descripción legible del ciclo: tiempos de luz y oscuridad en segundos. */
export function describeCycle(rhythm: RhythmSpec): string {
  return rhythm.segments
    .map((s) => `${s.on ? 'luz' : 'osc'} ${(s.ms / 1000).toFixed(1)}`)
    .join(' · ');
}

/**
 * Reloj de simulación. Devuelve el tiempo acumulado en ms (afectado por la
 * velocidad 1x/2x) y una función reset. Basado en performance.now() y
 * requestAnimationFrame.
 */
export function useSimClock(
  speed: number,
  running = true,
): { timeMs: number; reset: () => void } {
  const [timeMs, setTimeMs] = useState(0);
  const simRef = useRef(0);
  const lastRef = useRef<number | null>(null);
  const speedRef = useRef(speed);
  speedRef.current = speed;

  useEffect(() => {
    if (!running) {
      lastRef.current = null;
      return undefined;
    }
    let raf = 0;
    const loop = () => {
      const now = performance.now();
      if (lastRef.current === null) {
        lastRef.current = now;
      }
      simRef.current += (now - lastRef.current) * speedRef.current;
      lastRef.current = now;
      setTimeMs(simRef.current);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running]);

  const reset = useCallback(() => {
    simRef.current = 0;
    lastRef.current = null;
    setTimeMs(0);
  }, []);

  return { timeMs, reset };
}
