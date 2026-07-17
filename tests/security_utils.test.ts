import { test } from 'node:test';
import assert from 'node:assert';
import { sanitizeUrl } from '../utils/security.ts';

test('sanitizeUrl should allow http/https', () => {
  assert.strictEqual(sanitizeUrl('http://example.com'), 'http://example.com/');
  assert.strictEqual(sanitizeUrl('https://example.com'), 'https://example.com/');
});

test('sanitizeUrl should block javascript', () => {
  assert.strictEqual(sanitizeUrl('javascript:alert(1)'), 'about:blank');
});

test('sanitizeUrl should handle empty/undefined', () => {
  assert.strictEqual(sanitizeUrl(''), 'about:blank');
  assert.strictEqual(sanitizeUrl(undefined), 'about:blank');
});
