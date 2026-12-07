import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

// Exercise the built BFF over HTTP; only its internal Spring dependency is stubbed.
test('BFF keeps tokens private, validates CSRF, rotates and expires sessions', async () => {
  const token = 'private-backend-token';
  const backend = createServer(async (req, res) => {
    if (req.url === '/auth/login') {
      let body = ''; for await (const chunk of req) body += chunk;
      const credentials = JSON.parse(body);
      res.writeHead(credentials.password === 'Admin' ? 200 : 401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ accessToken: token, expiresIn: 60 }));
    } else {
      assert.equal(req.headers.authorization, 'Bearer ' + token);
      res.setHeader('Content-Type', 'application/json'); res.end('[]');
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
    env: { ...process.env, PORT: String(port), PUBLIC_ORIGIN: origin,
      BACKEND_URL: `http://127.0.0.1:${backend.address().port}`, SESSION_IDLE_TIMEOUT_SECONDS: '2',
      SESSION_COOKIE_SECURE: 'false', ENV_FILE: '/nonexistent' }, stdio: ['ignore', 'pipe', 'pipe']
  });
  let errors = ''; child.stderr.on('data', chunk => errors += chunk);
  try {
    let response;
    for (let attempt = 0; attempt < 100; attempt++) {
      try { response = await fetch(origin + '/login'); break; } catch { await new Promise(resolve => setTimeout(resolve, 50)); }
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
  }
});
