// The Mock/Real toggle of the served app. The app has no Real run mode, so a configured gateway door changes nothing: GET /api/mode never reports
// Real as available, POST /api/mode {source:'real'} is refused with 409 real_not_available, and the gateway check's 409 says what is true.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { get, post, withServer } from './helpers.js';

async function withDoorConfigured(fn) {
  const saved = { ...process.env };
  Object.assign(process.env, {
    STANDALONE_ENV: '/nonexistent/none.env',
    SAL_GW_URL: 'https://gw.example.invalid:8443', SAL_GW_APPS: 'aggregate', SAL_GW_KEY_TESTER: `fake-key-${randomBytes(12).toString('hex')}`,
  });
  try { await withServer(fn); } finally {
    for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
    Object.assign(process.env, saved);
  }
}

test('with a gateway door configured, GET /api/mode says mock and Real is not available, with a reason that names no setting to add', () => withDoorConfigured(async (url) => {
  const b = await (await get(url, '/api/mode')).json();
  assert.equal(b.source, 'mock');
  assert.equal(b.realAvailable, false);
  assert.match(b.realReason, /no Real run mode/);
  assert.doesNotMatch(b.realReason, /SAL_GW|not configured/);
}));

test('with a gateway door configured, POST /api/mode {source:"real"} is refused 409 real_not_available; mock and a bad source behave as before', () => withDoorConfigured(async (url) => {
  const res = await post(url, '/api/mode', { source: 'real' });
  assert.equal(res.status, 409);
  const b = await res.json();
  assert.equal(b.error, 'real_not_available');
  assert.match(b.message, /no Real run mode/);
  const mock = await post(url, '/api/mode', { source: 'mock' });
  assert.equal(mock.status, 200);
  assert.deepEqual(await mock.json(), { source: 'mock', realAvailable: false, realReason: null });
  assert.equal((await post(url, '/api/mode', { source: 'live' })).status, 400);
}));

test('without any gateway settings the answers are the same', () => withServer(async (url) => {
  assert.equal((await post(url, '/api/mode', { source: 'real' })).status, 409);
  assert.equal((await (await get(url, '/api/mode')).json()).realAvailable, false);
}));

test('the gateway check 409 does not claim the lab has no gateway door configured', () => withDoorConfigured(async (url) => {
  const res = await post(url, '/api/gateway-check', {});
  assert.equal(res.status, 409);
  const b = await res.json();
  assert.equal(b.error, 'mock_mode');
  assert.match(b.message, /no Real run mode/);
  assert.doesNotMatch(b.message, /no live gateway backend/);
}));
