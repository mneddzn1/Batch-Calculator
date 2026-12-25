import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { TRIP_COOKIE, TRIP_OPTIONS, googleAddress, newTrip, packTrip, readForm, readTrip, sameState, staleLoginCookies } from '../lib/input/google.ts';

const SITE = 'https://cr8-two.vercel.app';
const post = (body: BodyInit, type = 'application/x-www-form-urlencoded') =>
  new Request(`${SITE}/auth/google`, { method: 'POST', body, headers: { 'content-type': type } });

test('the address asks Google for an ID token, sent back to our own site', () => {
  const trip = newTrip('/recipes');
  const url = new URL(googleAddress('id.apps.googleusercontent.com', SITE, trip));
  assert.equal(url.origin + url.pathname, 'https://accounts.google.com/o/oauth2/v2/auth');
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    client_id: 'id.apps.googleusercontent.com', redirect_uri: `${SITE}/auth/google`, response_type: 'id_token',
    response_mode: 'form_post', scope: 'openid email profile', state: trip.state,
    nonce: createHash('sha256').update(trip.nonce).digest('hex'), prompt: 'select_account',
  });
  assert.ok(!url.href.includes(trip.nonce), 'Google must never see the real nonce');
});

test('every trip has new random numbers, and the cookie gives them back', () => {
  const a = newTrip('/recipes?tab=1.2&x=a.b');
  const b = newTrip('/recipes');
  assert.equal(new Set([a.state, a.nonce, b.state, b.nonce]).size, 4);
  assert.deepEqual(readTrip(packTrip(a)), a);
});

test('nobody can send a visitor to another site after the login', () => {
  for (const bad of ['https://evil.example', '//evil.example', '/\\evil.example', '/a\nb', null, undefined]) {
    assert.equal(newTrip(bad).next, '/');
    const { state, nonce } = newTrip('/');
    assert.equal(readTrip(`${state}.${nonce}.${bad}`)?.next, '/', 'a changed cookie');
  }
});

test('a very long address does not make the cookie too big for the browser', () => {
  assert.equal(newTrip(`/${'a'.repeat(5000)}`).next, '/');
  assert.equal(newTrip(`/${'\u0645'.repeat(1000)}`).next, '/');
  assert.ok(encodeURIComponent(packTrip(newTrip(`/${'a'.repeat(1900)}`))).length < 4000);
});

test('a missing or broken cookie is refused', () => {
  const { state, nonce } = newTrip('/');
  for (const bad of [undefined, '', '..', '../', `${state}`, `${state}.short./`, `.${nonce}./`, `${state}!.${nonce}./`]) assert.equal(readTrip(bad), null, bad);
});

test('only the exact state is accepted', () => {
  const trip = newTrip('/');
  assert.ok(sameState(trip, trip.state));
  for (const bad of [null, '', trip.state.slice(1), `${trip.state}a`, newTrip('/').state, '\u0645'.repeat(43)]) assert.ok(!sameState(trip, bad));
});

test('the cookie follows the rules browsers have for its name and for a POST from Google', () => {
  assert.ok(TRIP_COOKIE.startsWith('__Secure-'));
  assert.deepEqual(TRIP_OPTIONS, { httpOnly: true, secure: true, sameSite: 'none', path: '/auth/google', maxAge: 600 });
});

test("Google's form is read, and anything else is refused", async () => {
  assert.equal((await readForm(post('state=a&id_token=b.c.d')))?.get('id_token'), 'b.c.d');
  assert.equal((await readForm(post('state=a', 'Application/X-WWW-Form-Urlencoded; charset=UTF-8')))?.get('state'), 'a');
  assert.equal(await readForm(post('{"state":"a"}', 'application/json')), null);
  assert.equal(await readForm(post('state=a', 'text/plain')), null);
  assert.equal(await readForm(post(new FormData(), 'multipart/form-data; boundary=x')), null);
  assert.equal(await readForm(new Request(SITE, { method: 'POST' })), null);
});

test('a huge form is refused before all of it is read', async () => {
  let sent = 0;
  const endless = new ReadableStream({ pull(c) { sent += 1000; c.enqueue(new Uint8Array(1000).fill(97)); } });
  const request = new Request(SITE, { method: 'POST', body: endless, duplex: 'half', headers: { 'content-type': 'application/x-www-form-urlencoded' } } as RequestInit);
  assert.equal(await readForm(request), null);
  assert.ok(sent < 30_000, `${sent}`);
});

test('leftover pieces of an older login are found, and the new ones are kept', () => {
  assert.deepEqual(staleLoginCookies(['lang', 'sb-abc-auth-token']), [0, 1, 2, 3, 4].map((i) => `sb-abc-auth-token.${i}`));
  assert.deepEqual(staleLoginCookies(['sb-abc-auth-token.0', 'sb-abc-auth-token.1']), ['sb-abc-auth-token', 'sb-abc-auth-token.2', 'sb-abc-auth-token.3', 'sb-abc-auth-token.4']);
  assert.deepEqual(staleLoginCookies(['lang', 'sb-abc-auth-token-code-verifier']), []);
});
