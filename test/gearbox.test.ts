// The engine and the manual gearbox: the clutch revs a launch, the manual box holds a gear at the limiter, shifts on
// request, refuses a downshift that would over-rev, and finds reverse from first at a standstill.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { createWorld, initPhysics, PHYSICS_DT } from '../src/sim/physics';
import { loadCarTuning } from '../src/sim/tuning';
import { Vehicle, noInput, type DriverInput } from '../src/sim/vehicle';
import { createArcade } from '../src/sim/arcade';

const data = (f: string) => JSON.parse(readFileSync(new URL(`../public/data/${f}`, import.meta.url), 'utf8'));

async function car(manual: boolean) {
  const rapier = await initPhysics();
  const world = createWorld(rapier);
  world.createCollider(rapier.ColliderDesc.cuboid(3000, 1, 3000).setTranslation(0, -1, 0).setFriction(0.8));
  const cj = data('cars/swift.json');
  const v = new Vehicle(rapier, world, loadCarTuning(data('cars_tuning.json'), cj, 'swift'), () => 'tarmac', cj.wheel_pos_cm);
  v.arcade = createArcade(v);
  v.manualGears = manual;
  v.teleport(new Vector3(0, 0.4, 0), 0);
  const drive = (s: number, input: Partial<DriverInput>) => {
    for (let t = 0; t < s; t += PHYSICS_DT) {
      v.input = { ...noInput(), ...input };
      v.step(PHYSICS_DT);
      world.step();
      v.readBody();
    }
  };
  drive(0.5, {});
  return { v, drive };
}

describe('engine and gearbox', () => {
  it('a launch revs on the clutch instead of bogging at idle', async () => {
    const { v, drive } = await car(false);
    drive(0.4, { throttle: 1 });
    expect(v.forwardSpeedKmh).toBeLessThan(10);
    expect(v.rpm).toBeGreaterThan(v.t.maxRpm * 0.45);
  });

  it('manual: holds first at the limiter, shifts up on request', async () => {
    const { v, drive } = await car(true);
    drive(6, { throttle: 1 });
    expect(v.gear).toBe(1);
    expect(v.rpm).toBeGreaterThan(v.t.maxRpm * 0.97);
    v.requestShift(1);
    drive(0.5, { throttle: 1 });
    expect(v.gear).toBe(2);
  });

  it('manual: refuses a downshift that would over-rev, and finds reverse from first at a standstill', async () => {
    const { v, drive } = await car(true);
    drive(4, { throttle: 1 });
    v.requestShift(1);
    drive(4, { throttle: 1 });
    expect(v.gear).toBe(2);
    v.requestShift(-1);
    drive(0.2, { throttle: 1 });
    expect(v.gear).toBe(2);
    drive(20, { handbrake: true }); // the handbrake: holding the brake at a standstill selects reverse by itself
    expect(Math.abs(v.forwardSpeedKmh)).toBeLessThan(1);
    expect(v.gear).toBe(2);
    v.requestShift(-1);
    drive(0.2, {});
    expect(v.gear).toBe(1);
    v.requestShift(-1);
    drive(0.2, {});
    expect(v.gear).toBe(-1);
  });
});
