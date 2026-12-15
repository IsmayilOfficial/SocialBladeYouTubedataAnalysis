import { spawn } from 'node:child_process';

const port = 41000 + (process.pid % 10000);
const baseUrl = `http://127.0.0.1:${port}`;
const child = spawn(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'server.ts'], {
  env: { ...process.env, PORT: String(port), NODE_ENV: 'development' },
  stdio: 'ignore',
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForServer() {
  const deadline = Date.now() + 20_000;
  let lastError;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Server exited early with code ${child.exitCode}`);
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return;
    } catch (error) {
      lastError = error;
    }
    await sleep(250);
  }
  throw new Error(`Server did not become ready: ${lastError ?? 'timeout'}`);
}

export async function withTestServer(run) {
  try {
    await waitForServer();
    await run(baseUrl);
  } finally {
    if (child.pid) {
      try { process.kill(child.pid, 'SIGTERM'); } catch { /* already stopped */ }
    }
  }
}

export async function expectJson(response, expectedStatus) {
  if (response.status !== expectedStatus) {
    throw new Error(`Expected HTTP ${expectedStatus}, received ${response.status}`);
  }
  return response.json();
}
