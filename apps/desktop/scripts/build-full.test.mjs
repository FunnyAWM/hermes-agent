import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
import { it } from 'node:test'

const source = path.resolve(import.meta.dirname, '../../..')
const script = path.join(source, 'scripts/build-full.sh')

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'linux-full-build-'))
  const app = path.join(root, 'apps/desktop')
  const bin = path.join(root, 'bin')
  fs.mkdirSync(path.join(root, 'scripts'), { recursive: true })
  fs.mkdirSync(path.join(root, '.venv/bin'), { recursive: true })
  fs.mkdirSync(path.join(app, 'node_modules/electron-builder'), { recursive: true })
  fs.mkdirSync(bin)
  fs.copyFileSync(script, path.join(root, 'scripts/build-full.sh'))
  fs.writeFileSync(path.join(app, 'node_modules/electron-builder/cli.js'), '')
  fs.mkdirSync(path.join(root, 'vendor/sandctl'), { recursive: true })
  fs.writeFileSync(path.join(root, 'vendor/sandctl/sandctl'), '#!/bin/sh\nexit 0\n', { mode: 0o755 })
  fs.writeFileSync(path.join(root, '.venv/bin/python'), '#!/bin/sh\necho "Python 3.12.0"\n', { mode: 0o755 })
  fs.writeFileSync(path.join(bin, 'uname'), '#!/bin/sh\nif [ "$1" = "-s" ]; then echo Linux; else echo x86_64; fi\n', { mode: 0o755 })
  fs.writeFileSync(path.join(bin, 'node'), `#!/bin/sh
printf 'node %s\\n' "$*" >> "$FAKE_BUILD_LOG"
if [ "$1" = "-p" ]; then echo 26; exit 0; fi
mkdir -p apps/desktop/build/agent-payload
touch apps/desktop/build/install-stamp.json
`, { mode: 0o755 })
  fs.writeFileSync(path.join(bin, 'pnpm'), `#!/bin/sh
printf 'pnpm %s\\n' "$*" >> "$FAKE_BUILD_LOG"
printf 'variant=%s tools=%s python=%s\\n' "$HERMES_DESKTOP_VARIANT" "$HERMES_BUNDLE_TOOLS" "$HERMES_PYTHON" >> "$FAKE_BUILD_LOG"
mkdir -p release-full
for format in deb rpm; do
  touch "release-full/HermesBundled-0.3.25-linux-x64.$format"
done
`, { mode: 0o755 })
  const env = { ...process.env, PATH: `${bin}:/usr/bin:/bin`, FAKE_BUILD_LOG: path.join(root, 'commands.log') }
  return { root, env }
}

it('stages the sealed payload and packages both Linux formats under the fork output directory', () => {
  const { root, env } = fixture()
  try {
    fs.mkdirSync(path.join(root, 'apps/desktop/release-full'))
    fs.writeFileSync(path.join(root, 'apps/desktop/release-full/stale.rpm'), '')
    execFileSync('bash', [path.join(root, 'scripts/build-full.sh')], { env, encoding: 'utf8' })
    const log = fs.readFileSync(env.FAKE_BUILD_LOG, 'utf8')
    assert.match(log, /node scripts\/build-fork-inputs\.mjs/)
    assert.match(log, /variant=bundled tools=python,uv/)
    assert.match(log, /builder:fork --linux deb rpm --x64 --publish never -c\.directories\.output=/)
    for (const format of ['deb', 'rpm']) {
      assert.equal(fs.existsSync(path.join(root, `apps/desktop/release-full/HermesBundled-0.3.25-linux-x64.${format}`)), true)
    }
    assert.equal(fs.existsSync(path.join(root, 'apps/desktop/release-full/stale.rpm')), false)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

it('forwards --rebuild-payload only to payload preparation', () => {
  const { root, env } = fixture()
  try {
    execFileSync('bash', [path.join(root, 'scripts/build-full.sh'), '--rebuild-payload'], { env })
    const log = fs.readFileSync(env.FAKE_BUILD_LOG, 'utf8')
    assert.match(log, /node scripts\/build-fork-inputs\.mjs --rebuild-payload/)
    assert.doesNotMatch(log, /builder:fork --linux deb rpm --x64 --rebuild-payload/)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

it('refuses to package Linux without the staged sandctl launcher', () => {
  const { root, env } = fixture()
  try {
    fs.rmSync(path.join(root, 'vendor/sandctl/sandctl'))
    assert.throws(() => execFileSync('bash', [path.join(root, 'scripts/build-full.sh')], {
      env, encoding: 'utf8', stdio: 'pipe'
    }), (error) => String(error.stderr).includes('The Linux sandctl launcher is missing'))
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

it('uses the platform pnpm for payload staging', () => {
  const script = fs.readFileSync(path.join(source, 'apps/desktop/scripts/build-fork-inputs.mjs'), 'utf8')
  assert.match(script, /execFileSync\(pnpm, \['run', script\]/)
  assert.doesNotMatch(script, /execFileSync\('pnpm\.exe'/)
})

it('pins Linux package names and install path without changing upstream configuration', () => {
  const config = JSON.parse(execFileSync(process.execPath, ['-e',
    'console.log(JSON.stringify(require("./electron-builder.fork.cjs")))'], {
    cwd: path.join(source, 'apps/desktop'),
    env: { ...process.env, HERMES_DESKTOP_VARIANT: 'bundled' },
    encoding: 'utf8'
  }))
  // v27 hardcodes /opt and uses productName as the directory under it.
  assert.equal(config.productName, 'kouri-harness')
  assert.equal(config.linux.executableName, 'kouri-harness')
  assert.deepEqual(config.linux.target, ['deb', 'rpm'])
  assert.equal(config.deb.packageName, 'kouri-harness')
  assert.equal(config.rpm.packageName, 'kouri-harness')
  assert.equal(config.linux.deb, undefined)
  assert.equal(config.linux.rpm, undefined)
  // Launcher shows the human-readable name while the install path stays kebab-case.
  assert.equal(config.linux.desktop.entry.Name, 'Kouri Harness')
  assert.equal(config.extraMetadata.desktopName.startsWith('com.nousresearch.'), true)
  const sandctl = config.extraResources.find((entry) => entry.to === 'sandctl/sandctl')
  assert.deepEqual(sandctl, { from: '../../vendor/sandctl/sandctl', to: 'sandctl/sandctl' })
  assert.equal(config.extraResources.some((entry) => entry.to === 'sandctl/sandctl.exe'), false)
})
