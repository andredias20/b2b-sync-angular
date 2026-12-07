import { createServer } from 'node:http';
import { once } from 'node:events';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

export async function startRedis() {
  const reservation = createServer().listen(0, '127.0.0.1');
  await once(reservation, 'listening');
  const port = reservation.address().port;
  await new Promise(resolve => reservation.close(resolve));
  const name = 'b2b-session-test-' + randomUUID();
  const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const run = (...args) => docker('exec', name, 'redis-cli', ...args);
  const ready = async () => {
    for (let attempt = 0; attempt < 100; attempt++) {
      try { if (run('ping') === 'PONG') return; } catch {}
      await delay(50);
    }
    throw new Error('Test Redis did not become ready');
  };
  try {
    docker('run', '-d', '--name', name, '-p', `127.0.0.1:${port}:6379`, 'redis:7.4-alpine',
      'redis-server', '--appendonly', 'yes', '--appendfsync', 'everysec');
    await ready();
    return {
      url: `redis://127.0.0.1:${port}`,
      command: run,
      stop: () => docker('stop', '-t', '3', name),
      restart: async () => { docker('restart', name); await ready(); },
      close: () => docker('rm', '-f', '-v', name)
    };
  } catch (error) {
    try { docker('rm', '-f', '-v', name); } catch {}
    throw error;
  }
}
