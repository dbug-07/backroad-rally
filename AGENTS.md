# backroad rally

A browser rally game in TypeScript: three.js (WebGPURenderer, WebGPU with a WebGL2 fallback, TSL
shaders), Rapier physics, Vite. A fork of jason-c-dev/backroad-rally.

## Commands

```sh
npm ci
npm run dev             # http://localhost:5173/
npm test                # unit tests (vitest)
npm run test:handling   # headless handling checks: every car, surface and weather
npx tsx tools/test/feel.ts   # handbrake turns, held drifts, keyboard lock at speed, launches
npm run build           # tsc + production build into dist/, served under /backroad-rally/
```

- A stage straight from the URL, skipping the menus: `?stage=wales&car=pip`. The robot driver:
  `?autopilot=120`. `?timescale=4` runs the game faster than the clock. All options are in
  [docs/reference.md](docs/reference.md#url-options).
- Deploy: `.github/workflows/pages.yml` builds and publishes to GitHub Pages on a push to
  `main`. Actions and Pages are not switched on for this fork yet.
- Pull fixes from the original with `git fetch upstream` and a merge of `upstream/main`.

## Environment

- Node 24 or later.
- The browser checks in `tools/check/` need a build served by
  `node tools/check/serve.mjs`; `vite preview` does not work for them. Where there is no Linux
  Chrome they use playwright-core's own Chromium, on Windows pointed at the GPU through D3D11
  (`tools/check/chrome.mjs`). `browsers.mjs` is a Linux-only browser matrix.

## Traps

- The data, models and audio were converted from the original author's Unreal Engine project,
  which is not public. The converters in `tools/convert/` and `tools/blender/` therefore do not
  run here. The files in `public/` are the source of truth: change them directly, or write a new
  way to make new assets.
- The JSON in `public/data/` is still in Unreal units and axes (centimetres, Z up). `src/ue.ts`
  converts at load.
- Code comments cite "handoff §n". That was the original author's private design document and
  is not available; the code and `docs/reference.md` cover what it said.
- The physics was tuned to match the Unreal game, and the handling checks hold it to bands from
  that game. A deliberate handling change will move some bands; change the bands (`targets` in
  `public/data/testtrack.json`) on purpose, not to make a failure go away. Compare autopilot times
  on a stage before and after any change to `src/sim/`, `src/car/` or car data.
- The clutch, the manual gearbox, the handbrake's yaw-rate control and the drift assist are this
  fork's own, not ports of the original. The handling checks hold everything else to the
  original's bands; for these, `tools/test/feel.ts` is the measure.
- Some odd-looking code is deliberate, with the reason in
  [the making-of, chapter 7](docs/making-of/07-hard-problems.md): one trimesh collider per
  surface, instancing without `InstancedMesh`, the double sRGB conversion, the audio listener on
  the car, no MSAA on WebGPU.
