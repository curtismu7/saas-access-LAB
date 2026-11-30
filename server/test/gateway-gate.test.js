// POST /api/gateway-check is gated by mode. The served app has no Real run mode, so with a door configured whose host the REAL netguard admits
// (the host of CENTRAL_AGENT_A2A_URL, the AI Guard exception), a direct POST must still answer 409 mock_mode before any settings read or network
// access. The netguard is the real one, installed the way server/src/index.js installs it; a spy on fetch (installed after the guard, so it sees
// every call before the guard does) proves zero outbound calls reach that host.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { installNetguard } from '../src/netguard.js';
import { aiGuardConfig } from '../src/aiguardProbe.js';
import { post, withServer } from './helpers.js';

const GW = 'https://aigw.example.invalid:8443';

async function withAdmittedDoor(fn) {
  const saved = { ...process.env };
  Object.assign(process.env, {
    STANDALONE_ENV: '/nonexistent/none.env', CENTRAL_AGENT_A2A_URL: `${GW}/a2a`, CENTRAL_AGENT_A2A_BEARER: 'sk-test',
    SAL_GW_URL: GW, SAL_GW_APPS: 'aggregate', SAL_GW_KEY_TESTER: `fake-key-${randomBytes(12).toString('hex')}`,
  });
  const guard = installNetguard([aiGuardConfig(process.env).host]);
  const guarded = globalThis.fetch;
  const calls = [];
  globalThis.fetch = (u, init) => { calls.push(String(u)); return guarded(u, init); };
  try { await withServer((url) => fn(url, { guard, calls })); } finally {
    globalThis.fetch = guarded;
    guard.restore();
    for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
    Object.assign(process.env, saved);
  }
}

test('with SAL_GW_URL on the one host netguard admits, a direct POST /api/gateway-check answers 409 mock_mode and makes no call to it', () => withAdmittedDoor(async (url, { guard, calls }) => {
  // the guard really admits this host: a fetch to it is not refused with "network blocked" and not recorded
  await assert.rejects(fetch(`${GW}/`, { signal: AbortSignal.timeout(2000) }), (e) => !/network blocked/.test(`${e.message} ${e.cause?.message ?? ''}`));
  calls.length = 0;
  for (const body of [{}, { app: 'aggregate', caller: 'tester' }]) {
    const res = await post(url, '/api/gateway-check', body);
    assert.equal(res.status, 409);
    const b = await res.json();
    assert.equal(b.error, 'mock_mode');
    assert.match(b.message, /no Real run mode and never calls a gateway/);
  }
  assert.deepEqual(calls.filter((u) => u.startsWith(GW)), [], 'no fetch to the gateway host');
  assert.deepEqual(guard.attempts, [], 'no refused attempt either');
}));
