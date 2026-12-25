import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTACT } from '../lib/output/contact.ts';
import { PRIVACY, type Privacy } from '../lib/output/privacy.ts';

const { en, ar } = PRIVACY;
/** Every piece of text on the page, with its place, so a failed test says where to look. */
const texts = (p: Privacy): [string, string][] => [
  ['updated', p.updated],
  ...p.title.map((s, i): [string, string] => [`title ${i}`, s]),
  ['intro', p.intro],
  ...p.parts.flatMap((part, i): [string, string][] => [[`part ${i} title`, part.title], ...part.text.map((s, j): [string, string] => [`part ${i} text ${j}`, s])]),
];
const emails = (p: Privacy) => texts(p).reduce((n, [, s]) => n + s.split(CONTACT.email).length - 1, 0);

test('the privacy policy has the same parts and paragraphs in both languages', () => {
  assert.ok(en.parts.length > 0);
  assert.equal(ar.title.length, en.title.length);
  assert.deepEqual(ar.parts.map((p) => p.text.length), en.parts.map((p) => p.text.length));
});

test('no text in the privacy policy is empty or has an em dash', () => {
  for (const [lang, p] of Object.entries(PRIVACY)) {
    for (const part of p.parts) assert.ok(part.text.length > 0, `${lang}: ${part.title}`);
    for (const [place, s] of texts(p)) {
      assert.ok(s.trim(), `${lang} ${place} is empty`);
      assert.ok(!s.includes('\u2014'), `${lang} ${place} has an em dash`);
    }
  }
});

test('both languages name the contact email equally often', () => {
  assert.ok(emails(en) > 0);
  assert.equal(emails(ar), emails(en));
});

test('the Arabic privacy policy is in Arabic', () => {
  for (const [place, s] of texts(ar)) assert.match(s, /[\u0621-\u064A]/, `ar ${place}`);
});
