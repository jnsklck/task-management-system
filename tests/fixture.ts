import { execFileSync } from 'node:child_process'

export function compose(...args: string[]) {
  return execFileSync('docker', ['compose', ...args], { encoding: 'utf8' }).trim()
}

export function runFixtureSqlAsAdmin(sql: string) {
  execFileSync('docker', [
    'compose', 'exec', '-T', 'db', 'psql', '-U', 'postgres', '-d', 'pad', '-v', 'ON_ERROR_STOP=1',
  ], { input: sql })
}
