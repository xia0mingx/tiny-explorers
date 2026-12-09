import { test } from 'node:test';
import assert from 'node:assert/strict';
import { visitUrl } from '../src/visits.js';

test('no code means no counting', () => {
  assert.equal(visitUrl({ code: '', hostname: 'example.github.io' }), null);
});

test('offline or local dev sends nothing', () => {
  assert.equal(visitUrl({ code: 'abc', hostname: 'example.github.io', online: false }), null);
  assert.equal(visitUrl({ code: 'abc', hostname: 'localhost' }), null);
  assert.equal(visitUrl({ code: 'abc', hostname: '127.0.0.1' }), null);
});

test('online on the real site builds a GoatCounter hit', () => {
  const url = new URL(visitUrl({ code: 'abc', hostname: 'example.github.io', rnd: 0.123456789 }));
  assert.equal(url.origin, 'https://abc.goatcounter.com');
  assert.equal(url.pathname, '/count');
  assert.equal(url.searchParams.get('p'), '/');
  assert.equal(url.searchParams.get('rnd'), '12345678');
});
