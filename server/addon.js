import fs from 'node:fs';
import { addonEnvironment } from './addon-config.js';

try {
  const options = JSON.parse(fs.readFileSync('/data/options.json', 'utf8'));
  const env = addonEnvironment(options, process.env.SUPERVISOR_TOKEN);
  // Do not inherit standalone credentials or mock settings in ingress mode.
  for (const key of Object.keys(process.env)) {
    if (/^(HA_|MOCK$|DASHBOARD_ACCESS_TOKEN$)/.test(key)) delete process.env[key];
  }
  Object.assign(process.env, env);
  await import('./index.js');
} catch (error) {
  console.error(`Add-on startup failed: ${error.message}`);
  process.exitCode = 1;
}
