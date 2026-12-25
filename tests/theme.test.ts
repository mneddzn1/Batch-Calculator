import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dictionaries } from '../lib/output/i18n.ts';
import { THEME_COLOR, toTheme } from '../lib/core/theme-names.ts';

const css = (name: string) => readFileSync(new URL(`../app/${name}.css`, import.meta.url), 'utf8');

test('the site is dark, only the word light switches it to light', () => {
  assert.equal(toTheme('light'), 'light');
  for (const value of [undefined, '', 'dark', 'LIGHT', ' light', 'light"><script>', '__proto__']) assert.equal(toTheme(value), 'dark');
});

test('the theme button has a different name for each theme, in both languages', () => {
  for (const { nav } of Object.values(dictionaries)) {
    assert.ok(nav.dark.trim() && nav.light.trim());
    assert.notEqual(nav.dark, nav.light);
  }
});

test("the phone's own bar has the colour of the top bar", () => {
  assert.ok(css('globals').includes(`--ground: ${THEME_COLOR.light};`));
  assert.ok(css('dark').includes(`--nav-bg: ${THEME_COLOR.dark};`));
});

test('the light theme has no glow and no lamp: every rule about light is only for the dark theme', () => {
  const both = css('motion').split('\n').filter((line) => line.includes(':root[data-theme]'));
  assert.ok(both.length);
  for (const line of both) assert.ok(!/\bon-|glow|lamp|pool|--lit/.test(line), line);
});
