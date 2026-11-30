// Live is reachable only when the process started with SAL_LAB_MODE=live. Any other process refuses a request for mode=live on every route that takes a
// mode (state, run-observability, preview, every write) with 409 live_not_enabled; Mock is untouched. A started-live process behaves as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp, startHttpServer } from '../src/app.js';
import { createHealth } from '../src/health.js';
import { get, post, put, spec, withServer } from './helpers.js';

const WRITES = [
  ['post', '/api/requests', { request: spec() }],
  ['post', '/api/requests/req-0001/decision', { decision: { approver: 'x', decision: 'approve', via: 'console' } }],
  ['post', '/api/requests/req-0001/cancel', { by: 'x' }],
  ['post', '/api/clock', { clock: { minutes: 5 } }],
  ['post', '/api/reaper/run', {}],
  ['post', '/api/drift/reconcile', {}],
  ['post', '/api/drift/remediate', { findingId: 'f' }],
  ['post', '/api/platforms/out-of-band', { change: {} }],
  ['post', '/api/platforms/sync', { change: {} }],
  ['put', '/api/policies/pol-code-write', { policy: {} }],
  ['post', '/api/policies/pol-code-write/retire', {}],
  ['put', '/api/integrations', { integrations: {} }],
];
const send = (url, [method, path, body], mode) => (method === 'put' ? put : post)(url, path, { ...body, mode, vertical: 'finance' });

test('not enabled: /api/info says so, and mode=live is refused 409 live_not_enabled on state, run-observability and preview', () => withServer(async (url) => {
  const info = await (await get(url, '/api/info')).json();
  assert.equal(info.liveEnabled, false);
  for (const res of [
    await get(url, '/api/state?mode=live'),
    await get(url, '/api/run-observability?mode=live'),
    await post(url, '/api/preview', { mode: 'live', vertical: 'finance', request: spec() }),
  ]) {
    assert.equal(res.status, 409);
    const b = await res.json();
    assert.equal(b.error, 'live_not_enabled');
    assert.match(b.message, /SAL_LAB_MODE=live/);
    assert.notEqual(b.error, 'real_not_available'); // a distinct code from the Real refusal
  }
}, { liveEnabled: false }));

test('not enabled: every write with mode=live is refused 409 live_not_enabled and changes nothing', () => withServer(async (url, { workspaces }) => {
  for (const w of WRITES) {
    const res = await send(url, w, 'live');
    assert.equal(res.status, 409, `${w[0]} ${w[1]}`);
    assert.equal((await res.json()).error, 'live_not_enabled', `${w[0]} ${w[1]}`);
  }
  assert.equal(workspaces.size(), 0, 'no workspace slot was created');
}, { liveEnabled: false }));

test('not enabled: Mock still works (state, preview) and a Mock write keeps its own 409', () => withServer(async (url) => {
  assert.equal((await get(url, '/api/state?mode=mock')).status, 200);
  assert.equal((await post(url, '/api/preview', { mode: 'mock', vertical: 'finance', request: spec() })).status, 200);
  const w = await send(url, WRITES[0], 'mock');
  assert.equal(w.status, 409);
  assert.equal((await w.json()).error, 'mock_is_read_only');
}, { liveEnabled: false }));

test('enabled: /api/info says so and Live answers as before', () => withServer(async (url) => {
  assert.equal((await (await get(url, '/api/info')).json()).liveEnabled, true);
  assert.equal((await get(url, '/api/state?mode=live')).status, 200);
  assert.equal((await get(url, '/api/run-observability?mode=live')).status, 200);
  assert.equal((await post(url, '/api/preview', { mode: 'live', vertical: 'finance', request: spec() })).status, 200);
  const w = await send(url, WRITES[0], 'live');
  assert.equal(w.status, 200);
  assert.equal((await w.json()).ok, true);
}, { liveEnabled: true }));

// The default (no option) is the process environment read when the app is created, which is what index.js does at start.
async function withDefaultApp(env, fn) {
  const saved = process.env.SAL_LAB_MODE;
  if (env === undefined) delete process.env.SAL_LAB_MODE; else process.env.SAL_LAB_MODE = env;
  const health = createHealth({ runChecks: async () => [], intervalMs: 3_600_000 });
  await health.ready;
  const { server, url } = await startHttpServer({ port: 0, host: '127.0.0.1', app: createApp({ health, configFile: '/nonexistent/customer.config.json' }) });
  try { await fn(url.replace(/\/$/, '')); } finally {
    health.stop(); await new Promise((res) => server.close(res));
    if (saved === undefined) delete process.env.SAL_LAB_MODE; else process.env.SAL_LAB_MODE = saved;
  }
}

test('by default Live is enabled only for a process started with SAL_LAB_MODE=live', async () => {
  for (const env of [undefined, '', 'mock']) {
    await withDefaultApp(env, async (url) => {
      assert.equal((await (await get(url, '/api/info')).json()).liveEnabled, false);
      assert.equal((await get(url, '/api/state?mode=live')).status, 409);
    });
  }
  await withDefaultApp('live', async (url) => {
    const info = await (await get(url, '/api/info')).json();
    assert.equal(info.liveEnabled, true);
    assert.equal(info.mode, 'live');
    assert.equal((await get(url, '/api/state?mode=live')).status, 200);
  });
});
