import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dictionaries } from '../lib/i18n.ts';
import { THEME_COLOR, toTheme } from '../lib/theme-names.ts';

const css = (name: string) => readFileSync(new URL(`../app/${name}.css`, import.meta.url), 'utf8');

test('only the word dark switches the dark theme on', () => {
  assert.equal(toTheme('dark'), 'dark');
  for (const value of [undefined, '', 'light', 'DARK', ' dark', 'dark"><script>', '__proto__']) assert.equal(toTheme(value), 'light');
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

test('every light the shared movement uses has a colour in both themes', () => {
  const motion = css('motion');
  const lights = [...css('light').matchAll(/(--[\w-]+):/g), ...css('dark').matchAll(/(--[\w-]+):/g)].map((m) => m[1]);
  for (const name of new Set(lights)) {
    if (!motion.includes(`var(${name})`)) continue;
    for (const theme of ['light', 'dark']) assert.ok(css(theme).includes(`${name}:`) || css('globals').includes(`${name}:`), `${name} in ${theme}`);
  }
});
