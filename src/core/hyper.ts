/**
 * Four-dimensional view of a search trace.
 *
 * Every `open` event becomes a point in 4D: (column, row, time, cost).
 * Rotating in the planes that involve the 4th axis (xw, yw, tw) and
 * projecting back down is what makes the cost dimension visible.
 */
import type { PathResult } from './pathfinding';

export interface Cloud {
  /** number of points */
  n: number;
  /** x, y, t, w per point, each in [-extent, extent] */
  pos: Float32Array;
  /** event index at which the point appeared */
  born: Uint32Array;
  /** event index at which it was expanded, or 0xffffffff */
  closed: Uint32Array;
  /** index of the parent point, or -1 */
  parent: Int32Array;
  /** cost g normalised to 0..1 */
  cost: Float32Array;
  /** event index at which the path reveals this point, or 0xffffffff */
  pathAt: Uint32Array;
  /** total events in the trace */
  length: number;
  extent: number;
  truncated: boolean;
}

export const NEVER = 0xffffffff;

export function buildCloud(result: PathResult, size: number, maxPoints = 9000): Cloud {
  const ev = result.events;
  const extent = Math.max(3, size / 2);
  let maxG = 1;
  let count = 0;
  for (const e of ev) {
    if (e.k === 'open') {
      count++;
      if (e.g > maxG) maxG = e.g;
    }
  }
  const n = Math.min(count, maxPoints);
  const pos = new Float32Array(n * 4);
  const born = new Uint32Array(n);
  const closed = new Uint32Array(n).fill(NEVER);
  const parent = new Int32Array(n).fill(-1);
  const cost = new Float32Array(n);
  const pathAt = new Uint32Array(n).fill(NEVER);
  const last = new Int32Array(size * size).fill(-1);
  const len = Math.max(1, ev.length - 1);
  let p = 0;
  const pathCells: { cell: number; at: number }[] = [];
  for (let i = 0; i < ev.length; i++) {
    const e = ev[i];
    if (e.k === 'open') {
      if (p >= n) continue;
      const c = e.cell % size;
      const r = Math.floor(e.cell / size);
      pos[p * 4] = c - (size - 1) / 2;
      pos[p * 4 + 1] = r - (size - 1) / 2;
      pos[p * 4 + 2] = (i / len) * 2 * extent - extent;
      pos[p * 4 + 3] = (e.g / maxG) * 2 * extent - extent;
      born[p] = i;
      cost[p] = e.g / maxG;
      parent[p] = e.from >= 0 ? last[e.from] : -1;
      last[e.cell] = p++;
    } else if (e.k === 'close') {
      const q = last[e.cell];
      if (q >= 0 && closed[q] === NEVER) closed[q] = i;
    } else if (e.k === 'path') {
      pathCells.push({ cell: e.cell, at: i });
    }
  }
  for (const pc of pathCells) {
    const q = last[pc.cell];
    if (q >= 0) pathAt[q] = pc.at;
  }
  return { n, pos, born, closed, parent, cost, pathAt, length: ev.length, extent, truncated: count > n };
}

export interface Angles {
  xy: number;
  xt: number;
  yt: number;
  xw: number;
  yw: number;
  tw: number;
}

export const zeroAngles = (): Angles => ({ xy: 0, xt: 0, yt: 0, xw: 0, yw: 0, tw: 0 });

type V4 = [number, number, number, number];

function plane(v: V4, a: number, b: number, ang: number) {
  if (!ang) return;
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const x = v[a];
  const y = v[b];
  v[a] = x * c - y * s;
  v[b] = x * s + y * c;
}

/** Rotate a 4D vector in place through all six coordinate planes. Axes: 0 x, 1 y, 2 t, 3 w. */
export function rotate4(v: V4, a: Angles): V4 {
  plane(v, 0, 1, a.xy);
  plane(v, 0, 2, a.xt);
  plane(v, 1, 2, a.yt);
  plane(v, 0, 3, a.xw);
  plane(v, 1, 3, a.yw);
  plane(v, 2, 3, a.tw);
  return v;
}

/**
 * Perspective-project 4D to 3D along w. `k` blends from orthographic (0) to full
 * perspective (1); `d` is the eye distance on the w axis. Returns the scale used.
 */
export function project4(v: V4, d: number, k: number, out: [number, number, number]): number {
  const persp = d / Math.max(0.2, d - v[3]);
  const s = 1 + (persp - 1) * k;
  out[0] = v[0] * s;
  out[1] = v[1] * s;
  out[2] = v[2] * s;
  return s;
}

/** The 16 corners and 32 edges of the tesseract of half-width `e`. */
export function tesseract(e: number): { verts: V4[]; edges: [number, number][] } {
  const verts: V4[] = [];
  for (let i = 0; i < 16; i++) verts.push([i & 1 ? e : -e, i & 2 ? e : -e, i & 4 ? e : -e, i & 8 ? e : -e]);
  const edges: [number, number][] = [];
  for (let i = 0; i < 16; i++) for (let b = 0; b < 4; b++) if (!(i & (1 << b))) edges.push([i, i | (1 << b)]);
  return { verts, edges };
}
