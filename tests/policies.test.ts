import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTACT } from '../lib/output/contact.ts';
import { PRIVACY, type Policy } from '../lib/output/privacy.ts';
import { TERMS } from '../lib/output/terms.ts';

const PAGES = { 'privacy policy': PRIVACY, 'terms of use': TERMS };
/** Every piece of text on the page, with its place, so a failed test says where to look. */
const texts = (p: Policy): [string, string][] => [
  ['updated', p.updated],
  ...p.title.map((s, i): [string, string] => [`title ${i}`, s]),
  ['intro', p.intro],
  ...p.parts.flatMap((part, i): [string, string][] => [[`part ${i} title`, part.title], ...part.text.map((s, j): [string, string] => [`part ${i} text ${j}`, s])]),
];
const emails = (p: Policy) => texts(p).reduce((n, [, s]) => n + s.split(CONTACT.email).length - 1, 0);

for (const [name, { en, ar }] of Object.entries(PAGES)) {
  test(`${name}: the same parts and paragraphs in both languages`, () => {
    assert.ok(en.parts.length > 0);
    assert.equal(ar.title.length, en.title.length);
    assert.deepEqual(ar.parts.map((p) => p.text.length), en.parts.map((p) => p.text.length));
  });

  test(`${name}: no text is empty or has an em dash`, () => {
    for (const [lang, p] of Object.entries({ en, ar })) {
      for (const part of p.parts) assert.ok(part.text.length > 0, `${lang}: ${part.title}`);
      for (const [place, s] of texts(p)) {
        assert.ok(s.trim(), `${lang} ${place} is empty`);
        assert.ok(!s.includes('\u2014'), `${lang} ${place} has an em dash`);
      }
    }
  });

  test(`${name}: both languages name the contact email equally often`, () => {
    assert.ok(emails(en) > 0);
    assert.equal(emails(ar), emails(en));
  });

  test(`${name}: the Arabic one is in Arabic`, () => {
    for (const [place, s] of texts(ar)) assert.match(s, /[\u0621-\u064A]/, `ar ${place}`);
  });
}
