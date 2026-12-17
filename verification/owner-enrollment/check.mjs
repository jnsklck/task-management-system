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
    fail(`The verification no longer describes the code: ${name} is gone. Read the enrollment files and update verification/owner-enrollment/Enrollment.tla before trusting a result.`)
  }
  const end = source.indexOf('\n}', start)
  if (end < 0) {
    fail(`The verification no longer describes the code: ${name} has no closing brace the check can see.`)
  }
  return source.slice(start, end)
}

function guards() {
  const enroll = sliceFunction(readRepo('database/enrollment.ts'), 'canEnrollOwner')
  const provision = sliceFunction(readRepo('database/provision-owner.ts'), 'provisionOwner')
  const adapter = sliceFunction(readRepo('server/utils/enrollment.ts'), 'ownerDatabase')
  const lock = provision.indexOf('LOCK TABLE public.passkey IN SHARE MODE')
  if (lock < 0 || lock > provision.indexOf('INSERT INTO') ||
      !readRepo('server/utils/auth.ts').includes('database: ownerDatabase(pool)') ||
      !adapter.includes('db.transaction().execute') || !adapter.includes('.execute(tx)')) {
    fail('The enrollment model assumes provisioning is serialized with the passkey transaction. Verify the lock and adapter before trusting the model.')
  }
  const sql = readRepo('database/002-owner.sql')
  const passkey = sql.match(/CREATE TABLE public\.passkey \(([^;]*)\)/s)
  if (!passkey) {
    fail('The verification no longer describes the code: public.passkey is gone from database/002-owner.sql.')
  }
  const userId = passkey[1].match(/"userId"\s+text\b([^,\n]*)/)
  const tableUnique = /UNIQUE\s*\(\s*"userId"\s*\)/.test(passkey[1])
  if (!userId && !tableUnique) {
    fail('The verification no longer describes the code: public.passkey has no "userId" column.')
  }
  const auth = readRepo('server/api/auth/[...all].ts')
  const checkAt = auth.indexOf('canEnrollOwner')
  const insertAt = auth.indexOf('auth.handler')
  if (checkAt < 0 || insertAt < 0 || checkAt > insertAt) {
    fail('The verification no longer describes the code: canEnrollOwner no longer runs before auth.handler. The model treats those as separate steps.')
  }
  return {
    UserIdUnique: tableUnique || /\bUNIQUE\b/.test(userId?.[1] ?? ''),
    RefuseRotateWhenPasskey: provision.includes('NOT EXISTS (SELECT FROM public.passkey)'),
    RefuseRotateWhenUnexpired: provision.includes('enrollment_expires_at <= now()'),
    EnrollRequiresNoPasskey: enroll.includes('NOT EXISTS (SELECT FROM public.passkey)'),
    EnrollRequiresLiveCode: enroll.includes('enrollment_expires_at > now()'),
    RecheckHash: adapter.includes('enrollment_hash = ${enrollmentHash(code)}'),
    RecheckExpiry: adapter.includes('enrollment_expires_at > clock_timestamp()'),
  }
}

function writeConfig(flags) {
  const lines = [
    'SPECIFICATION Spec',
    'CONSTANTS',
    ...Object.entries(flags).map(([name, value]) => `  ${name} = ${value ? 'TRUE' : 'FALSE'}`),
    'INVARIANT AtMostOnePasskey',
    'PROPERTY NoStaleRegistration',
    'PROPERTY LiveCodeStays',
    'PROPERTY PasskeyBlocksRotation',
    'PROPERTY NoGrantAfterPasskey',
    'PROPERTY NoGrantWhenExpired',
    'CONSTRAINT PasskeyBound',
    '',
  ]
  const text = lines.join('\n')
  writeFileSync(join(here, 'Enrollment.cfg'), text)
  return text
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

const spec = readFileSync(join(here, 'Enrollment.tla'), 'utf8')
for (const name of [
  'AtMostOnePasskey',
  'NoStaleRegistration',
  'LiveCodeStays',
  'PasskeyBlocksRotation',
  'NoGrantAfterPasskey',
  'NoGrantWhenExpired',
  'ProvisionOwner',
  'CanEnrollOwner',
  'InsertPasskey',
]) {
  if (!spec.includes(name)) fail(`Enrollment.tla is missing ${name}.`)
}

let flags
try {
  flags = guards()
} catch (error) {
  if (!process.exitCode) throw error
  process.exit(process.exitCode)
}

console.log('Guards read from the source:')
for (const [name, value] of Object.entries(flags)) console.log(`  ${name} = ${value}`)

const config = writeConfig(flags)
const runDir = join(cache, 'run')
rmSync(runDir, { recursive: true, force: true })
mkdirSync(runDir, { recursive: true })
writeFileSync(join(runDir, 'Enrollment.tla'), spec)
writeFileSync(join(runDir, 'Enrollment.cfg'), config)

let java
let jar
try {
  java = javaBinary()
  jar = tlaJar()
} catch (error) {
  if (!process.exitCode) throw error
  process.exit(process.exitCode)
}

const tlc = spawnSync(java, ['-XX:+UseParallelGC', '-jar', jar, '-workers', '1', '-config', 'Enrollment.cfg', 'Enrollment.tla'], {
  cwd: runDir,
  encoding: 'utf8',
  env: { ...process.env, TMPDIR: tmpdir() },
})
const output = `${tlc.stdout ?? ''}${tlc.stderr ?? ''}`
writeFileSync(join(cache, 'tlc.out'), output)
process.stdout.write(output)
if (tlc.status !== 0) {
  console.error('Enrollment check failed. Read this result with /statechart on verification/owner-enrollment/Enrollment.tla.')
  process.exit(tlc.status ?? 1)
}
console.log(`Owner enrollment checks passed with TLC ${tlaVersion}.`)
