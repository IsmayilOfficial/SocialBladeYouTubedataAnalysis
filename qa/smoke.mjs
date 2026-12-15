import assert from 'node:assert/strict';
import { withTestServer, expectJson } from './server-checks.mjs';

await withTestServer(async (baseUrl) => {
  const health = await expectJson(await fetch(`${baseUrl}/api/health`), 200);
  assert.equal(health.ok, true);
  assert.equal(health.service, 'youtube-data-api');

  const missingKey = await expectJson(await fetch(`${baseUrl}/api/youtube/channel`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ reference: '@creator' }),
  }), 400);
  assert.match(missingKey.error, /API key/i);

  const wrongReferenceType = await expectJson(await fetch(`${baseUrl}/api/youtube/channel`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ apiKey: 'test-only-not-a-real-key', reference: 123 }),
  }), 400);
  assert.match(wrongReferenceType.error, /channel name/i);

  const invalidReference = await expectJson(await fetch(`${baseUrl}/api/youtube/channel`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ apiKey: 'test-only-not-a-real-key', reference: 'https://youtube.com.evil.invalid/@creator' }),
  }), 400);
  assert.match(invalidReference.error, /valid youtube\.com/i);

  const malformedJson = await fetch(`${baseUrl}/api/youtube/channel`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{not-json',
  });
  assert.equal(malformedJson.status, 400);

  console.log('HTTP smoke QA passed: health, required key, request validation, hostile URL, malformed JSON.');
});
