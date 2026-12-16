import { execFileSync } from 'node:child_process'

export function compose(...args: string[]) {
  return execFileSync('docker', ['compose', ...args], { encoding: 'utf8' }).trim()
}

export function runFixtureSqlAsAdmin(sql: string) {
  return execFileSync('docker', [
    'compose', 'exec', '-T', 'db', 'psql', '-qAt', '-U', 'postgres', '-d', 'pad', '-v', 'ON_ERROR_STOP=1',
  ], { input: sql, encoding: 'utf8' }).trim()
}
