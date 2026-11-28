// The stage map (left of the HUD, in place of the progress line): the stage's road from above, turned so the
// start is at the bottom and the finish at the top, the driven part in ink, and markers for the player, the
// ghost of the best run and the rival ghosts.
import type { Road } from '../sim/road';

const SVG = 'http://www.w3.org/2000/svg';
/** Road sample spacing for the outline (m). */
const STEP_M = 6;
/** The map's box in HUD units at 1080p (the progress line is 420 high). */
const BOX_W = 260;
const BOX_H = 420;
const PAD = 14;

export interface MapPoint {
  x: number;
  y: number;
}

/**
 * The stage outline in map units, start to finish: a top view (three x to the right, three z down) turned so the
 * line from start to finish points up, scaled to fit the box. `toMap` places a world point (three x, z) the same way.
 */
export function mapGeometry(road: Road, startS: number, finishS: number, w = BOX_W, h = BOX_H, pad = PAD) {
  const sign = finishS >= startS ? 1 : -1;
  const len = Math.abs(finishS - startS);
  const n = Math.max(2, Math.ceil(len / STEP_M) + 1);
  const raw: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const q = road.sampleAt(startS + (sign * len * i) / (n - 1)).p;
    raw.push([q.x, q.z]);
  }
  const [x0, z0] = raw[0], [x1, z1] = raw[n - 1];
  // turn the start -> finish direction to screen up (0, -1)
  const ang = -Math.PI / 2 - Math.atan2(z1 - z0, x1 - x0);
  const c = Math.cos(ang), s = Math.sin(ang);
  const rot = (x: number, z: number): [number, number] => [(x - x0) * c - (z - z0) * s, (x - x0) * s + (z - z0) * c];
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, z] of raw) {
    const [u, v] = rot(x, z);
    minX = Math.min(minX, u);
    maxX = Math.max(maxX, u);
    minY = Math.min(minY, v);
    maxY = Math.max(maxY, v);
  }
  const k = Math.min((w - 2 * pad) / Math.max(maxX - minX, 1), (h - 2 * pad) / Math.max(maxY - minY, 1));
  const ox = (w - (maxX - minX) * k) / 2 - minX * k, oy = (h - (maxY - minY) * k) / 2 - minY * k;
  const toMap = (x: number, z: number): MapPoint => {
    const [u, v] = rot(x, z);
    return { x: ox + u * k, y: oy + v * k };
  };
  return { points: raw.map(([x, z]) => toMap(x, z)), toMap, width: w, height: h };
}

function svgEl(tag: string, attrs: Record<string, string | number>, parent?: Element): SVGElement {
  const e = document.createElementNS(SVG, tag) as SVGElement;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent?.appendChild(e);
  return e;
}

/** A world position on the map (with its own colour), or null when there is none to show. */
export type MapDot = { x: number; z: number; color?: string } | null;

export class MiniMap {
  readonly root: HTMLElement;
  private toMap: (x: number, z: number) => MapPoint;
  private driven: SVGElement;
  private player: SVGElement;
  private ghost: SVGElement;
  private rivalLayer: SVGElement;
  private rivals: SVGElement[] = [];

  constructor(parent: HTMLElement, road: Road, startS: number, finishS: number, colors: { ink: string; accent: string; ghost: string }) {
    const g = mapGeometry(road, startS, finishS);
    this.toMap = g.toMap;
    const root = (this.root = document.createElement('div'));
    root.className = 'hud-map';
    parent.appendChild(root);
    const svg = svgEl('svg', { viewBox: `0 0 ${g.width} ${g.height}`, width: '100%', height: '100%' });
    root.appendChild(svg);
    const d = g.points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('');
    const line = { d, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
    svgEl('path', { ...line, stroke: 'rgba(0,0,0,0.3)', 'stroke-width': 11, transform: 'translate(1.5 1.5)' }, svg);
    svgEl('path', { ...line, stroke: 'rgba(255,255,255,0.92)', 'stroke-width': 8 }, svg);
    // the driven part: the same path, drawn up to the progress with a dash (pathLength 1)
    this.driven = svgEl('path', { ...line, stroke: colors.ink, 'stroke-width': 4, pathLength: 1, 'stroke-dasharray': '0 1' }, svg);
    const a = g.points[0], b = g.points[g.points.length - 1];
    const tick = (p: MapPoint, fill: string) => svgEl('circle', { cx: p.x, cy: p.y, r: 6, fill, stroke: '#fff', 'stroke-width': 2.5 }, svg);
    tick(a, 'rgba(39,39,43,0.55)');
    tick(b, colors.ink);
    this.rivalLayer = svgEl('g', { stroke: 'rgba(255,255,255,0.85)', 'stroke-width': 1.5 }, svg);
    this.ghost = svgEl('circle', { r: 5.5, fill: colors.ghost, stroke: '#fff', 'stroke-width': 2, visibility: 'hidden' }, svg);
    this.player = svgEl('circle', { r: 7, fill: colors.accent, stroke: '#fff', 'stroke-width': 3 }, svg);
  }

  set visible(on: boolean) {
    this.root.style.display = on ? '' : 'none';
  }

  /** Per frame: progress 0..1 along the stage, the player's position, the ghost's and the rivals' (world x, z). */
  update(progress: number, player: { x: number; z: number }, ghost: MapDot, rivals: readonly MapDot[]): void {
    const p = Math.min(Math.max(progress, 0), 1);
    this.driven.setAttribute('stroke-dasharray', `${p.toFixed(4)} 1`);
    this.place(this.player, player);
    this.place(this.ghost, ghost);
    while (this.rivals.length < rivals.length) this.rivals.push(svgEl('circle', { r: 4.5, visibility: 'hidden' }, this.rivalLayer));
    this.rivals.forEach((c, i) => this.place(c, rivals[i] ?? null));
  }

  private place(e: SVGElement, w: MapDot): void {
    if (!w) {
      e.setAttribute('visibility', 'hidden');
      return;
    }
    const m = this.toMap(w.x, w.z);
    e.setAttribute('visibility', 'visible');
    if (w.color) e.setAttribute('fill', w.color);
    e.setAttribute('cx', m.x.toFixed(1));
    e.setAttribute('cy', m.y.toFixed(1));
  }
}

export const MAP_BOX = { w: BOX_W, h: BOX_H };
