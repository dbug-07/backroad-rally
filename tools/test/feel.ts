// Measures how the handling feels to a player, on flat open ground of one surface: handbrake turns, holding a
// drift after one, steering at speed with the keyboard, and launches. A companion to handling.ts, which holds the
// car to the original game's bands; this one prints the numbers behind "the handbrake spins you" or "it won't turn
// at speed", so a change to the feel can be compared before and after.
//
//   npx tsx tools/test/feel.ts [--cars swift,pip,lama,quint,kaze] [--surfaces gravel,tarmac] [--tests hb,drift,steer,launch] [--ta 1|0]
import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { createWorld, initPhysics, PHYSICS_DT } from '../../src/sim/physics';
import { loadCarTuning, type Surface } from '../../src/sim/tuning';
import { Vehicle, noInput, type DriverInput } from '../../src/sim/vehicle';
import { createArcade } from '../../src/sim/arcade';

const argv = process.argv.slice(2);
const arg = (k: string, d: string) => {
  const i = argv.indexOf(k);
  return i >= 0 ? argv[i + 1] : d;
};
const CARS = arg('--cars', 'swift,pip,lama,quint,kaze').split(',');
const SURFACES = arg('--surfaces', 'gravel,tarmac').split(',') as Surface[];
const TESTS = arg('--tests', 'hb,drift,steer,launch').split(',');
const TA = arg('--ta', '1') !== '0';
const d = (f: string) => JSON.parse(readFileSync(`public/data/${f}`, 'utf8'));
const tuningJson = d('cars_tuning.json');
const rapier = await initPhysics();

function makeCar(car: string, surface: Surface) {
  const world = createWorld(rapier);
  world.createCollider(rapier.ColliderDesc.cuboid(5000, 1, 5000).setTranslation(0, -1, 0).setFriction(0.8));
  const cj = d(`cars/${car}.json`);
  const v = new Vehicle(rapier, world, loadCarTuning(tuningJson, cj, car), () => surface, cj.wheel_pos_cm);
  const a = createArcade(v);
  v.arcade = a;
  v.setTractionAssist(TA);
  v.teleport(new Vector3(0, 0.4, 0), 0);
  const step = (input: DriverInput) => {
    v.input = input;
    v.step(PHYSICS_DT);
    world.step();
    v.readBody();
  };
  return { v, step };
}

const norm = (a: number) => ((a + 540) % 360) - 180;

/** Drive straight along +X to a speed (full throttle, steer holding the heading). */
function runUp(v: Vehicle, step: (i: DriverInput) => void, kmh: number) {
  for (let i = 0; i < 120 * 30 && v.forwardSpeedKmh < kmh; i++) {
    step({ ...noInput(), throttle: 1, steer: Math.max(-1, Math.min(1, -v.yawDeg * 0.05)) });
  }
}

const f0 = (n: number) => n.toFixed(0);

/** A handbrake turn at 60 km/h: full steer and the handbrake for `pull` s, then throttle 0.6 and the steer centred. */
function handbrake(car: string, s: Surface, pull: number) {
  const { v, step } = makeCar(car, s);
  runUp(v, step, 60);
  const yaw0 = v.yawDeg;
  let prev = yaw0, travel = 0, maxSlip = 0, t = 0, rot1 = 0, kmh1 = 0;
  for (; t < 2.5; t += PHYSICS_DT) {
    const pulling = t < pull;
    step({ ...noInput(), steer: pulling ? -1 : 0, handbrake: pulling, throttle: pulling ? 0 : 0.6 });
    travel += norm(v.yawDeg - prev);
    prev = v.yawDeg;
    maxSlip = Math.max(maxSlip, Math.abs(v.bodySlipDeg));
    if (rot1 === 0 && t >= 1) {
      rot1 = travel;
      kmh1 = v.speedKmh;
    }
  }
  return `rot_1s=${f0(-rot1)} rot_2.5s=${f0(-travel)} maxslip=${f0(maxSlip)} kmh_1s=${f0(kmh1)} exit_kmh=${f0(v.speedKmh)} final_slip=${f0(v.bodySlipDeg)}`;
}

/**
 * A drift after a short handbrake flick at 60 km/h (0.35 s, full left), then for 3 s: throttle and a steer.
 * `into` > 0 steers into the turn, < 0 counter-steers; a function of the time gives a keyboard pattern (digital steer).
 */
function drift(car: string, s: Surface, throttle: number, into: number | ((t: number) => number)) {
  const { v, step } = makeCar(car, s);
  runUp(v, step, 60);
  let t = 0;
  for (; t < 0.35; t += PHYSICS_DT) step({ ...noInput(), steer: -1, handbrake: true });
  let slipSum = 0, n = 0, inDrift = 0, minK = 999, spun = false, turn = 0, latSum = 0;
  let prevHead = Math.atan2(v.velocity.z, v.velocity.x);
  const slips: number[] = [];
  for (t = 0; t < 3; t += PHYSICS_DT) {
    // left-hand drift: slip > 0; steering into it is negative steer
    const k = typeof into === 'number' ? into : into(t);
    step({ ...noInput(), throttle, steer: -k, digitalSteer: typeof into !== 'number' });
    const sl = v.bodySlipDeg;
    if (Math.abs(sl) > 100) spun = true;
    const head = Math.atan2(v.velocity.z, v.velocity.x);
    const dh = norm(((head - prevHead) * 180) / Math.PI);
    prevHead = head;
    if (t > 0.5) {
      turn += dh;
      latSum += (Math.abs(dh / PHYSICS_DT) * (Math.PI / 180) * v.velocity.length()) / 9.81;
      slipSum += sl;
      n++;
      if (sl > 12 && sl < 55) inDrift += PHYSICS_DT;
      minK = Math.min(minK, v.speedKmh);
    }
    if (Math.abs(t - 1) < PHYSICS_DT / 2 || Math.abs(t - 2) < PHYSICS_DT / 2 || Math.abs(t - 2.99) < PHYSICS_DT / 2) slips.push(sl);
  }
  return `slip@1/2/3s=${slips.map(f0).join('/')} mean=${f0(slipSum / Math.max(1, n))} drifting=${inDrift.toFixed(1)}s/2.5 path_turn=${f0(Math.abs(turn))}deg/2.5s lat_g=${(latSum / Math.max(1, n)).toFixed(2)} min_kmh=${f0(minK)} end_kmh=${f0(v.speedKmh)}${spun ? ' SPUN' : ''}`;
}

/** Keyboard full lock at speed for 2.5 s with throttle held: the corner the car can make. */
function steer(car: string, s: Surface, kmh: number) {
  const { v, step } = makeCar(car, s);
  runUp(v, step, kmh);
  const p0 = v.position.clone();
  let maxYaw = 0, maxSlip = 0, latG = 0, t = 0;
  for (; t < 2.5; t += PHYSICS_DT) {
    step({ ...noInput(), throttle: 0.6, steer: 1, digitalSteer: true });
    maxYaw = Math.max(maxYaw, Math.abs(v.yawRateDeg));
    maxSlip = Math.max(maxSlip, Math.abs(v.bodySlipDeg));
    if (t > 1) latG = Math.max(latG, (Math.abs(v.yawRateDeg) * Math.PI / 180 * v.velocity.length()) / 9.81);
  }
  const lock = (v.steerLockScale(kmh) * 100).toFixed(0);
  return `from=${kmh} lock=${lock}% wheel=${v.wheelAngleDeg.toFixed(1)}deg peak_yaw=${f0(maxYaw)}deg/s lat_g=${latG.toFixed(2)} maxslip=${f0(maxSlip)} heading=${f0(v.yawDeg)}deg kmh=${f0(v.speedKmh)} moved=${f0(v.position.distanceTo(p0))}m`;
}

/** Full throttle from a standstill: engine rpm against the rpm the road speed gives, and wheelspin. */
function launch(car: string, s: Surface) {
  const { v, step } = makeCar(car, s);
  for (let i = 0; i < 60; i++) step(noInput());
  const out: string[] = [];
  let maxSpin = 0;
  for (let t = 0; t < 3; t += PHYSICS_DT) {
    step({ ...noInput(), throttle: 1 });
    const ratio = Math.abs(v.gearRatio()) * v.t.finalDrive;
    const roadRpm = (v.forwardSpeed / v.t.wheelRadius) * 60 / (2 * Math.PI) * ratio;
    const driven = v.wheels.filter((_, i) => v.defs[i].driven);
    maxSpin = Math.max(maxSpin, ...driven.map((w) => w.longSlipCms / 100));
    for (const at of [0.25, 0.5, 1, 2]) {
      if (Math.abs(t - at) < PHYSICS_DT / 2) out.push(`${at}s: g${v.gear} ${f0(v.forwardSpeedKmh)}kmh rpm ${f0(v.rpm)}/road ${f0(roadRpm)}`);
    }
  }
  return `${out.join(' | ')} | max wheelspin ${maxSpin.toFixed(1)} m/s | 3s ${f0(v.forwardSpeedKmh)}kmh`;
}

for (const car of CARS) {
  for (const s of SURFACES) {
    const tag = `${car.padEnd(5)} ${s.padEnd(6)}`;
    if (TESTS.includes('hb')) {
      console.log(`${tag} hb 0.3s  ${handbrake(car, s, 0.3)}`);
      console.log(`${tag} hb 0.8s  ${handbrake(car, s, 0.8)}`);
    }
    if (TESTS.includes('drift')) {
      console.log(`${tag} drift thr.8 into.3  ${drift(car, s, 0.8, 0.3)}`);
      console.log(`${tag} drift thr.8 centre  ${drift(car, s, 0.8, 0)}`);
      console.log(`${tag} drift thr.8 counter ${drift(car, s, 0.8, -0.6)}`);
      console.log(`${tag} drift lift  centre  ${drift(car, s, 0, 0)}`);
      // the keyboard: full lock into the turn held, the key released after 0.6 s, a 0.4 s counter-steer tap at 1 s
      console.log(`${tag} keys  hold into   ${drift(car, s, 1, () => 1)}`);
      console.log(`${tag} keys  tap, release ${drift(car, s, 1, (t) => (t < 0.6 ? 1 : 0))}`);
      console.log(`${tag} keys  counter tap ${drift(car, s, 1, (t) => (t < 0.6 ? 1 : t >= 1 && t < 1.4 ? -1 : 0))}`);
    }
    if (TESTS.includes('steer')) {
      console.log(`${tag} steer ${steer(car, s, 70)}`);
      console.log(`${tag} steer ${steer(car, s, 110)}`);
    }
    if (TESTS.includes('launch')) console.log(`${tag} launch ${launch(car, s)}`);
  }
}
