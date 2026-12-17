import { compose, runFixtureSqlAsAdmin } from './fixture.ts'
import { readFileSync } from 'node:fs'
import { expect, test, type APIRequestContext } from '@playwright/test'

async function expectReadiness(request: APIRequestContext, status: 200 | 503) {
  const response = await request.get('/api/ready', { timeout: 5000 })
  expect(response.status()).toBe(status)
  expect(response.headers()['cache-control']).toContain('no-store')
  expect(response.headers()['content-type']).toContain('application/json')
  expect(await response.json()).toEqual({ status: status === 200 ? 'ready' : 'unavailable' })
}

test('readiness follows database availability and schema compatibility', async ({ request }) => {
  await test.step('missing database and unmigrated database', async () => {
    await expectReadiness(request, 503)
    compose('up', '--wait', 'db')
    runFixtureSqlAsAdmin(readFileSync('tests/roles.sql', 'utf8'))
    await expectReadiness(request, 503)
  })

  await test.step('refuse to initialize an unknown populated schema', async () => {
    runFixtureSqlAsAdmin('CREATE TABLE public.existing_data (id integer)')
    expect(() => compose('run', '--rm', 'migrate')).toThrow()
    await expectReadiness(request, 503)
    runFixtureSqlAsAdmin('DROP TABLE public.existing_data')
  })

  await test.step('a v1 marker alone cannot authorize migrating an existing data table', async () => {
    runFixtureSqlAsAdmin('SET ROLE migrator; ' + readFileSync('database/001-schema-state.sql', 'utf8'))
    runFixtureSqlAsAdmin('CREATE TABLE public.existing_data (id integer)')
    expect(() => compose('run', '--rm', 'migrate')).toThrow()
    await expectReadiness(request, 503)
    runFixtureSqlAsAdmin('DROP TABLE public.existing_data, public.schema_state')
  })

  await test.step('fresh migration and retry', async () => {
    compose('run', '--rm', 'migrate')
    await expectReadiness(request, 200)
    compose('run', '--rm', 'migrate')
    await expectReadiness(request, 200)
  })

  await test.step('maintenance and recovery', async () => {
    runFixtureSqlAsAdmin('UPDATE public.schema_state SET maintenance = true')
    await expectReadiness(request, 503)
    runFixtureSqlAsAdmin('UPDATE public.schema_state SET maintenance = false')
    await expectReadiness(request, 200)
  })

  await test.step('a newer schema stays fenced across a migration attempt', async () => {
    runFixtureSqlAsAdmin('UPDATE public.schema_state SET version = version + 1')
    await expectReadiness(request, 503)
    expect(() => compose('run', '--rm', 'migrate')).toThrow()
    await expectReadiness(request, 503)
    runFixtureSqlAsAdmin('UPDATE public.schema_state SET version = version - 1')
    await expectReadiness(request, 200)
  })
})

test('the OpenAPI document describes readiness on the configured HTTPS origin', async ({ request, baseURL }) => {
  const response = await request.get('/api/openapi.json')
  expect(response.headers()['content-type']).toContain('application/json')
  const spec = await response.json()
  expect(spec.servers).toEqual([{ url: baseURL }])
  const responses = spec.paths['/api/ready'].get.responses
  expect(Object.keys(responses)).toEqual(['200', '503'])
  for (const [code, status] of [[200, 'ready'], [503, 'unavailable']] as const) {
    const schema = responses[code].content['application/json'].schema
    expect(schema.properties.status.const).toBe(status)
    expect(schema.additionalProperties).toBe(false)
  }
  expect(JSON.stringify(spec)).not.toContain('synthetic-private')
})
