// The REAL netguard (not a stub), installed the way server/src/index.js installs it: with the host of CENTRAL_AGENT_A2A_URL on the allowlist.
// api.test.js proves zero attempts with an EMPTY allowlist; this file proves the claim for the configured case: that one host is admitted
// and every other host (a sibling, a subdomain, a look-alike suffix) is refused and recorded.
import test from 'node:test';
import assert from 'node:assert/strict';
import dns from 'node:dns';
import { installNetguard } from '../src/netguard.js';
import { aiGuardConfig } from '../src/aiguardProbe.js';

const cfg = aiGuardConfig({ CENTRAL_AGENT_A2A_URL: 'https://AIGW.example.invalid:8443/a2a', CENTRAL_AGENT_A2A_BEARER: 'sk-test' });
const lookup = (host) => new Promise((res, rej) => dns.lookup(host, (e) => (e ? rej(e) : res())));

test('the allowlist is the host of CENTRAL_AGENT_A2A_URL, and an empty setting allows nothing', () => {
  assert.equal(cfg.host, 'aigw.example.invalid');
  assert.equal(aiGuardConfig({}).host, '');
  assert.equal(aiGuardConfig({ CENTRAL_AGENT_A2A_URL: 'not a url' }).host, '');
});

test('with CENTRAL_AGENT_A2A_URL set only that host is admitted; any other host is refused and recorded', async () => {
  const g = installNetguard(cfg.host ? [cfg.host] : []);
  try {
    // Refused hosts fail with "network blocked" and land in attempts.
    for (const other of ['other.example.invalid', 'sub.aigw.example.invalid', 'aigw.example.invalid.evil.invalid', 'evil-aigw.example.invalid']) {
      await assert.rejects(fetch(`https://${other}/`, { signal: AbortSignal.timeout(2000) }), /network blocked/, `fetch ${other}`);
      await assert.rejects(lookup(other), /network blocked/, `dns ${other}`);
      assert.ok(g.attempts.includes(`fetch:${other}`) && g.attempts.includes(`dns:${other}`), `${other} recorded`);
    }
    const refused = g.attempts.length;
    // The admitted host passes the guard: it fails later for a different reason (the name does not resolve), never with "network blocked",
    // and nothing is added to attempts.
    await assert.rejects(fetch('https://aigw.example.invalid:8443/a2a/jsonrpc', { signal: AbortSignal.timeout(2000) }), (e) => !/network blocked/.test(`${e.message} ${e.cause?.message ?? ''}`));
    await assert.rejects(lookup('aigw.example.invalid'), (e) => !/network blocked/.test(e.message));
    assert.equal(g.attempts.length, refused, 'the admitted host adds no attempt');
  } finally { g.restore(); }
});
