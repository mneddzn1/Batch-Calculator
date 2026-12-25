// Who may do what: requests from other sites, and choosing a new password.
import test from 'node:test';
import assert from 'node:assert/strict';
import { provedByEmail } from '../lib/core/email-proof.ts';
import { fromOurSite } from '../lib/input/same-site.ts';

const ask = (method: string, origin?: string) => fromOurSite(new Request('https://batch.example/api/recipes/x.png', {
  method, headers: { host: 'batch.example', ...(origin !== undefined && { origin }) },
}));

test('only our own site may change something', () => {
  assert.ok(ask('POST', 'https://batch.example'));
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    for (const origin of [undefined, '', 'null', 'https://evil.example', 'https://batch.example.evil.example', 'https://evil.example/batch.example', 'batch.example']) {
      assert.equal(ask(method, origin), false, `${method} ${origin}`);
    }
  }
});

test('anyone may read: the login decides what they see', () => {
  for (const method of ['GET', 'HEAD']) assert.ok(ask(method) && ask(method, 'https://evil.example'));
});

test('only a fresh link from an email replaces the current password', () => {
  const now = 1_800_000_000;
  const amr = (method: string, age: number) => [{ method, timestamp: now - age }];
  for (const method of ['otp', 'recovery', 'magiclink']) {
    assert.ok(provedByEmail(amr(method, 60), now), method);
    assert.equal(provedByEmail(amr(method, 3601), now), false, `${method}, too old`);
  }
  for (const method of ['password', 'oauth', 'token_refresh', 'email/signup']) assert.equal(provedByEmail(amr(method, 1), now), false, method);
  for (const odd of [undefined, null, 'otp', {}, [], [null], ['otp'], [{ method: 'otp' }], [{ method: 'otp', timestamp: '1799999999' }]]) assert.equal(provedByEmail(odd, now), false);
});
