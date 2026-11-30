import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const doctor = path.join(path.dirname(fileURLToPath(import.meta.url)), 'doctor.mjs');

test('the doctor engine cycle passes on a default lab (SAL_LAB_MODE unset): Live is gated for the server, not for the in-process cycle', () => {
  const env = { ...process.env, HOME: mkdtempSync(path.join(tmpdir(), 'doctor-')), STANDALONE_ENV: '/nonexistent/none', PORT: '7299' };
  delete env.SAL_LAB_MODE;
  const r = spawnSync(process.execPath, [doctor], { env, encoding: 'utf8', timeout: 60_000 });
  assert.match(r.stdout, /PASS\s+engine-cycle/, r.stdout);
  assert.doesNotMatch(r.stdout, /FAIL\s+engine-cycle/, r.stdout);
});
