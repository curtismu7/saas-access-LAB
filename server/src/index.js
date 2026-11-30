import { installNetguard } from './netguard.js';
import { startHttpServer, createApp } from './app.js';
import { allPassed, runChecks } from './doctor.js';
import { assertBindAllowed, bindHost, resolvePort } from './safety.js';
import { modeFrom } from './config.js';
import { applySharedSettings } from './settings.js';
import { aiGuardConfig } from './aiguardProbe.js';
import { createRunLog } from './runObs.js';

// The one shared settings file (rulebook): ~/Development/.env, or STANDALONE_ENV. Optional; only this lab's own keys are taken; never printed.
applySharedSettings();

// The ONE allowed outbound is the AI Guard button's AI gateway hostname from the settings (CENTRAL_AGENT_A2A_URL); everything else is refused. Real is not available: this lab has no Real run mode.
installNetguard(aiGuardConfig().host ? [aiGuardConfig().host] : []);

const checks = await runChecks();
if (!allPassed(checks)) {
  for (const c of checks.filter((x) => x.level === 'fail')) console.error(`[saas-access-lab] refusing to start: ${c.id}: ${c.detail}`);
  process.exit(1);
}
const mode = modeFrom(process.env); // refuses anything but mock or live
const host = assertBindAllowed(bindHost(), process.env);
// Rule 27: each Live decision leaves one timestamped line on stdout (the only place a Live run is written down; tests use a silent writer).
const { url } = await startHttpServer({ port: resolvePort(), host, app: createApp({ runLog: createRunLog({ write: (s) => process.stdout.write(s) }) }) });
console.log(`[saas-access-lab] simulated lab at ${url} (opens in ${mode} mode; loopback, and outbound only to the AI gateway host when CENTRAL_AGENT_A2A_URL is set)`);
console.log(`[saas-access-lab] health: ${url}api/health`);
