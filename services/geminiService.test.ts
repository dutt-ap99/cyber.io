import test from 'node:test';
import assert from 'node:assert';
import { analyzeDigitalFootprint, generateRemovalInstructions, generateDeletionEmail } from './geminiService.ts';

test('analyzeDigitalFootprint returns parsed JSON on success', async () => {
  const originalFetch = global.fetch;
  const mockScanResult = {
    riskScore: 42,
    summary: 'Test summary',
    dorks: [],
    recommendedBrokers: []
  };
  global.fetch = (async (url: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if (url === '/api/analyze-footprint') {
      return { ok: true, json: async () => mockScanResult } as Response;
    }
    return { ok: false } as Response;
  }) as unknown as typeof fetch;

  const result = await analyzeDigitalFootprint('Jane', 'CA', 'jane@test.com');
  assert.strictEqual(result.riskScore, 42);
  assert.strictEqual(result.summary, 'Test summary');
  global.fetch = originalFetch;
});

test('analyzeDigitalFootprint returns default mock data on error', async () => {
  const originalFetch = global.fetch;
  global.fetch = (async (url: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if (url === '/api/analyze-footprint') {
      return { ok: false } as Response;
    }
    return { ok: false } as Response;
  }) as unknown as typeof fetch;

  const originalConsoleError = console.error;
  console.error = () => {};
  const result = await analyzeDigitalFootprint('John', 'NY', 'john@test.com');
  console.error = originalConsoleError;

  assert.strictEqual(result.riskScore, 75);
  assert.strictEqual(result.dorks.length, 2);
  global.fetch = originalFetch;
});
