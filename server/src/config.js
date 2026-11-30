// Deployment configuration. SAL_LAB_MODE is the DEFAULT mode the page opens in (mock or live); the header toggle cannot switch to Live (Real is not available), so Live opens only through this setting.
// Mock is the default. Both modes are loopback-only and make zero outbound calls, except the AI Guard button when CENTRAL_AGENT_A2A_* is set. Anything else is an error, never a silent fallback.
// The one shared settings file (~/Development/.env, or STANDALONE_ENV) may carry SAL_LAB_MODE. A bare MODE is NOT read:
// the shared file is read by every standalone app, and another app's MODE must not switch this one.
export const MODES = ['mock', 'live'];
export function modeFrom(env = process.env) {
  const raw = env.SAL_LAB_MODE;
  const m = raw === undefined || raw === '' ? 'mock' : raw;
  if (!MODES.includes(m)) throw new Error(`SAL_LAB_MODE=${String(m).slice(0, 20)} is not available: use mock or live`);
  return m;
}
export const defaultMode = () => modeFrom(process.env);
export const modeOf = (v) => (MODES.includes(v) ? v : null);
