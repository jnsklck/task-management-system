import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync, readdirSync, existsSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'

const here = dirname(fileURLToPath(import.meta.url))
const repo = join(here, '../..')
const cache = join(here, '.cache')

const tlaVersion = '1.7.4'
const tlaUrl = 'https://github.com/tlaplus/tlaplus/releases/download/v1.7.4/tla2tools.jar'
const tlaSha256 = '936a262061c914694dfd669a543be24573c45d5aa0ff20a8b96b23d01e050e88'

const jreVersion = '21.0.13.1+2'
const jres = {
  'darwin-arm64': {
    url: 'https://github.com/adoptium/temurin21-binaries/releases/download/jdk-21.0.13.1%2B2/OpenJDK21U-jre_aarch64_mac_hotspot_21.0.13.1_2.tar.gz',
    sha256: '848feb1906c7de79de4f8391636042193fbd46eff86e26299506c4656f62c260',
  },
}

const rules = ['AtMostBatch', 'OnceSkippedStays', 'LiveSurvives', 'DoesNotBlock']

function fail(message) {
  console.error(message)
  process.exitCode = 1
  throw new Error(message)
}

function readRepo(path) {
  return readFileSync(join(repo, path), 'utf8')
}

function sliceFunction(source, name) {
  const start = source.indexOf(`function ${name}`)
  if (start < 0) {
    fail(`The verification no longer describes the code: ${name} is gone. Read database/challenges.ts and update verification/challenge-cleanup/Challenges.tla before trusting a result.`)
  }
  const end = source.indexOf('\n}', start)
  if (end < 0) {
    fail(`The verification no longer describes the code: ${name} has no closing brace the check can see.`)
  }
  return source.slice(start, end)
}

function flags() {
  const body = sliceFunction(readRepo('database/challenges.ts'), 'deleteExpiredChallenges')
  const query = body.match(/db\.query\(`([\s\S]*?)`\)/)
  if (!query) {
    fail('The verification no longer describes the code: deleteExpiredChallenges no longer has one query string.')
  }
  const sql = query[1]
  if (!/DELETE\s+FROM\s+public\.verification\b/i.test(sql)) {
    fail('The verification no longer describes the code: cleanup no longer deletes from public.verification.')
  }
  const limit = sql.match(/\bLIMIT\s+(\d+)\b/)
  if (!limit || Number(limit[1]) < 1) {
    fail('The verification no longer describes the code: the cleanup SELECT no longer has a positive LIMIT.')
  }
  const inSubquery = /WHERE\s+id\s+IN\s*\(\s*SELECT\s+id\s+FROM\s+public\.verification\b/i.test(sql)
  if (!inSubquery && !/\bMATERIALIZED\b/i.test(sql)) {
    fail('The verification no longer describes the code: the cleanup is no longer DELETE WHERE id IN (SELECT ...) and it is not a materialized CTE. Update Challenges.tla before trusting a result.')
  }
  const auth = readRepo('server/api/auth/[...all].ts')
  const handlerAt = auth.indexOf('auth.handler')
  const getAt = auth.indexOf("event.method === 'GET'")
  const callAt = auth.indexOf('deleteExpiredChallenges(')
  if (handlerAt < 0 || getAt < 0 || callAt < 0 || handlerAt > callAt || getAt > callAt) {
    fail('The verification no longer describes the code: deleteExpiredChallenges no longer runs on the GET after auth.handler. The model treats that cleanup as its own statement.')
  }
  return {
    BatchLimit: Number(limit[1]),
    SubqueryMayRerun: inSubquery && !/\bMATERIALIZED\b/i.test(sql),
    SkipLocked: /\bSKIP\s+LOCKED\b/i.test(sql),
    OnlyExpired: /"expiresAt"\s*<\s*now\(\)/.test(sql),
  }
}

function config(constants, invariant) {
  const lines = [
    'SPECIFICATION Spec',
    'CONSTANTS',
    ...Object.entries(constants).map(([name, value]) => {
      const rendered = typeof value === 'boolean' ? (value ? 'TRUE' : 'FALSE') : String(value)
      return `  ${name} = ${rendered}`
    }),
    `INVARIANT ${invariant}`,
    'CONSTRAINT Bound',
    '',
  ]
  return lines.join('\n')
}

function sha256(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex')
}

function download(url, destination, checksum) {
  if (existsSync(destination) && sha256(destination) === checksum) return
  mkdirSync(dirname(destination), { recursive: true })
  const result = spawnSync('curl', ['-fsSL', '-o', destination, url], { stdio: 'inherit' })
  if (result.status !== 0) fail(`Could not download ${url}`)
  const got = sha256(destination)
  if (got !== checksum) {
    rmSync(destination, { force: true })
    fail(`Checksum mismatch for ${url}. Expected ${checksum}, got ${got}.`)
  }
}

function findJava(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      const found = findJava(path)
      if (found) return found
    } else if (entry.name === 'java' && path.includes(`${join('bin', 'java')}`)) {
      return path
    }
  }
  return undefined
}

function javaBinary() {
  const platform = `${process.platform}-${process.arch}`
  const pinned = jres[platform]
  if (!pinned) {
    fail(`This check has a pinned Temurin ${jreVersion} JRE for darwin-arm64 only. This machine is ${platform}.`)
  }
  const archive = join(cache, 'jre.tar.gz')
  const root = join(cache, 'jre')
  download(pinned.url, archive, pinned.sha256)
  if (!existsSync(join(root, '.ok'))) {
    rmSync(root, { recursive: true, force: true })
    mkdirSync(root, { recursive: true })
    const extracted = spawnSync('tar', ['-xzf', archive, '-C', root], { stdio: 'inherit' })
    if (extracted.status !== 0) fail('Could not extract the Temurin JRE.')
    writeFileSync(join(root, '.ok'), jreVersion)
  }
  const java = findJava(root)
  if (!java) fail('The Temurin archive did not contain a java binary.')
  return java
}

function tlaJar() {
  const jar = join(cache, `tla2tools-${tlaVersion}.jar`)
  download(tlaUrl, jar, tlaSha256)
  return jar
}

const spec = readFileSync(join(here, 'Challenges.tla'), 'utf8')
for (const name of ['AtMostBatch', 'OnceSkippedStays', 'LiveSurvives', 'DoesNotBlock', 'TypeOK', 'SubqueryExecution', 'ReleaseLock', 'CommitCleanup']) {
  if (!spec.includes(name)) fail(`Challenges.tla is missing ${name}.`)
}

let constants
try {
  constants = flags()
} catch (error) {
  if (!process.exitCode) throw error
  process.exit(process.exitCode)
}

console.log('Cleanup statement read from the source:')
for (const [name, value] of Object.entries(constants)) console.log(`  ${name} = ${value}`)

const fullConfig = [
  'SPECIFICATION Spec',
  'CONSTANTS',
  ...Object.entries(constants).map(([name, value]) => {
    const rendered = typeof value === 'boolean' ? (value ? 'TRUE' : 'FALSE') : String(value)
    return `  ${name} = ${rendered}`
  }),
  ...rules.map((name) => `INVARIANT ${name}`),
  'INVARIANT TypeOK',
  'CONSTRAINT Bound',
  '',
].join('\n')
writeFileSync(join(here, 'Challenges.cfg'), fullConfig)

let java
let jar
try {
  java = javaBinary()
  jar = tlaJar()
} catch (error) {
  if (!process.exitCode) throw error
  process.exit(process.exitCode)
}

const runDir = join(cache, 'run')
rmSync(runDir, { recursive: true, force: true })
mkdirSync(runDir, { recursive: true })
writeFileSync(join(runDir, 'Challenges.tla'), spec)

function runRule(name) {
  const file = `${name}.cfg`
  writeFileSync(join(runDir, file), config(constants, name))
  const tlc = spawnSync(java, ['-XX:+UseParallelGC', '-jar', jar, '-workers', '1', '-config', file, 'Challenges.tla'], {
    cwd: runDir,
    encoding: 'utf8',
    env: { ...process.env, TMPDIR: tmpdir() },
  })
  const output = `${tlc.stdout ?? ''}${tlc.stderr ?? ''}`
  return { status: tlc.status ?? 1, output }
}

const results = []
let transcript = ''
for (const name of [...rules, 'TypeOK']) {
  const result = runRule(name)
  transcript += `\n===== ${name} =====\n${result.output}`
  const passed = result.status === 0 && !result.output.includes('Error:')
  results.push({ name, passed, output: result.output })
  console.log(`${name} ${passed ? 'passed' : 'failed'}`)
}
writeFileSync(join(cache, 'tlc.out'), transcript)

const typeOk = results.find((result) => result.name === 'TypeOK')
if (!typeOk.passed) {
  process.stdout.write(typeOk.output)
  console.error('Challenges.tla failed TypeOK. The model is wrong. Do not treat the other rules as a verdict on deleteExpiredChallenges.')
  process.exit(1)
}

const failed = results.filter((result) => result.name !== 'TypeOK' && !result.passed)
for (const result of failed) process.stdout.write(result.output)
if (failed.length > 0) {
  console.error('Challenge cleanup check failed. Read this result with /statechart on verification/challenge-cleanup/Challenges.tla.')
  process.exit(1)
}
console.log(`Challenge cleanup checks passed with TLC ${tlaVersion}.`)
