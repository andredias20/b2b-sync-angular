import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { startRedis } from './redis-fixture.mjs';

const fetchHtml = (url, options = {}) => fetch(url, { ...options, headers: { Accept: 'text/html', ...options.headers } });
const csrfOf = html => html.match(/name="csrf"[^>]*value="([^"]+)"/)[1];
async function reservePort() {
  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

async function fixture(t, { idle = 30, absolute = 60, tokenLifetime = 60 } = {}) {
  const redis = await startRedis();
  const children = new Set();
  const backend = createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/auth/login') {
      res.end(JSON.stringify({ accessToken: 'server-private-token', expiresIn: tokenLifetime }));
    } else if (req.url === '/api/account') {
      res.end(JSON.stringify({ username: 'regular', role: 'USER', passwordChangeAllowed: true }));
    } else res.end('[]');
  }).listen(0, '127.0.0.1');
  await once(backend, 'listening');
  const primaryPort = await reservePort();
  const origin = `http://localhost:${primaryPort}`;
  const stop = async child => {
    if (child.exitCode === null && child.signalCode === null) {
      const done = once(child, 'exit'); child.kill(); await done;
    }
    children.delete(child);
  };
  t.after(async () => {
    await Promise.all([...children].map(stop));
    await new Promise(resolve => backend.close(resolve));
    redis.close();
  });
  async function start(port = primaryPort) {
    const child = spawn(process.execPath, [fileURLToPath(new URL('../dist/frontend/server/server.mjs', import.meta.url))], {
      env: { ...process.env, REDIS_URL: redis.url, PORT: String(port), PUBLIC_ORIGIN: origin,
        BACKEND_URL: `http://127.0.0.1:${backend.address().port}`, SESSION_COOKIE_SECURE: 'false',
        SESSION_IDLE_TIMEOUT_SECONDS: String(idle), SESSION_ABSOLUTE_TIMEOUT_SECONDS: String(absolute), ENV_FILE: '/nonexistent' },
      stdio: ['ignore', 'ignore', 'pipe']
    });
    children.add(child);
    let errors = ''; child.stderr.on('data', chunk => errors += chunk);
    const url = `http://localhost:${port}`;
    for (let attempt = 0; attempt < 100; attempt++) {
      try { if ((await fetchHtml(url + '/login')).ok) return { child, url }; } catch {}
      await delay(50);
    }
    throw new Error('BFF unavailable: ' + errors);
  }
  const first = await start();
  const post = (url, path, cookie, csrf, extra = {}) => fetchHtml(url + path, {
    method: 'POST', redirect: 'manual', headers: { Cookie: cookie, Origin: origin, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ csrf, username: 'regular', password: 'initial-password', ...extra })
  });
  const guest = await fetchHtml(first.url + '/login');
  const guestCookie = guest.headers.get('set-cookie').split(';')[0];
  const login = await post(first.url, '/login', guestCookie, csrfOf(await guest.text()));
  assert.equal(login.status, 303);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const page = (url = first.url) => fetchHtml(url + '/', { headers: { Cookie: cookie } });
  return { redis, first, start, stop, post, page, cookie };
}

test('Redis preserves sessions across BFF/Redis restarts and shares revocation between replicas', async t => {
  const f = await fixture(t);
  const before = await (await f.page()).text();
  assert.match(before, /Ainda não há vendas/);
  assert.ok(!before.includes('server-private-token'));
  const csrf = csrfOf(before);
  await f.stop(f.first.child);
  const replacement = await f.start();
  const after = await (await f.page()).text();
  assert.match(after, /Ainda não há vendas/);
  assert.equal(csrfOf(after), csrf);
  const second = await f.start(await reservePort());
  assert.match(await (await f.page(second.url)).text(), /Ainda não há vendas/);
  f.redis.stop();
  const unavailable = await f.page();
  assert.equal(unavailable.status, 503);
  assert.ok(!(await unavailable.text()).includes('server-private-token'));
  const blockedCreation = await fetchHtml(f.first.url + '/account/users', {
    method: 'POST', headers: { Cookie: f.cookie, Origin: f.first.url, Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ csrf, username: 'new-user', password: 'initial-password' })
  });
  assert.equal(blockedCreation.status, 503);
  assert.deepEqual(await blockedCreation.json(), { result: 'unavailable' });
  await f.redis.restart();
  // Existing BFF clients reconnect automatically; no fresh login or cookie is needed.
  let restored;
  for (let attempt = 0; attempt < 100; attempt++) {
    restored = await f.page();
    if (restored.ok) break;
    await delay(50);
  }
  assert.equal(restored.status, 200);
  assert.match(await restored.text(), /Ainda não há vendas/);
  const id = f.cookie.split('=')[1];
  assert.ok(Number(f.redis.command('PTTL', 'b2bsync:session:v1:' + id)) > 0);
  const requests = Array.from({ length: 8 }, () => f.page());
  const logout = await f.post(second.url, '/logout', f.cookie, csrf);
  assert.equal(logout.status, 303);
  await Promise.all(requests);
  assert.equal(f.redis.command('EXISTS', 'b2bsync:session:v1:' + id), '0');
  assert.match(await (await f.page()).text(), /name="username"/);
  await f.stop(replacement.child);
  await f.start();
  assert.match(await (await f.page()).text(), /name="username"/);
});

for (const limit of ['absolute', 'token']) {
  test(`Redis session does not outlive ${limit} limit despite activity`, async t => {
    const f = await fixture(t, limit === 'absolute' ? { absolute: 2 } : { tokenLifetime: 2 });
    const id = f.cookie.split('=')[1];
    const key = 'b2bsync:session:v1:' + id;
    for (let attempt = 0; attempt < 3; attempt++) {
      assert.match(await (await f.page()).text(), /Ainda não há vendas/);
      const ttl = Number(f.redis.command('PTTL', key));
      assert.ok(ttl > 0 && ttl <= 2000);
      await delay(400);
    }
    await delay(1000);
    assert.match(await (await f.page()).text(), /name="username"/);
    assert.equal(f.redis.command('EXISTS', key), '0');
  });
}

test('Redis renews idle TTL while active and expires after inactivity', async t => {
  const f = await fixture(t, { idle: 2, absolute: 8 });
  for (let attempt = 0; attempt < 4; attempt++) {
    await delay(700);
    assert.match(await (await f.page()).text(), /Ainda não há vendas/);
  }
  await delay(2100);
  assert.match(await (await f.page()).text(), /name="username"/);
});
