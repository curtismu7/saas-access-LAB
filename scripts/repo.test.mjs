import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

test('the files the standalone rules ask for are present', () => {
  for (const f of ['README.md', 'CLAUDE.md', 'LICENSE', 'Dockerfile', 'docker-compose.yml', '.github/workflows/ci.yml', 'docs/talk-track.md', 'docs/safety.md', 'docs/content-pack.schema.json', 'scripts/build-mock-table.mjs', 'docs/shelf-entry.json', 'customer.config.example.json', 'content-pack.json', 'scripts/doctor.mjs', 'scripts/reset.mjs', 'web/src/styles/standalone-ui.css', 'LICENSE', '.gitignore']) {
    assert.ok(fs.existsSync(path.join(root, f)), f);
  }
});

test('the shelf entry is valid and portable: relative composeFile, loopback url, health path, catalog id D104', () => {
  const e = JSON.parse(read('docs/shelf-entry.json')).demos[0];
  assert.equal(e.id, 'saas-access-lab');
  assert.equal(e.kind, 'Demo');
  assert.equal(e.healthPath, '/api/health');
  assert.match(e.url, /^http:\/\/localhost:72[5-9]\d$/);
  assert.equal(e.catalogId, 'D104', 'catalog id assigned 2026-10-31 (owner delegated the choice)');
  assert.equal(e.composeFile, 'saas-access-LAB/docker-compose.yml');
  assert.ok(!path.isAbsolute(e.composeFile), 'composeFile must be relative or a placeholder');
  assert.ok(!/\/Users\//.test(JSON.stringify(e)), 'no absolute home path');
});

test('customer.config.json is git-ignored, and its example only sets the three cast values', () => {
  assert.match(read('.gitignore'), /^customer\.config\.json$/m);
  assert.deepEqual(Object.keys(JSON.parse(read('customer.config.example.json')).cast).sort(), ['brand', 'engineer', 'host']);
});

test('no shipped text names a real customer, company or tenant', () => {
  const skip = new Set(['node_modules', 'dist', '.git', 'package-lock.json']);
  // The copied shared brand package lists the retired airline names on purpose (findRetiredNames); skipped by exact path.
  const vendored = new Set([path.join(root, 'server/src/brand')]);
  const hits = [];
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir)) {
      if (skip.has(name)) continue;
      const p = path.join(dir, name);
      if (vendored.has(p)) continue;
      if (fs.statSync(p).isDirectory()) walk(p);
      // leaks.json is the shared masker's corpus: thousands of random token fragments, one of which spells "uhg" by chance
      else if (!['repo.test.mjs', 'airlines.test.js', 'story.test.js', 'content-pack.test.mjs', 'corpus/leaks.json'].some((n) => p.endsWith(n))) {
        const t = fs.readFileSync(p, 'utf8').toLowerCase();
        for (const w of ['united airlines', 'mileageplus', 'datapower', 'optum', 'unitedhealth', 'uhg', 'member benefit', 'personal-agent', 'meridian air', 'meridian journeys', 'skyline air', 'northwind air', 'contoso air', 'tessera travel', 'aeroguard']) if (t.includes(w)) hits.push(`${path.relative(root, p)}: ${w}`);
      }
    }
  };
  walk(root);
  assert.deepEqual(hits, []);
});

test('the CI workflow is GitHub-hosted, Node 26 only, and carries the forbidden-strings and gitleaks jobs', () => {
  const ci = read('.github/workflows/ci.yml');
  assert.match(ci, /runs-on: ubuntu-latest/);
  assert.ok(!/self-hosted/.test(ci));
  const versions = [...ci.matchAll(/node-version: (\S+)/g)].map((m) => m[1]);
  assert.ok(versions.length >= 3 && versions.every((v) => v === '26'), versions.join());
  assert.match(ci, /forbidden-strings:/);
  assert.match(ci, /gitleaks/);
  assert.match(ci, /PORT=7259 npm run doctor/);
});

test('package.json requires Node 26 and the Dockerfile uses a Node 26 base', () => {
  assert.equal(JSON.parse(read('package.json')).engines.node, '>=26');
  assert.ok((read('Dockerfile').match(/^FROM node:26-alpine/gm) || []).length === 2);
});

test('README follows the README standard: title ends in LAB, plain Tier and Repo lines, the port text, a run-from-a-clone section; no internal names', () => {
  const r = read('README.md');
  assert.match(r.split('\n')[0], /^# .* LAB$/);
  assert.match(r, /^Tier: Demo$/m);
  assert.match(r, /^Repo: https:\/\/github\.com\/curtismu7\/saas-access-LAB$/m);
  for (const h of ['Run from a clone', 'Settings file', 'What to do if the port is taken', 'Mock and live modes', 'Health, doctor and reset', 'Docker', 'Tests', 'Troubleshooting', 'Ownership', 'What is simulated']) assert.match(r, new RegExp(`^## .*${h}`, 'mi'), h);
  assert.match(r, /lsof -iTCP:7250 -sTCP:LISTEN -n -P/);
  assert.match(r, /PORT=<other port> npm start/);
  assert.ok(!/ping-devops|cmuir/i.test(r));
  assert.ok(!/\bdoor\b/i.test(r));
});

test('docs never use the word "door"', () => {
  for (const f of ['README.md', 'CLAUDE.md', 'docs/talk-track.md', 'docs/safety.md']) assert.ok(!/\bdoor\b/i.test(read(f)), f);
});

test('the lab ships no k8s manifests (deferred by the owner, 2026-10-31)', () => {
  assert.ok(!fs.existsSync(path.join(root, 'k8s')));
});

test('README sections follow the standard order (Troubleshooting, Ownership, Not done) and list the known detection limits and the input limits; conformance is said to be run by hand', () => {
  const r = read('README.md');
  for (const limit of ['10080', '300 characters', '200 requests', '40 hops', '5 lab minutes']) assert.ok(r.includes(limit), `the README states the limit: ${limit}`);
  const at = (h) => r.indexOf(`\n## ${h}`);
  const order = ['What is simulated', 'Run from a clone', 'Settings file', 'Ports, and what to do', 'Mock and live modes', 'Health, doctor and reset', 'Docker', 'Tests', 'Troubleshooting', 'Ownership', 'Not done'].map(at);
  assert.ok(order.every((i) => i > 0), order.join());
  assert.deepEqual([...order].sort((a, b) => a - b), order, 'sections are in order');
  assert.match(r, /### Known limits of the model/);
  assert.match(r, /lab-invented/i);
  assert.match(r, /run by hand/);
  assert.match(r, /util\.parseEnv/);
});

test('app CSS follows the CSS standard: tokens only, no dark-mode media query, no forced priority, no italics, breakpoints 600 and 900 only, no purple', () => {
  const css = read('web/src/app.css');
  assert.ok(!/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/.test(css), 'no colour literal');
  assert.ok(!/prefers-color-scheme/.test(css)); assert.ok(!/!important/.test(css)); assert.ok(!/font-style:\s*italic/.test(css));
  const widths = [...css.matchAll(/@media \((?:max|min)-width: (\d+)px\)/g)].map((m) => m[1]);
  assert.ok(widths.length > 0 && widths.every((w) => w === '600' || w === '900'), widths.join());
  assert.ok(!/purple|violet|magenta|indigo/i.test(css + read('web/src/styles/standalone-ui.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/--[a-z-]+:[^;]*;/g, '')));
  const main = read('web/src/main.jsx');
  assert.ok(main.indexOf('standalone-ui.css') < main.indexOf('app.css'), 'the shared stylesheet loads before the app stylesheet');
  assert.ok(!/style=\{\{/.test(['App.jsx', 'components/RequestTab.jsx', 'components/ApprovalsTab.jsx', 'components/TimelineTab.jsx', 'components/DriftTab.jsx', 'components/PlatformsTab.jsx'].map((f) => read(`web/src/${f}`)).join('\n')), 'no style attributes outside diagram positions');
});

test('the repo carries no k8s manifests, no bare MODE and no credential field in the web code', () => {
  for (const f of ['App.jsx', 'components/RequestTab.jsx', 'components/ApprovalsTab.jsx', 'components/DriftTab.jsx', 'components/PlatformsTab.jsx']) assert.ok(!/type="password"|process\.env\.MODE/.test(read(`web/src/${f}`)), f);
});

test('the README does not describe a Mock / Live header toggle or say to switch to Live in the header (Real is not available; Live opens with SAL_LAB_MODE=live)', () => {
  const r = read('README.md');
  assert.doesNotMatch(r, /Mock \/ Live|header toggle switches|Switch to Live in the header/);
  assert.match(r, /cannot switch to Live/);
});

test("code comments no longer describe a Real/Live outbound mode: docker-compose.yml, server/src/index.js, netguard.js and settings.js say what is true", () => {
  for (const f of ['docker-compose.yml', 'server/src/index.js', 'server/src/netguard.js', 'server/src/settings.js']) assert.doesNotMatch(read(f), /Real mode's|one Real-mode outbound/, f);
  assert.match(read('docker-compose.yml'), /Real is not available: this lab has no Real run mode/);
  assert.match(read('server/src/index.js'), /Real is not available: this lab has no Real run mode/);
});
