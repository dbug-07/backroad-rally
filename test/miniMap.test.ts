import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { Road, type RoadData } from '../src/sim/road';
import { mapGeometry } from '../src/hud/miniMap';

const STAGES = ['finland', 'japan', 'alps', 'wales', 'arizona', 'vermont'];

describe('stage map geometry', () => {
  for (const id of STAGES) {
    const json = JSON.parse(readFileSync(`public/data/stages/${id}.json`, 'utf8')) as { road: RoadData; variants: Record<'forward' | 'reverse', { start_s: number; finish_s: number }> };
    const road = new Road(json.road);
    for (const dir of ['forward', 'reverse'] as const) {
      it(`${id} ${dir}: start below the finish, inside the box, not mirrored`, () => {
        const v = json.variants[dir];
        const g = mapGeometry(road, v.start_s, v.finish_s, 260, 420, 14);
        const a = g.points[0], b = g.points[g.points.length - 1];
        expect(a.y).toBeGreaterThan(b.y);
        expect(Math.abs(a.x - b.x)).toBeLessThan(0.01);
        for (const p of g.points) {
          expect(p.x).toBeGreaterThanOrEqual(13.9);
          expect(p.x).toBeLessThanOrEqual(246.1);
          expect(p.y).toBeGreaterThanOrEqual(13.9);
          expect(p.y).toBeLessThanOrEqual(406.1);
        }
        // a point to the right of the road in the world is to the right of the travel direction on the map
        const sign = v.finish_s >= v.start_s ? 1 : -1;
        const mid = road.sampleAt((v.start_s + v.finish_s) / 2);
        const tx = mid.dx * sign, tz = mid.dz * sign;
        const c = g.toMap(mid.p.x, mid.p.z), f = g.toMap(mid.p.x + tx, mid.p.z + tz), r = g.toMap(mid.p.x - tz, mid.p.z + tx);
        // screen y is down, so "right of travel" is a positive cross product here, as it is for three x/z seen from above
        const cross = (f.x - c.x) * (r.y - c.y) - (f.y - c.y) * (r.x - c.x);
        expect(cross).toBeGreaterThan(0);
      });
    }
  }
});
