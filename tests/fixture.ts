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

export async function changeCodeDuringPasskeyInsert(change: 'expire' | 'replace', enroll: () => Promise<void>) {
  const session = spawn('docker', psql, { stdio: ['pipe', 'pipe', 'inherit'] })
  const closed = once(session, 'close')
  const update = change === 'expire'
    ? 'enrollment_expires_at = clock_timestamp()'
    : "enrollment_hash = sha256('replacement'::bytea)"
  // Let the enrollment reads through, then change the code while the INSERT waits.
  session.stdin.end(`
    BEGIN;
    LOCK TABLE public.passkey IN SHARE MODE;
    SELECT 'locked';
    SET LOCAL statement_timeout = '5s';
    DO $$
    BEGIN
      WHILE NOT EXISTS (
        SELECT FROM pg_locks WHERE relation = 'public.passkey'::regclass
          AND mode = 'RowExclusiveLock' AND NOT granted
      ) LOOP
        PERFORM pg_sleep(0.01);
      END LOOP;
      UPDATE public."user" SET ${update};
    END $$;
    COMMIT;
  `)
  for await (const line of createInterface({ input: session.stdout })) {
    if (line === 'locked') await enroll()
  }
  if ((await closed)[0] !== 0) throw new Error('Failed to change the code during registration')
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
