import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { startRedis } from './redis-fixture.mjs';

// Exercise the built BFF over HTTP; only its internal Spring dependency is stubbed.
test('BFF keeps tokens private, validates CSRF, rotates and expires sessions', async () => {
  const redis = await startRedis();
  const token = 'private-backend-token';
  const backend = createServer(async (req, res) => {
    if (req.url === '/auth/login') {
      let body = ''; for await (const chunk of req) body += chunk;
      const credentials = JSON.parse(body);
      res.writeHead(credentials.password === 'Admin' ? 200 : 401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ accessToken: token, expiresIn: 60 }));
    } else {
      assert.equal(req.headers.authorization, 'Bearer ' + token);
      if (req.url === '/api/account') {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ username: 'admin', role: 'ADMIN', passwordChangeAllowed: false }));
      } else if (req.url === '/api/users' && req.method === 'GET') {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify([{ username: 'admin', role: 'ADMIN', passwordChangeAllowed: false }, { username: 'regular', role: 'USER', passwordChangeAllowed: true }]));
      } else if (req.url === '/api/users/promote') {
        res.writeHead(204); res.end();
      } else if (req.url === '/api/users') {
        res.writeHead(201); res.end();
      } else { res.setHeader('Content-Type', 'application/json'); res.end('[]'); }
    }
  }).listen(0, '127.0.0.1');
  await once(backend, 'listening');
  const reservation = createServer().listen(0, '127.0.0.1');
  await once(reservation, 'listening');
  const port = reservation.address().port;
  await new Promise(resolve => reservation.close(resolve));
  const origin = `http://localhost:${port}`;
  const nativeFetch = globalThis.fetch;
  const fetch = (url, options = {}) => nativeFetch(url, { ...options, headers: { Accept: 'text/html', ...options.headers } });
  const child = spawn(process.execPath, ['dist/frontend/server/server.mjs'], {
    env: { ...process.env, REDIS_URL: redis.url, PORT: String(port), PUBLIC_ORIGIN: origin,
      BACKEND_URL: `http://127.0.0.1:${backend.address().port}`, SESSION_IDLE_TIMEOUT_SECONDS: '2',
      SESSION_COOKIE_SECURE: 'false', ENV_FILE: '/nonexistent' }, stdio: ['ignore', 'pipe', 'pipe']
  });
  let errors = ''; child.stderr.on('data', chunk => errors += chunk);
  try {
    let response;
    for (let attempt = 0; attempt < 100; attempt++) {
      try { response = await fetch(origin + '/login'); if (response.ok) break; } catch { await new Promise(resolve => setTimeout(resolve, 50)); }
    }
    assert.ok(response, errors);
    let cookie = response.headers.get('set-cookie').split(';')[0];
    assert.match(response.headers.get('set-cookie'), /HttpOnly/i);
    let html = await response.text();
    assert.ok(!html.includes(token));
    const csrfOf = html => { const match = html.match(/name="csrf"[^>]*value="([^"]+)"/); assert.ok(match, html); return match[1]; };
    const csrf = csrfOf(html);
    const post = (path, cookieValue, csrfValue, requestOrigin = origin, password = 'Admin') => fetch(origin + path, {
      method: 'POST', redirect: 'manual', headers: { Cookie: cookieValue, Origin: requestOrigin, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ username: 'Admin', password, csrf: csrfValue })
    });
    assert.equal((await post('/login', cookie, csrf, 'https://foreign.example')).status, 403);
    assert.equal((await post('/login', cookie, 'bad')).status, 403);
    const invalid = await post('/login', cookie, csrf, origin, 'wrong');
    assert.equal(invalid.headers.get('location'), '/login?invalid=1');
    const login = await post('/login', cookie, csrf);
    assert.equal(login.status, 303);
    const authenticated = login.headers.get('set-cookie').split(';')[0];
    assert.notEqual(authenticated, cookie);
    assert.ok(!authenticated.includes(token));
    html = await (await fetch(origin, { headers: { Cookie: authenticated } })).text();
    assert.match(html, /Ainda não há vendas/);
    assert.ok(!html.includes(token));
    const mutate = (path, fields, requestOrigin = origin) => fetch(origin + path, {
      method: 'POST', redirect: 'manual', headers: { Cookie: authenticated, Origin: requestOrigin, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ csrf: csrfOf(html), ...fields })
    });
    assert.equal((await mutate('/account/users', { username: 'new-user', password: 'initial-password' }, 'https://foreign.example')).status, 403);
    assert.equal((await mutate('/account/password', { csrf: 'bad' })).status, 403);
    assert.equal((await mutate('/account/users', { username: 'new-user', password: 'initial-password' })).headers.get('location'), '/?view=users&result=created');
    assert.equal((await mutate('/account/password', { currentPassword: 'old', newPassword: 'new-password', confirmPassword: 'different' })).headers.get('location'), '/?view=account&result=invalid');
    const jsonCreate = fields => fetch(origin + '/account/users', {
      method: 'POST', headers: { Cookie: authenticated, Origin: origin, Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ username: 'another-user', password: 'initial-password', csrf: csrfOf(html), ...fields })
    });
    const created = await jsonCreate({});
    assert.equal(created.status, 201);
    assert.deepEqual(await created.json(), { result: 'created' });
    const stale = await jsonCreate({ csrf: 'bad' });
    assert.equal(stale.status, 403);
    assert.deepEqual(await stale.json(), { result: 'session' });
    const accountHtml = await (await fetch(origin + '/?view=account', { headers: { Cookie: authenticated } })).text();
    assert.match(accountHtml, /troca de senha está desabilitada/);
    const usersHtml = await (await fetch(origin + '/?view=users&result=created', { headers: { Cookie: authenticated } })).text();
    assert.match(usersHtml, /Usuário criado com sucesso/);
    assert.match(usersHtml, /Criar usuário/);
    assert.match(usersHtml, /Promover a administrador/);
    assert.ok(!usersHtml.includes(token));
    assert.equal((await mutate('/account/promote', { username: 'regular', csrf: 'bad' })).status, 403);
    assert.equal((await mutate('/account/promote', { username: 'regular' }, 'https://foreign.example')).status, 403);
    assert.equal((await mutate('/account/promote', { username: 'regular' })).headers.get('location'), '/?view=users&result=promoted');
    assert.ok(!accountHtml.includes(token));
    const isolated = await (await fetch(origin, { headers: { Cookie: cookie } })).text();
    assert.match(isolated, /name="username"/);
    assert.equal((await post('/logout', authenticated, csrfOf(html))).status, 303);
    assert.match(await (await fetch(origin, { headers: { Cookie: authenticated } })).text(), /name="username"/);
    const anonymous = await fetch(origin + '/login');
    cookie = anonymous.headers.get('set-cookie').split(';')[0];
    html = await anonymous.text();
    const nextLogin = await post('/login', cookie, csrfOf(html));
    const expiring = nextLogin.headers.get('set-cookie').split(';')[0];
    await new Promise(resolve => setTimeout(resolve, 2100));
    assert.match(await (await fetch(origin, { headers: { Cookie: expiring } })).text(), /name="username"/);
  } finally {
    child.kill(); await once(child, 'exit');
    await new Promise(resolve => backend.close(resolve));
    redis.close();
  }
});
