import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { expect, test, type APIRequestContext } from '@playwright/test'

async function expectReadiness(request: APIRequestContext, status: 200 | 503) {
  const response = await request.get('/api/ready', { timeout: 5000 })
  expect(response.status()).toBe(status)
  expect(response.headers()['cache-control']).toContain('no-store')
  expect(response.headers()['content-type']).toContain('application/json')
  expect(await response.json()).toEqual({ status: status === 200 ? 'ready' : 'unavailable' })
}

function compose(...args: string[]) {
  execFileSync('docker', ['compose', ...args])
}

function fixture(sql: string) {
  execFileSync('docker', [
    'compose', 'exec', '-T', 'db', 'psql', '-U', 'postgres', '-d', 'pad', '-v', 'ON_ERROR_STOP=1',
  ], { input: sql })
}

test('readiness follows database availability and schema compatibility', async ({ request }) => {
  await test.step('missing database and unmigrated database', async () => {
    await expectReadiness(request, 503)
    compose('up', '--wait', 'db')
    fixture(readFileSync('tests/roles.sql', 'utf8'))
    await expectReadiness(request, 503)
  })

  await test.step('fresh migration and retry', async () => {
    compose('run', '--rm', 'migrate')
    await expectReadiness(request, 200)
    compose('run', '--rm', 'migrate')
    await expectReadiness(request, 200)
  })

  await test.step('maintenance and recovery', async () => {
    fixture('UPDATE public.schema_state SET maintenance = true')
    await expectReadiness(request, 503)
    fixture('UPDATE public.schema_state SET maintenance = false')
    await expectReadiness(request, 200)
  })

  await test.step('a newer schema stays fenced across a migration attempt', async () => {
    fixture('UPDATE public.schema_state SET version = 999')
    await expectReadiness(request, 503)
    expect(() => compose('run', '--rm', 'migrate')).toThrow()
    await expectReadiness(request, 503)
  })
})

test('the OpenAPI document describes readiness on the configured HTTPS origin', async ({ request, baseURL }) => {
  const response = await request.get('/api/openapi.json')
  expect(response.headers()['content-type']).toContain('application/json')
  const spec = await response.json()
  expect(spec.servers).toEqual([{ url: baseURL }])
  expect(Object.keys(spec.paths['/api/ready'].get.responses)).toEqual(['200', '503'])
  expect(JSON.stringify(spec)).not.toContain('synthetic-private')
})
