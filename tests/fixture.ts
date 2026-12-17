import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { createInterface } from 'node:readline'

export function compose(...args: string[]) {
  return execFileSync('docker', ['compose', ...args], { encoding: 'utf8' }).trim()
}

const psql = ['compose', 'exec', '-T', 'db', 'psql', '-qAt', '-U', 'postgres', '-d', 'pad', '-v', 'ON_ERROR_STOP=1']

export function runFixtureSqlAsAdmin(sql: string) {
  return execFileSync('docker', psql, { input: sql, encoding: 'utf8' }).trim()
}

export async function withLockedChallenge(check: () => Promise<void>) {
  const session = spawn('docker', psql, { stdio: ['pipe', 'pipe', 'inherit'] })
  const closed = once(session, 'close')
  try {
    // Let the challenge expire after locking it so parallel sign-ins cannot clean it up first.
    session.stdin.write(`
      INSERT INTO public.verification (id, identifier, value, "expiresAt")
      VALUES ('locked', 'locked', 'locked', now() + interval '1 second');
      BEGIN;
      SELECT EXISTS (SELECT FROM public.verification WHERE id = 'locked' FOR UPDATE);
    `)
    for await (const line of createInterface({ input: session.stdout })) {
      if (line !== 't') break
      return await check()
    }
    throw new Error('Failed to lock the fixture challenge')
  } finally {
    session.stdin.end('ROLLBACK;\n')
    await closed
  }
}
