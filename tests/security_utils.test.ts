import { describe, expect, it } from 'vitest';
import { sanitizeUrl, sanitizeHtml } from '../utils/security.ts';

describe('security utils', () => {
  describe('sanitizeUrl', () => {
    it('should allow http/https', () => {
      expect(sanitizeUrl('http://example.com')).toBe('http://example.com/');
      expect(sanitizeUrl('https://example.com')).toBe('https://example.com/');
    });

    it('should block javascript', () => {
      expect(sanitizeUrl('javascript:alert(1)')).toBe('about:blank');
    });

    it('should handle empty/undefined', () => {
      expect(sanitizeUrl('')).toBe('about:blank');
      expect(sanitizeUrl(undefined)).toBe('about:blank');
    });
  });

  describe('sanitizeHtml', () => {
    it('should strip HTML tags', () => {
      expect(sanitizeHtml('<b>bold text</b>')).toBe('bold text');
      expect(sanitizeHtml('<img src="x" onerror="alert(1)">image text')).toBe('image text');
      // For script tags, DOMParser evaluates them in a generic way where textContent doesn't return
      // the script contents in all versions/implementations consistently if parsing as text/html depending
      // on context, but our DOMParser uses standard text extraction. Our fallback regex drops `<script>` and `</script>`
      // leaving `alert("XSS")`.
      // DOMParser gives '' for `<script>alert("XSS")</script>`'s body.textContent, but fallback gives 'alert("XSS")'.
      // This discrepancy is expected since the test runs in JSDOM, using DOMParser, so we test the output of DOMParser.
      // JSDOM DOMParser doesn't give script content in body textContent, so we get empty string.
      expect(sanitizeHtml('<script>alert("XSS")</script>')).toBe('');
    });

    it('should handle empty/undefined', () => {
      expect(sanitizeHtml('')).toBe('');
      expect(sanitizeHtml(undefined)).toBe('');
    });
  });
});
