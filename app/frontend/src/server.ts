import { AngularNodeAppEngine, createNodeRequestHandler, isMainModule, writeResponseToNodeResponse } from '@angular/ssr/node';
import express from 'express';
import { join } from 'node:path';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import type { OperationsPage } from './app/operations';

// A local file is optional; container environments inject variables directly.
const envPath = process.env['ENV_FILE'] || '.env';
if (existsSync(envPath)) loadEnvFile(envPath);
const backend = new URL(process.env['BACKEND_URL'] || 'http://localhost:8080');
const publicOrigin = new URL(process.env['PUBLIC_ORIGIN'] || 'http://localhost:4000').origin;
const secure = process.env['SESSION_COOKIE_SECURE'] === 'true';
if (new URL(publicOrigin).protocol === 'https:' && !secure) throw new Error('HTTPS requires secure session cookies');
const idle = seconds('SESSION_IDLE_TIMEOUT_SECONDS', 1800) * 1000;
const absolute = seconds('SESSION_ABSOLUTE_TIMEOUT_SECONDS', 28800) * 1000;
const cookieName = secure ? '__Host-session' : 'session';
const cookieOptions = { httpOnly: true, sameSite: 'lax' as const, secure, path: '/' };
type Session = { csrf: string; token?: string; created: number; touched: number; expires: number };
const sessions = new Map<string, Session>();
const random = () => randomBytes(32).toString('base64url');
function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name}`);
  return value;
}
function seconds(name: string, fallback: number): number {
  const value = Number(process.env[name] || fallback);
  if (!Number.isSafeInteger(value) || value <= 0) throw new Error(`Invalid ${name}`);
  return value;
}
function expired(session: Session) {
  const now = Date.now();
  return now - session.touched >= idle || now - session.created >= absolute || now >= session.expires;
}
const cleanup = setInterval(() => {
  for (const [id, session] of sessions) if (expired(session)) sessions.delete(id);
}, 60000);
cleanup.unref();
export const app = express();
const angular = new AngularNodeAppEngine({ allowedHosts: [new URL(publicOrigin).hostname] });
app.use(express.static(join(import.meta.dirname, '../browser'), { index: false, redirect: false }));
app.use((_req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
app.use(express.urlencoded({ extended: false, limit: '8kb' }));
function sessionFor(req: express.Request): [string, Session] | undefined {
  const id = req.headers.cookie?.split(';').map(v => v.trim()).find(v => v.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
  if (!id) return;
  const session = sessions.get(id);
  if (!session) return;
  if (expired(session)) { sessions.delete(id); return; }
  session.touched = Date.now();
  return [id, session];
}
function createSession(res: express.Response, token?: string, expiresIn = absolute / 1000): Session {
  const id = random();
  const now = Date.now();
  const session = { csrf: random(), token, created: now, touched: now, expires: now + Math.min(expiresIn * 1000, absolute) };
  sessions.set(id, session);
  res.cookie(cookieName, id, cookieOptions);
  return session;
}
app.post(['/login', '/logout'], async (req, res) => {
  const current = sessionFor(req);
  const csrf = req.body?.csrf;
  if (req.get('origin') !== publicOrigin || !current || typeof csrf !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(csrf) ||
      csrf.length !== current[1].csrf.length || !timingSafeEqual(Buffer.from(csrf), Buffer.from(current[1].csrf))) {
    res.sendStatus(403); return;
  }
  if (req.path === '/logout') {
    sessions.delete(current[0]);
    res.clearCookie(cookieName, cookieOptions);
    res.redirect(303, '/login'); return;
  }
  const { username, password } = req.body;
  if (typeof username !== 'string' || typeof password !== 'string' || username.length > 100 || password.length > 200) {
    res.sendStatus(400); return;
  }
  try {
    const response = await fetch(new URL('/auth/login', backend), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }), signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) { res.redirect(303, '/login?' + (response.status === 401 ? 'invalid=1' : 'unavailable=1')); return; }
    const credentials = await response.json() as { accessToken: string; expiresIn: number };
    if (!credentials.accessToken || !Number.isFinite(credentials.expiresIn) || credentials.expiresIn <= 0) throw new Error('Invalid authentication response');
    sessions.delete(current[0]);
    createSession(res, credentials.accessToken, credentials.expiresIn);
    res.redirect(303, '/');
  } catch { res.redirect(303, '/login?unavailable=1'); }
});
app.get(['/', '/login'], async (req, res, next) => {
  let session = sessionFor(req)?.[1];
  if (!session) session = createSession(res);
  const page: OperationsPage = {
    state: req.query['invalid'] ? 'expired' : 'guest', operations: [], csrf: session.csrf,
    loginUnavailable: Boolean(req.query['unavailable'])
  };
  if (session.token) {
    try {
      const response = await fetch(new URL('/api/operations', backend), {
        headers: { Authorization: 'Bearer ' + session.token }, signal: AbortSignal.timeout(5000)
      });
      if (response.ok) { page.operations = await response.json(); page.state = 'ready'; }
      else if (response.status === 401) {
        const current = sessionFor(req);
        if (current) sessions.delete(current[0]);
        session = createSession(res);
        page.csrf = session.csrf; page.state = 'expired';
      } else page.state = 'error';
    } catch { page.state = 'error'; }
  }
  const response = await angular.handle(req, page);
  if (response) await writeResponseToNodeResponse(response, res);
  else next();
});
if (isMainModule(import.meta.url)) {
  required('BACKEND_URL'); required('PUBLIC_ORIGIN');
  app.listen(seconds('PORT', 4000));
}
export const reqHandler = createNodeRequestHandler(app);
