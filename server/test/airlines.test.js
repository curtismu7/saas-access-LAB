// The airline (AIRLINE.name, from the shared brand file) is the default story (owner, 2026-11-28; name 2026-12-05). The airline run must not carry any other pack's names or a retired brand;
// an unknown or older vertical id keeps working. The old brand strings come from the other packs themselves, so a new pack is covered too.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DEFAULT_CAST, DEFAULT_VERTICAL, VERTICALS, loadCast, unfilled, verticalFrom } from '../src/cast.js';
import { buildStory, rawStory } from '../src/story.js';
import { buildDiagram, DIAGRAM_NAMES } from '../src/diagramData.js';
import { MOCK_TABLE } from '../src/mockTable.js';
import { get, json, post, withServer } from './helpers.js';
import { AIRLINE, RETIRED_AIRLINE_NAMES, findRetiredNames } from '../src/brand/airlineBrand.js';

// Brands retired from the family's airline story (the Meridian Air and rename-only wave) plus the brands of the older packs.
const RETIRED = ['Meridian Air', 'Meridian Journeys', 'Skyline Air', 'Northwind Air', 'Contoso Air', 'Tessera Travel', 'AeroGuard', 'Fabrikam', 'Northwind', 'Contoso', 'Harbor', 'Vellum'];
const mine = new Set(Object.values(VERTICALS.airlines));
const otherNames = () => Object.entries(VERTICALS).filter(([k]) => k !== 'airlines').flatMap(([k, c]) => Object.values(c).filter((v) => !mine.has(v)).map((v) => [k, v]));
// Whole names only: finance's `payments-api` must not match inside the airline's own `fare-payments-api`.
const has = (text, w) => new RegExp(`(?<![\\w.-])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`, 'i').test(text);
const leaks = (text) => [...new Set([...RETIRED, ...otherNames().map(([, v]) => v)])].filter((w) => has(text, w));

test('the default vertical is airlines, the shared AIRLINE name and host, and a fresh run shows it', async () => {
  assert.equal(DEFAULT_VERTICAL, 'airlines');
  assert.equal(DEFAULT_CAST, VERTICALS.airlines);
  assert.deepEqual([DEFAULT_CAST.castBrand, DEFAULT_CAST.castHost], [AIRLINE.name, AIRLINE.host]);
  assert.equal(loadCast('/nonexistent').castBrand, AIRLINE.name);
  await withServer(async (url) => {
    const s = await json(await get(url, '/api/story'));
    assert.equal(s.vertical, 'airlines'); assert.equal(s.cast.castBrand, AIRLINE.name);
    assert.equal(s.verticals[0], 'airlines');
    assert.ok(JSON.stringify(s.talkTrack).includes(AIRLINE.name));
    const m = await json(await get(url, '/api/state?mode=mock'));
    assert.equal(m.vertical, 'airlines');
  });
});

test('the intro on the default page names the customer; each other pack names its own brand', async () => {
  await withServer(async (url) => {
    const intro = async (q = '') => (await json(await get(url, `/api/story${q}`))).intro;
    assert.ok((await intro()).includes(`${AIRLINE.name} sees this on every platform its engineers use`));
    for (const [v, brand] of [['finance', 'Fabrikam Bank'], ['health', 'Contoso Health'], ['retail', 'Northwind Retail']]) {
      const t = await intro(`?vertical=${v}`);
      assert.ok(t.includes(`${brand} sees this`), v); assert.ok(!t.includes(AIRLINE.shortName), v);
    }
  });
});

test('no other pack\'s name and no retired brand anywhere in the airline run: story, diagrams, every Mock scenario, the preset answers', async () => {
  assert.ok(otherNames().length > 40, 'the sweep has names to look for');
  assert.deepEqual(leaks(JSON.stringify(buildStory(DEFAULT_CAST, 'airlines'))), [], 'story');
  for (const n of DIAGRAM_NAMES) assert.deepEqual(leaks(JSON.stringify(buildDiagram(DEFAULT_CAST, n))), [], `diagram ${n}`);
  const table = MOCK_TABLE.verticals.airlines;
  assert.deepEqual(leaks(JSON.stringify(table)), [], 'the generated Mock table, base and every scenario');
  assert.equal(table.scenarios.length, 6);
  await withServer(async (url) => {
    for (const sc of table.scenarios) {
      const r = await get(url, `/api/state?mode=mock&scenario=${sc.id}`);
      assert.deepEqual(leaks(JSON.stringify(await json(r))), [], `GET mock ${sc.id}`);
    }
    assert.deepEqual(leaks(JSON.stringify(await json(await get(url, '/api/diagram?name=request-to-removal')))), []);
    const pre = await json(await post(url, '/api/preview', { mode: 'live', request: { requestedBy: DEFAULT_CAST.castManager, subjectKind: 'human', subjectId: DEFAULT_CAST.castEngineer, platform: 'github', resource: 'gh-repo-core', level: 'read', durationMin: 30, policyId: 'pol-code-read', reason: 'incident coverage' } }));
    assert.equal(pre.preview.ok, true, 'the default engine knows the airline cast');
    assert.deepEqual(leaks(JSON.stringify(pre)), []);
  });
});

test('the sweep itself catches a leak (it is not a vacuous check)', () => {
  assert.ok(leaks('welcome to Fabrikam Bank').includes('Fabrikam Bank'));
  assert.deepEqual(leaks('repo fare-payments-api'), [], 'a whole-name match, not a substring of the airline\'s own name');
  assert.ok(leaks(`ask ${VERTICALS.finance.castEngineer}`).length > 0);
  assert.ok(leaks('Meridian Air boarding').includes('Meridian Air'));
});

test('findRetiredNames finds no retired airline name in the rendered airline run: story, talk track, diagrams, Mock table, API answers, generated files', async () => {
  const fileText = (f) => fs.readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
  assert.deepEqual(findRetiredNames(JSON.stringify(buildStory(DEFAULT_CAST, 'airlines'))), [], 'story');
  for (const n of DIAGRAM_NAMES) assert.deepEqual(findRetiredNames(JSON.stringify(buildDiagram(DEFAULT_CAST, n))), [], `diagram ${n}`);
  assert.deepEqual(findRetiredNames(JSON.stringify(MOCK_TABLE.verticals.airlines)), [], 'Mock table');
  for (const f of ['docs/talk-track.md', 'content-pack.json', 'server/src/mockTable.json', 'customer.config.example.json']) assert.deepEqual(findRetiredNames(fileText(f)), [], f);
  await withServer(async (url) => {
    assert.deepEqual(findRetiredNames(JSON.stringify(await json(await get(url, '/api/story')))), [], 'GET /api/story');
    for (const sc of MOCK_TABLE.verticals.airlines.scenarios) assert.deepEqual(findRetiredNames(JSON.stringify(await json(await get(url, `/api/state?mode=mock&scenario=${sc.id}`)))), [], sc.id);
  });
  const [oldName] = RETIRED_AIRLINE_NAMES;
  assert.deepEqual(findRetiredNames(`welcome to ${oldName}`), [oldName], 'the scan is not vacuous');
});

test('customer.config.example.json (JSON, cannot import) names the shared AIRLINE brand and host', () => {
  const ex = JSON.parse(fs.readFileSync(new URL('../../customer.config.example.json', import.meta.url), 'utf8'));
  assert.deepEqual([ex.cast.brand, ex.cast.host], [AIRLINE.name, AIRLINE.host]);
});

test('the airline pack defines every token of the story, the diagrams and the resource names (an undefined token fails here)', () => {
  const text = JSON.stringify([rawStory(), DIAGRAM_NAMES.map((n) => buildDiagram(DEFAULT_CAST, n))]);
  assert.deepEqual(unfilled(text, VERTICALS.airlines), []);
  assert.deepEqual(unfilled('{{castBrand}} {{castTailNumber}}', VERTICALS.airlines), ['castTailNumber'], 'a token the pack lacks is reported, not filled');
});

test('an unknown vertical falls back to airlines without a crash; finance, health and retail ids still select their own packs', async () => {
  for (const bad of ['airline', 'banking', '__proto__', '']) assert.equal(verticalFrom(bad), 'airlines', bad);
  await withServer(async (url) => {
    for (const bad of ['nope', 'airline', '__proto__']) assert.equal((await json(await get(url, `/api/story?vertical=${bad}`))).cast.castBrand, AIRLINE.name, bad);
    for (const [v, brand] of [['finance', 'Fabrikam Bank'], ['health', 'Contoso Health'], ['retail', 'Northwind Retail']]) assert.equal((await json(await get(url, `/api/story?vertical=${v}`))).cast.castBrand, brand, v);
  });
});

test('a saved customer.config.json brand still overrides the airline default, and the airline engineer cannot collide with another person', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sal-air-')); const f = path.join(dir, 'customer.config.json');
  try {
    fs.writeFileSync(f, JSON.stringify({ cast: { brand: 'Acme Air', engineer: 'sam.lee', host: 'acme' } }));
    const c = loadCast(f);
    assert.deepEqual([c.castBrand, c.castEngineer, c.castHost, c.castManager], ['Acme Air', 'sam.lee', 'acme', VERTICALS.airlines.castManager]);
    fs.writeFileSync(f, JSON.stringify({ cast: { engineer: VERTICALS.airlines.castManager } }));
    assert.equal(loadCast(f).castEngineer, VERTICALS.airlines.castEngineer);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
