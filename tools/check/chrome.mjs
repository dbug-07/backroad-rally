// The browser the check scripts launch: CHROME_PATH, else the system Chrome on Linux, else (undefined)
// playwright-core's own Chromium (install it with `npx playwright-core install chromium`).
import { existsSync } from 'node:fs';

const LINUX_CHROME = '/usr/bin/google-chrome-stable';

// On Windows, headless Chromium renders in software (about 3 fps) unless it is pointed at the GPU through D3D11.
// The scripts read CHROME_ARGS as they start; this module is imported first, so setting it here is enough.
if (process.platform === 'win32' && process.env.CHROME_ARGS === undefined) {
  process.env.CHROME_ARGS = '--use-angle=d3d11 --ignore-gpu-blocklist --enable-gpu';
}

export function defaultChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  return existsSync(LINUX_CHROME) ? LINUX_CHROME : undefined;
}
