import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createLoginRateLimiter,
  hashPassword,
  signAuthToken,
  verifyAuthToken,
  verifyPassword,
} from './auth.js';

test('hashes and verifies per-staff passwords safely', () => {
  const hash = hashPassword('Clinic@2026');
  assert.ok(hash.includes(':'));
  assert.equal(verifyPassword('Clinic@2026', hash), true);
  assert.equal(verifyPassword('wrong-pass', hash), false);
  assert.equal(verifyPassword('1234', null), false);
});

test('signs and verifies HMAC auth tokens', () => {
  const token = signAuthToken({
    id: 'staff-3',
    role: 'clinic_admin',
    name: 'Clinic Admin',
  });
  const payload = verifyAuthToken(token);
  assert.equal(payload.sub, 'staff-3');
  assert.equal(payload.role, 'clinic_admin');
  assert.equal(verifyAuthToken(`${token}tampered`), null);
});

test('rate limiter blocks after 5 failed attempts and resets on success', () => {
  const limiter = createLoginRateLimiter({ windowMs: 60000, maxAttempts: 5 });
  const key = '127.0.0.1:admin@aapkaclinic.com';
  const t0 = 1000000;

  for (let i = 0; i < 5; i += 1) {
    assert.equal(limiter.check(key, t0).allowed, true);
    limiter.recordFailure(key, t0);
  }
  const blocked = limiter.check(key, t0 + 1000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec > 0);

  limiter.reset(key);
  assert.equal(limiter.check(key, t0 + 2000).allowed, true);
});
