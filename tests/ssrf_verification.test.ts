import { describe, expect, it } from 'vitest';
import { validateSafeUrl } from '../utils/security.ts';

describe('validateSafeUrl', () => {
  it('should allow legitimate public URLs', () => {
    expect(validateSafeUrl('https://www.google.com')).toBe(true);
    expect(validateSafeUrl('http://example.org/path?query=1')).toBe(true);
    expect(validateSafeUrl('https://github.com/privacy')).toBe(true);
  });

  it('should block non-http/https protocols', () => {
    expect(validateSafeUrl('ftp://example.com')).toBe(false);
    expect(validateSafeUrl('file:///etc/passwd')).toBe(false);
    expect(validateSafeUrl('gopher://example.com')).toBe(false);
    expect(validateSafeUrl('javascript:alert(1)')).toBe(false);
  });

  it('should block localhost and loopback', () => {
    expect(validateSafeUrl('http://localhost')).toBe(false);
    expect(validateSafeUrl('http://localhost:3000')).toBe(false);
    expect(validateSafeUrl('http://127.0.0.1')).toBe(false);
    expect(validateSafeUrl('http://127.0.0.2')).toBe(false);
    expect(validateSafeUrl('http://[::1]')).toBe(false);
  });

  it('should block private IPv4 ranges', () => {
    expect(validateSafeUrl('http://10.0.0.1')).toBe(false);
    expect(validateSafeUrl('http://172.16.0.1')).toBe(false);
    expect(validateSafeUrl('http://172.31.255.255')).toBe(false);
    expect(validateSafeUrl('http://192.168.1.1')).toBe(false);
  });

  it('should block link-local and reserved IPv4', () => {
    expect(validateSafeUrl('http://169.254.169.254')).toBe(false); // AWS/GCP Metadata
    expect(validateSafeUrl('http://0.0.0.0')).toBe(false);
  });

  it('should block private/link-local IPv6', () => {
    expect(validateSafeUrl('http://[fc00::1]')).toBe(false);
    expect(validateSafeUrl('http://[fe80::1]')).toBe(false);
  });

  it('should block internal hostnames', () => {
    expect(validateSafeUrl('http://metadata.google.internal')).toBe(false);
  });

  it('should handle malformed URLs', () => {
    expect(validateSafeUrl('not-a-url')).toBe(false);
    expect(validateSafeUrl('')).toBe(false);
    expect(validateSafeUrl(undefined)).toBe(false);
  });
});
