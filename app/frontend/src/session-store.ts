import { createClient } from '@redis/client';
import { randomBytes } from 'node:crypto';

export class SessionStoreUnavailable extends Error {}

export type Session = { csrf: string; token?: string; expires: number };

// Reads can extend only an existing key: a concurrent logout cannot be undone by a stale writer.
const touchScript = `
local value = redis.call('GET', KEYS[1])
if not value then return nil end
local session = cjson.decode(value)
local clock = redis.call('TIME')
local now = tonumber(clock[1]) * 1000 + math.floor(tonumber(clock[2]) / 1000)
local ttl = math.min(tonumber(ARGV[1]), session.expires - now)
if ttl <= 0 then redis.call('DEL', KEYS[1]); return nil end
redis.call('PEXPIRE', KEYS[1], ttl)
return value
`;

const createScript = `
local clock = redis.call('TIME')
local now = tonumber(clock[1]) * 1000 + math.floor(tonumber(clock[2]) / 1000)
local session = cjson.decode(ARGV[1])
session.expires = now + tonumber(ARGV[2])
local payload = cjson.encode(session)
local result = redis.call('SET', KEYS[1], payload, 'PX', math.min(tonumber(ARGV[2]), tonumber(ARGV[3])), 'NX')
if not result then return nil end
return payload
`;

export class RedisSessions {
  private readonly client;
  private readonly prefix = 'b2bsync:session:v1:';

  constructor(url: string, private readonly idle: number, private readonly absolute: number) {
    this.client = createClient({
      url,
      disableOfflineQueue: true,
      commandsQueueMaxLength: 1000,
      socket: { connectTimeout: 3000, reconnectStrategy: retries => Math.min(100 * 2 ** Math.min(retries, 4), 2000) }
    });
    // Never log the error object: connection URLs can include credentials.
    this.client.on('error', () => {});
    void this.client.connect().catch(() => {});
  }

  async read(id: string): Promise<Session | undefined> {
    const value = await this.command(() => this.client.eval(touchScript, {
      keys: [this.prefix + id], arguments: [String(this.idle)]
    }));
    return typeof value === 'string' ? JSON.parse(value) as Session : undefined;
  }

  async create(token?: string, expiresIn = this.absolute / 1000): Promise<[string, Session]> {
    const id = randomBytes(32).toString('base64url');
    const lifetime = Math.min(expiresIn * 1000, this.absolute);
    const record = { csrf: randomBytes(32).toString('base64url'), token };
    const value = await this.command(() => this.client.eval(createScript, {
      keys: [this.prefix + id], arguments: [JSON.stringify(record), String(lifetime), String(this.idle)]
    }));
    if (typeof value !== 'string') throw new SessionStoreUnavailable('Session store unavailable');
    return [id, JSON.parse(value) as Session];
  }

  async delete(id: string): Promise<void> {
    await this.command(() => this.client.del(this.prefix + id));
  }

  private async command<T>(operation: () => Promise<T>): Promise<T> {
    if (!this.client.isReady) throw new SessionStoreUnavailable('Session store unavailable');
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        operation(),
        new Promise<never>((_resolve, reject) => {
          timeout = setTimeout(() => reject(new Error('Session store unavailable')), 3000);
        })
      ]);
    } catch { throw new SessionStoreUnavailable('Session store unavailable'); }
    finally { clearTimeout(timeout); }
  }
}
