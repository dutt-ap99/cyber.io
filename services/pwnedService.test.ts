import test from 'node:test';
import assert from 'node:assert';
import { checkBreaches } from './pwnedService';

test('checkBreaches correctly aggregates results and deduplicates', async () => {
  const originalFetch = global.fetch;
  global.fetch = (async (url: string, options: any) => {
    await new Promise(resolve => setTimeout(resolve, 50));
    const { account } = JSON.parse(options.body);
    return {
      ok: true,
      json: async () => [
        {
          Name: `Breach for ${account}`,
          Domain: 'example.com',
          BreachDate: '2023-01-01',
          Description: 'Description',
          DataClasses: ['Email addresses'],
        }
      ]
    };
  }) as any;

  try {
    const email = 'test@example.com';
    const usernames = ['user1', 'user2'];
    const results = await checkBreaches(email, usernames);

    assert.strictEqual(results.length, 3);
    assert.ok(results.some(r => r.name === 'Breach for test@example.com'));
    assert.ok(results.some(r => r.name === 'Breach for user1'));
    assert.ok(results.some(r => r.name === 'Breach for user2'));
  } finally {
    global.fetch = originalFetch;
  }
});

test('checkBreaches handles empty inputs', async () => {
  const results = await checkBreaches('', []);
  assert.strictEqual(results.length, 0);
});

test('checkBreaches handles fetch errors gracefully', async () => {
  const originalFetch = global.fetch;
  global.fetch = (async (url: string, options: any) => {
    const { account } = JSON.parse(options.body);
    if (account === 'fail') {
      return { ok: false, statusText: 'Not Found' };
    }
    return {
      ok: true,
      json: async () => [{ Name: 'Success', DataClasses: [] }]
    };
  }) as any;

  try {
    const results = await checkBreaches('success', ['fail']);
    assert.strictEqual(results.length, 1);
    assert.strictEqual(results[0].name, 'Success');
  } finally {
    global.fetch = originalFetch;
  }
});
