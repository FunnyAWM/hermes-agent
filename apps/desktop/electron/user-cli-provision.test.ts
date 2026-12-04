import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, test } from 'vitest'

import { desktopCliTarget, provisionUserCli } from './user-cli-provision'

const roots: string[] = []

function tempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hermes-user-cli-'))
  roots.push(dir)

  return dir
}

afterEach((): void => {
  for (const dir of roots.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('a bare interpreter shims the CLI module; a launcher is called directly', (): void => {
  assert.deepEqual(
    desktopCliTarget({ command: 'C:\\src\\.venv\\Scripts\\python.exe', root: 'C:\\src' }, 'win32'),
    {
      command: 'C:\\src\\.venv\\Scripts\\python.exe',
      args: ['-m', 'hermes_cli.main'],
      env: { PYTHONPATH: 'C:\\src' }
    }
  )
  assert.deepEqual(
    desktopCliTarget({ command: '/opt/hermes/agent-payload/bin/hermes' }, 'linux'),
    { command: '/opt/hermes/agent-payload/bin/hermes', args: [], env: {} }
  )
  assert.equal(desktopCliTarget({ command: null }, 'linux'), null)
  assert.equal(desktopCliTarget({ command: 'hermes' }, 'linux'), null)
})

test.runIf(process.platform !== 'win32')('posix provisioning writes one shim and registers the shell PATH once', (): void => {
  const home = tempDir()
  const target = desktopCliTarget({ command: '/opt/hermes/bin/hermes' }, 'linux')
  assert.ok(target)

  const first = provisionUserCli(target, { platform: 'linux', homeDir: home, env: { SHELL: '/bin/zsh' } })
  assert.equal(first.written.length, 1)
  assert.equal(first.pathAdded, true)

  const shim = path.join(home, '.local', 'bin', 'hermes')
  const body = fs.readFileSync(shim, 'utf8')
  assert.match(body, /managed by Kouri Harness desktop/)
  assert.match(body, /exec '\/opt\/hermes\/bin\/hermes' "\$@"/)
  assert.equal(fs.statSync(shim).mode & 0o777, 0o755)

  const rc = fs.readFileSync(path.join(home, '.zshrc'), 'utf8')
  assert.match(rc, /# Hermes Agent command/)
  assert.match(rc, /\.local\/bin/)

  const second = provisionUserCli(target, { platform: 'linux', homeDir: home, env: { SHELL: '/bin/zsh' } })
  assert.deepEqual(second, { written: [], pathAdded: false })
  assert.equal(fs.readFileSync(path.join(home, '.zshrc'), 'utf8'), rc)
})

test.runIf(process.platform !== 'win32')('posix provisioning never replaces a launcher another install owns', (): void => {
  const home = tempDir()
  const shimDir = path.join(home, '.local', 'bin')
  fs.mkdirSync(shimDir, { recursive: true })
  const shim = path.join(shimDir, 'hermes')
  fs.writeFileSync(shim, '#!/bin/sh\nexec /usr/local/bin/hermes "$@"\n')

  const target = desktopCliTarget({ command: '/opt/hermes/bin/hermes' }, 'linux')
  assert.ok(target)
  const result = provisionUserCli(target, { platform: 'linux', homeDir: home, env: { SHELL: '/bin/bash' } })

  assert.deepEqual(result.written, [])
  assert.equal(fs.readFileSync(shim, 'utf8'), '#!/bin/sh\nexec /usr/local/bin/hermes "$@"\n')
})

test.runIf(process.platform === 'win32')('windows provisioning writes a cmd shim and prepends the User PATH once', (): void => {
  const localAppData = tempDir()
  const target = desktopCliTarget({ command: 'C:\\Harness\\hermes.cmd' }, 'win32')
  assert.ok(target)
  const calls: Array<[string, string[]]> = []
  let userPath = 'C:\\Windows'

  const options = {
    platform: 'win32' as NodeJS.Platform,
    localAppData,
    readUserPath: () => userPath,
    exec: (file: string, args: string[]): void => {
      calls.push([file, args])
      userPath = `${path.join(localAppData, 'hermes', 'bin')};${userPath}`
    }
  }

  const first = provisionUserCli(target, options)
  assert.equal(first.written.length, 1)
  assert.equal(first.pathAdded, true)
  const shim = path.join(localAppData, 'hermes', 'bin', 'hermes.cmd')
  const body = fs.readFileSync(shim, 'utf8')
  assert.match(body, /managed by Kouri Harness desktop/)
  assert.match(body, /call "C:\\Harness\\hermes\.cmd" %\*/)
  assert.equal(calls.length, 1)
  assert.equal(calls[0][0], 'powershell.exe')

  const second = provisionUserCli(target, options)
  assert.deepEqual(second, { written: [], pathAdded: false })
  assert.equal(calls.length, 1)
})

test.runIf(process.platform === 'win32')('windows provisioning leaves an existing hermes.exe launcher alone', (): void => {
  const localAppData = tempDir()
  const binDir = path.join(localAppData, 'hermes', 'bin')
  fs.mkdirSync(binDir, { recursive: true })
  fs.writeFileSync(path.join(binDir, 'hermes.exe'), 'owned by the source installer')

  const target = desktopCliTarget({ command: 'C:\\src\\.venv\\Scripts\\python.exe', root: 'C:\\src' }, 'win32')
  assert.ok(target)

  const result = provisionUserCli(target, {
    platform: 'win32',
    localAppData,
    readUserPath: () => `${binDir};C:\\Windows`,
    exec: () => {
      throw new Error('PATH must not be rewritten when it already names the directory')
    }
  })

  assert.deepEqual(result.written, [])
  assert.equal(fs.existsSync(path.join(binDir, 'hermes.cmd')), false)
})
