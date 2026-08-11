import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { encryptField, decryptField, encryptSensitiveData, decryptSensitiveData } from './encryption';
import crypto from 'node:crypto';

describe('Encryption Utilities', () => {
  const originalEnv = process.env.ENCRYPTION_KEY;
  const validKey = crypto.randomBytes(32).toString('hex'); // 64 hex characters

  beforeEach(() => {
    process.env.ENCRYPTION_KEY = validKey;
  });

  afterEach(() => {
    if (originalEnv !== undefined) {
      process.env.ENCRYPTION_KEY = originalEnv;
    } else {
      delete process.env.ENCRYPTION_KEY;
    }
  });

  describe('encryptField', () => {
    it('encrypts a string and returns a formatted string', () => {
      const plaintext = 'secret message';
      const encrypted = encryptField(plaintext);

      expect(encrypted).not.toBe(plaintext);
      expect(typeof encrypted).toBe('string');

      const parts = encrypted.split(':');
      expect(parts.length).toBe(3); // iv:authTag:encryptedText
    });

    it('returns empty string if falsy input is provided', () => {
      expect(encryptField('')).toBe('');
      expect(encryptField(null as any)).toBe(null);
    });

    it('throws error if ENCRYPTION_KEY is not set', () => {
      delete process.env.ENCRYPTION_KEY;
      expect(() => encryptField('test')).toThrow('ENCRYPTION_KEY environment variable is not set');
    });

    it('throws error if ENCRYPTION_KEY is not 32 bytes', () => {
      process.env.ENCRYPTION_KEY = 'invalid-key-length';
      expect(() => encryptField('test')).toThrow('ENCRYPTION_KEY must be exactly 32 bytes (64 hex characters) long');
    });
  });

  describe('decryptField', () => {
    it('decrypts a valid encrypted string back to plaintext', () => {
      const plaintext = 'secret message';
      const encrypted = encryptField(plaintext);
      const decrypted = decryptField(encrypted);
      expect(decrypted).toBe(plaintext);
    });

    it('returns empty string if falsy input is provided', () => {
      expect(decryptField('')).toBe('');
      expect(decryptField(null as any)).toBe(null);
    });

    it('throws error if encrypted string format is invalid', () => {
      expect(() => decryptField('invalid-format')).toThrow('Invalid encrypted text format');
    });

    it('throws error (or fails decryption) if tampered', () => {
      const plaintext = 'secret message';
      const encrypted = encryptField(plaintext);
      const parts = encrypted.split(':');

      // Tamper with the encrypted data
      parts[2] = '00000000' + parts[2].substring(8);
      const tampered = parts.join(':');

      expect(() => decryptField(tampered)).toThrow(); // AES-GCM should throw on auth tag mismatch
    });
  });

  describe('encryptSensitiveData / decryptSensitiveData with nested objects', () => {
    it('encrypts and decrypts nested objects', () => {
      const data = {
        id: 1,
        details: {
          ssn: '123-456-7890',
          nested: {
            token: 'secret-token'
          }
        },
        arr: ['item1', 'item2']
      };

      // Since encryptSensitiveData calls encryptValue recursively on the whole field specified:
      const encryptedData = encryptSensitiveData(data, ['details', 'arr']);

      // The structure should remain intact but string values inside are encrypted
      expect(encryptedData.id).toBe(1);
      expect(encryptedData.details.ssn).not.toBe('123-456-7890');
      expect(encryptedData.details.ssn.split(':').length).toBe(3);
      expect(encryptedData.details.nested.token).not.toBe('secret-token');
      expect(encryptedData.details.nested.token.split(':').length).toBe(3);

      expect(Array.isArray(encryptedData.arr)).toBe(true);
      expect(encryptedData.arr[0]).not.toBe('item1');

      // Now decrypt
      const decryptedData = decryptSensitiveData(encryptedData, ['details', 'arr'], { isAuthenticated: true });
      expect(decryptedData.details.ssn).toBe('123-456-7890');
      expect(decryptedData.details.nested.token).toBe('secret-token');
      expect(decryptedData.arr[0]).toBe('item1');
    });

    it('masks nested objects if not authenticated', () => {
      const data = {
        id: 1,
        details: {
          ssn: '123-456-7890'
        },
        arr: ['item1']
      };

      const encryptedData = encryptSensitiveData(data, ['details', 'arr']);
      const maskedData = decryptSensitiveData(encryptedData, ['details', 'arr'], { isAuthenticated: false });

      expect(maskedData.details.ssn).toBe('***REDACTED***');
      expect(maskedData.arr[0]).toBe('***REDACTED***');
    });
  });

  describe('encryptSensitiveData', () => {
    it('encrypts specified fields in an object', () => {
      const data = { id: 1, name: 'Alice', ssn: '123-456-7890', password: 'password123' };
      const encryptedData = encryptSensitiveData(data, ['ssn', 'password']);

      expect(encryptedData.id).toBe(1);
      expect(encryptedData.name).toBe('Alice');
      expect(encryptedData.ssn).not.toBe('123-456-7890');
      expect(encryptedData.password).not.toBe('password123');

      // The encrypted fields should still be decryptable
      expect(decryptField(encryptedData.ssn)).toBe('123-456-7890');
      expect(decryptField(encryptedData.password)).toBe('password123');
    });

    it('ignores fields that are undefined', () => {
      const data = { id: 1, ssn: undefined };
      const encryptedData = encryptSensitiveData(data, ['ssn']);
      expect(encryptedData.ssn).toBeUndefined();
    });
  });

  describe('decryptSensitiveData', () => {
    const originalData = { id: 1, name: 'Alice', ssn: '123-456-7890' };
    let encryptedData: any;

    beforeEach(() => {
      encryptedData = encryptSensitiveData(originalData, ['ssn']);
    });

    it('decrypts specified fields if session is authenticated', () => {
      const decryptedData = decryptSensitiveData(encryptedData, ['ssn'], { isAuthenticated: true });
      expect(decryptedData.ssn).toBe('123-456-7890');
    });

    it('masks specified fields if session is not authenticated', () => {
      const maskedData = decryptSensitiveData(encryptedData, ['ssn'], { isAuthenticated: false });
      expect(maskedData.ssn).toBe('***REDACTED***');
    });

    it('masks specified fields if session is missing', () => {
      const maskedData = decryptSensitiveData(encryptedData, ['ssn']);
      expect(maskedData.ssn).toBe('***REDACTED***');
    });

    it('falls back to returning original value if decryption fails for some reason, when authenticated', () => {
      const badData = { ...encryptedData, ssn: 'invalid:format:here' };
      // Due to the catch block in decryptValue, it returns the original value if decryptField throws
      const decryptedData = decryptSensitiveData(badData, ['ssn'], { isAuthenticated: true });
      expect(decryptedData.ssn).toBe('invalid:format:here');
    });
  });
});
