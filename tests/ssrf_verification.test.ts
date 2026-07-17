import { test } from 'node:test';
import assert from 'node:assert';
import { validateSafeUrl } from '../utils/security.ts';

test('validateSafeUrl should allow legitimate public URLs', () => {
  assert.strictEqual(validateSafeUrl('https://www.google.com'), true);
  assert.strictEqual(validateSafeUrl('http://example.org/path?query=1'), true);
  assert.strictEqual(validateSafeUrl('https://github.com/privacy'), true);
});

test('validateSafeUrl should block non-http/https protocols', () => {
  assert.strictEqual(validateSafeUrl('ftp://example.com'), false);
  assert.strictEqual(validateSafeUrl('file:///etc/passwd'), false);
  assert.strictEqual(validateSafeUrl('gopher://example.com'), false);
  assert.strictEqual(validateSafeUrl('javascript:alert(1)'), false);
});

test('validateSafeUrl should block localhost and loopback', () => {
  assert.strictEqual(validateSafeUrl('http://localhost'), false);
  assert.strictEqual(validateSafeUrl('http://localhost:3000'), false);
  assert.strictEqual(validateSafeUrl('http://127.0.0.1'), false);
  assert.strictEqual(validateSafeUrl('http://127.0.0.2'), false);
  assert.strictEqual(validateSafeUrl('http://[::1]'), false);
});

test('validateSafeUrl should block private IPv4 ranges', () => {
  assert.strictEqual(validateSafeUrl('http://10.0.0.1'), false);
  assert.strictEqual(validateSafeUrl('http://172.16.0.1'), false);
  assert.strictEqual(validateSafeUrl('http://172.31.255.255'), false);
  assert.strictEqual(validateSafeUrl('http://192.168.1.1'), false);
});

test('validateSafeUrl should block link-local and reserved IPv4', () => {
  assert.strictEqual(validateSafeUrl('http://169.254.169.254'), false); // AWS/GCP Metadata
  assert.strictEqual(validateSafeUrl('http://0.0.0.0'), false);
});

test('validateSafeUrl should block private/link-local IPv6', () => {
  assert.strictEqual(validateSafeUrl('http://[fc00::1]'), false);
  assert.strictEqual(validateSafeUrl('http://[fe80::1]'), false);
});

test('validateSafeUrl should block internal hostnames', () => {
  assert.strictEqual(validateSafeUrl('http://metadata.google.internal'), false);
});

test('validateSafeUrl should handle malformed URLs', () => {
  assert.strictEqual(validateSafeUrl('not-a-url'), false);
  assert.strictEqual(validateSafeUrl(''), false);
  assert.strictEqual(validateSafeUrl(undefined), false);
});
