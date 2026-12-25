import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dictionaries } from '../lib/output/i18n.ts';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the data download covers every table that belongs to a person', () => {
  const sql = readdirSync(new URL('../supabase/migrations', import.meta.url)).map((f) => read(`supabase/migrations/${f}`)).join('\n');
  const tables = [...sql.matchAll(/create table public\.(\w+)/g)].map((m) => m[1]);
  assert.ok(tables.length >= 10);
  const route = read('app/account/export/route.ts');
  // ai_imports only counted uses of a feature that is gone, and nobody can read it.
  for (const table of tables) if (table !== 'ai_imports') assert.match(route, new RegExp(`\\b${table}\\b`), table);
});

test('nothing loads the data download before someone presses it', () => {
  for (const page of ['app/account/page.tsx', 'app/account/delete/page.tsx']) {
    const links = [...read(page).matchAll(/<(\w+)[^<>]*href="\/account\/export"/g)].map((m) => m[1]);
    assert.deepEqual(links, ['a'], page);
  }
});

test('the account texts are filled in for both languages, without em dashes', () => {
  for (const [lang, t] of Object.entries(dictionaries)) {
    for (const [key, value] of Object.entries(t.account)) {
      const text = typeof value === 'function' ? value('a@b.co') : [value].flat().join('');
      assert.ok(text.trim() && !text.includes('\u2014'), `${lang} ${key}`);
      if (lang === 'ar') assert.match(text, /[\u0621-\u064A]/, key);
    }
  }
});
