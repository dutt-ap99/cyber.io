import test from 'node:test';
import assert from 'node:assert';
import { analyzeDigitalFootprint, generateRemovalInstructions, generateDeletionEmail } from './geminiService.ts';

test('analyzeDigitalFootprint returns parsed JSON on success', async () => {
  const mockScanResult = {
    riskScore: 42,
    summary: 'Test summary',
    dorks: [],
    recommendedBrokers: []
  };
  const originalFetch = global.fetch;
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
  // suppress console.error for clean test output
  const originalConsoleError = console.error;
  console.error = () => {};
  const result = await analyzeDigitalFootprint('John', 'NY', 'john@test.com');
  console.error = originalConsoleError;

  assert.strictEqual(result.riskScore, 75);
  assert.strictEqual(result.dorks.length, 2);

  global.fetch = originalFetch;
});

test('generateRemovalInstructions returns instructions on success', async () => {
  const originalFetch = global.fetch;
  global.fetch = (async (url: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if (url === '/api/instructions') {
      return { ok: true, json: async () => ({ text: "Step 1. Opt out" }) } as Response;
    }
    return { ok: false } as Response;
  }) as unknown as typeof fetch;
  const result = await generateRemovalInstructions('BrokerA');
  assert.strictEqual(result, "Step 1. Opt out");
  global.fetch = originalFetch;
});

test('generateRemovalInstructions handles error gracefully', async () => {
  const originalFetch = global.fetch;
  global.fetch = (async (url: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if (url === '/api/instructions') {
      return { ok: false } as Response;
    }
    return { ok: false } as Response;
  }) as unknown as typeof fetch;
  const result = await generateRemovalInstructions('BrokerA');
  assert.strictEqual(result, "Failed to retrieve instructions. Please try again.");
  global.fetch = originalFetch;
});

test('generateDeletionEmail returns email body on success', async () => {
  const originalFetch = global.fetch;
  global.fetch = (async (url: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if (url === '/api/generate-removal-request') {
      return { ok: true, json: async () => ({ text: 'Dear BrokerB, delete my data.' }) } as Response;
    }
    return { ok: false } as Response;
  }) as unknown as typeof fetch;
  const userData = { name: "Bob", email: "bob@test.com" };
  const result = await generateDeletionEmail('BrokerB', userData);
  assert.strictEqual(result, "Dear BrokerB, delete my data.");
  global.fetch = originalFetch;
});

test('generateDeletionEmail handles error gracefully', async () => {
  const originalFetch = global.fetch;
  global.fetch = (async (url: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if (url === '/api/generate-removal-request') {
      return { ok: false } as Response;
    }
    return { ok: false } as Response;
  }) as unknown as typeof fetch;
  const userData = { name: "Bob", email: "bob@test.com" };
  const result = await generateDeletionEmail('BrokerB', userData);
  assert.strictEqual(result, "Error generating email template.");
  global.fetch = originalFetch;
});
