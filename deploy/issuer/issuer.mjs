import { createHmac } from 'node:crypto';
const secret = process.env.JWT_SECRET ?? '';
if (Buffer.byteLength(secret) < 32) throw new Error('JWT_SECRET precisa ter 32 bytes ou mais');
const enc = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const header = enc({ alg: 'HS256', typ: 'JWT' });
const payload = enc({ sub: 'demo-user', iat: Math.floor(Date.now()/1000), exp: Math.floor(Date.now()/1000)+86400 });
const signature = createHmac('sha256', secret).update(`${header}.${payload}`).digest('base64url');
console.log(`${header}.${payload}.${signature}`);
