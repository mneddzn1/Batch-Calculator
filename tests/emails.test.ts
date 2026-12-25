// The emails in supabase/templates are pasted into Supabase by hand. These checks keep them working with the code.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { linkPath } from '../lib/input/validate.ts';

const read = (name: string) => readFileSync(new URL(`../supabase/templates/${name}`, import.meta.url), 'utf8');
const actions = readFileSync(new URL('../app/auth/actions.ts', import.meta.url), 'utf8');

test('after an email link, people land on a page of this site', () => {
  assert.equal(linkPath('/account/password'), '/account/password');
  assert.equal(linkPath('https://cr8-two.vercel.app/auth/confirm?next=%2Frecipes'), '/recipes');
  for (const bad of [null, '', 'https://evil.com', 'https://evil.com/?next=https://evil.com', 'https://evil.com/?next=//evil.com', 'https://', '//evil.com', 'http://evil.com?next=/x']) assert.equal(linkPath(bad), '/');
});

for (const [name, type] of [['confirm-signup', 'email'], ['reset-password', 'recovery']]) {
  test(`${name}: both languages, and the link goes to our own site`, () => {
    const html = read(`${name}.html`);
    const links = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]).filter((l) => !l.startsWith('mailto:'));
    assert.equal(links.length, 2);
    for (const l of links) assert.ok(l.startsWith(`{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=${type}&next=`), l);
    assert.match(html, /dir="rtl"/); assert.match(html, /dir="ltr"/);
    assert.doesNotMatch(html, /<img|<script|<style|ConfirmationURL/); // nothing to load, nothing for a spam filter to dislike
    assert.match(read(`${name}.subject.txt`), /BATCH/);
  });
}

test('the reset email knows the Arabic address the site really sends', () => {
  const address = read('reset-password.html').match(/eq \.RedirectTo "https:\/\/[^/]+([^"]+)"/)?.[1];
  assert.equal(address, '/auth/confirm?next=/account/password&lang=ar');
  assert.ok(actions.includes("/auth/confirm?next=/account/password${lang === 'ar' ? '&lang=ar' : ''}"));
  assert.match(read('confirm-signup.html'), /if \.Data\.arabic/);
  assert.ok(actions.includes('arabic: true'));
});
