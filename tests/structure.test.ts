// Keeps lib/ tidy. What comes in is in lib/input, the thinking is in lib/core, what goes out is in lib/output.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';

const LIB = new URL('../lib/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const files = (readdirSync(LIB, { recursive: true }) as string[]).filter((f) => /\.(ts|js)$/.test(f)).map((f) => f.split(sep).join('/'));
const imports = (file: string) => [...readFileSync(join(LIB, file), 'utf8').matchAll(/(?:\bfrom|\bimport|\bimport\(|\brequire\()\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
/** The folder of lib/ an import points to, or null for a package. */
const target = (file: string, spec: string) => (spec.startsWith('.') ? relative(LIB, join(LIB, dirname(file), spec)).split(sep)[0] : null);

test('lib has exactly three folders and no loose files', () => {
  assert.deepEqual(readdirSync(LIB).sort(), ['core', 'input', 'output']);
});

test('core stands alone: no input, no output, no packages', () => {
  for (const f of files.filter((x) => x.startsWith('core/'))) {
    for (const spec of imports(f)) assert.equal(target(f, spec), 'core', `${f} imports ${spec}`);
  }
});

test('input and output only know core, never each other', () => {
  for (const f of files) {
    const own = f.split('/')[0];
    for (const spec of imports(f)) {
      const to = target(f, spec);
      if (to) assert.ok(to === own || to === 'core', `${f} imports ${spec}`);
      assert.ok(!spec.startsWith('@/'), `${f}: use a relative path inside lib, not ${spec}`);
    }
  }
});

test('every API route goes through withUser with its request, so other sites are always refused', () => {
  const API = new URL('../app/api/', import.meta.url);
  const routes = (readdirSync(API, { recursive: true }) as string[]).filter((f) => f.endsWith('route.ts'));
  assert.ok(routes.length >= 14);
  for (const f of routes) {
    const code = readFileSync(new URL(f.split(sep).join('/'), API), 'utf8');
    const handlers = code.match(/export (async )?(function|const) (GET|HEAD|POST|PUT|PATCH|DELETE)\b/g) ?? [];
    assert.ok(handlers.length > 0, f);
    assert.equal(code.match(/return withUser\(request, /g)?.length, handlers.length, f);
  }
});
