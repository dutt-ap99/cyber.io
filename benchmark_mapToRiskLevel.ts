import { performance } from 'perf_hooks';
import { RiskLevel } from './types';

// Original
function mapToRiskLevelOriginal(dataClasses: string[]): RiskLevel {
  const criticalData = ['Passwords', 'Credit cards', 'Bank account numbers', 'Social security numbers', 'Passports'];
  const highData = ['Email addresses', 'Physical addresses', 'Phone numbers', 'Dates of birth', 'Biometric data'];

  if (dataClasses.some(dc => criticalData.includes(dc))) {
    return RiskLevel.CRITICAL;
  }

  if (dataClasses.some(dc => highData.includes(dc))) {
    return RiskLevel.HIGH;
  }

  return RiskLevel.MEDIUM;
}

// Optimized
const criticalDataSet = new Set(['Passwords', 'Credit cards', 'Bank account numbers', 'Social security numbers', 'Passports']);
const highDataSet = new Set(['Email addresses', 'Physical addresses', 'Phone numbers', 'Dates of birth', 'Biometric data']);

function mapToRiskLevelOptimized(dataClasses: string[]): RiskLevel {
  if (dataClasses.some(dc => criticalDataSet.has(dc))) {
    return RiskLevel.CRITICAL;
  }

  if (dataClasses.some(dc => highDataSet.has(dc))) {
    return RiskLevel.HIGH;
  }

  return RiskLevel.MEDIUM;
}

const testData = [
  ['Nothing', 'Unknown'],
  ['Email addresses', 'Passwords'],
  ['Dates of birth', 'Phone numbers', 'Physical addresses'],
  ['Unknown data 1', 'Unknown data 2', 'Unknown data 3', 'Unknown data 4'],
];

function runBench(name: string, fn: (d: string[]) => RiskLevel, iterations: number) {
  const start = performance.now();
  for (let i = 0; i < iterations; i++) {
    for (const d of testData) {
      fn(d);
    }
  }
  const end = performance.now();
  console.log(`${name}: ${(end - start).toFixed(2)} ms`);
  return end - start;
}

const iterations = 1000000;
console.log(`Running benchmark with ${iterations} iterations...`);
runBench('Original', mapToRiskLevelOriginal, iterations);
runBench('Optimized', mapToRiskLevelOptimized, iterations);
// Run again to warm up JIT
const t1 = runBench('Original', mapToRiskLevelOriginal, iterations);
const t2 = runBench('Optimized', mapToRiskLevelOptimized, iterations);

console.log(`Improvement: ${(((t1 - t2) / t1) * 100).toFixed(2)}%`);
