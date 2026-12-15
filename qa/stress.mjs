import assert from 'node:assert/strict';
import { withTestServer } from './server-checks.mjs';

await withTestServer(async (baseUrl) => {
  const requestCount = 500;
  const concurrency = 25;
  const latencies = [];
  let failures = 0;

  for (let offset = 0; offset < requestCount; offset += concurrency) {
    const batchSize = Math.min(concurrency, requestCount - offset);
    const results = await Promise.all(Array.from({ length: batchSize }, async () => {
      const started = performance.now();
      try {
        const response = await fetch(`${baseUrl}/api/health`);
        latencies.push(performance.now() - started);
        if (!response.ok) failures += 1;
      } catch {
        failures += 1;
      }
    }));
    void results;
  }

  latencies.sort((a, b) => a - b);
  const p95 = latencies[Math.min(latencies.length - 1, Math.ceil(latencies.length * 0.95) - 1)] ?? Infinity;
  const average = latencies.length
    ? latencies.reduce((sum, value) => sum + value, 0) / latencies.length
    : Infinity;

  console.log(`Local health stress: requests=${requestCount}, concurrency=${concurrency}, failures=${failures}, avg=${average.toFixed(1)}ms, p95=${p95.toFixed(1)}ms`);
  assert.equal(failures, 0, 'All local health requests should succeed');
  assert.equal(latencies.length, requestCount, 'Every request should produce a latency sample');
  assert.ok(p95 < 2_000, `Local health p95 should stay below 2000ms (got ${p95.toFixed(1)}ms)`);
});
