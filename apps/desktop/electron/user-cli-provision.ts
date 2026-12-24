// First-run registration of the `hermes` command for desktop-only installs.
//
// The source installer (scripts/install.ps1 / install.sh) already publishes the
// launcher and edits PATH. A desktop package used without that installer has no
// such step, so before this module the user had to call the venv binary by its
// full path. On the first resolved backend the app now writes one shim
// (`%LOCALAPPDATA%\hermes\bin\hermes.cmd` or `~/.local/bin/hermes`) and makes
// sure its directory is on the login PATH. Every step is idempotent and skips
// files owned by another installation.

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { readWindowsUserEnvVar } from './windows-user-env'

const MARKER = 'managed by Kouri Harness desktop'

/** How the shim must launch the already-resolved runtime CLI. */
export interface CliTarget {
  command: string
  args: string[]
  env: Record<string, string>
}

export interface ProvisionOptions {
  platform?: NodeJS.Platform
  homeDir?: string
  localAppData?: string
  env?: NodeJS.ProcessEnv
  log?: (message: string) => void
  /** Registry reader used to avoid spawning PowerShell on every launch. */
  readUserPath?: () => string | null
  /** Runs a command without a shell; throws on failure. */
  exec?: (file: string, args: string[]) => void
}

export interface ProvisionResult {
  written: string[]
  pathAdded: boolean
}

const POWERSHELL_QUOTE = (value: string): string => `'${value.replace(/'/g, "''")}'`

function platformPath(platform: NodeJS.Platform): typeof path {
  return platform === 'win32' ? path.win32 : path.posix
}

/**
 * The shim invocation for a resolved backend: a bare interpreter runs the CLI
 * module (the source backend's `PYTHONPATH` included), any launcher is called
 * directly.
 */
export function desktopCliTarget(
  backend: { command: string | null; root?: string },
  platform: NodeJS.Platform = process.platform
): CliTarget | null {
  const command = backend.command

  if (!command || !platformPath(platform).isAbsolute(command)) {
    return null
  }

  const base = platformPath(platform).basename(command).toLowerCase()

  // python.exe / python3 / python3.14 — never a launcher.
  if (/^pythonw?(\d+(\.\d+)*)?(\.exe)?$/.test(base)) {
    return {
      command,
      args: ['-m', 'hermes_cli.main'],
      env: backend.root ? { PYTHONPATH: backend.root } : {}
    }
  }

  return { command, args: [], env: {} }
}

function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`
}

function isOurs(file: string): boolean {
  try {
    return fs.readFileSync(file, 'utf8').includes(MARKER)
  } catch {
    return false
  }
}

function writeShim(target: CliTarget, shim: string, platform: NodeJS.Platform, log: (m: string) => void): string[] {
  const { command, args, env } = target
  const lines: string[] = []

  if (platform === 'win32') {
    lines.push('@echo off', `rem ${MARKER} - regenerated on launch`)

    for (const [name, value] of Object.entries(env)) {
      lines.push(`set "${name}=${value}"`)
    }

    const call = /\.(cmd|bat)$/i.test(command) ? 'call ' : ''
    lines.push(`${call}"${command}"${args.length ? ` ${args.join(' ')}` : ''} %*`, 'exit /b %errorlevel%')
  } else {
    lines.push('#!/bin/sh', `# ${MARKER} - regenerated on launch`)
    const exports = Object.entries(env).map(([name, value]) => `${name}=${shellQuote(value)} `)
    lines.push(`${exports.join('')}exec ${shellQuote(command)}${args.length ? ` ${args.join(' ')}` : ''} "$@"`)
  }

  const content = `${lines.join(platform === 'win32' ? '\r\n' : '\n')}\n`
  let previous: string | null = null

  try {
    previous = fs.readFileSync(shim, 'utf8')
  } catch {
    // absent: write below
  }

  if (previous === content) {
    return []
  }

  fs.writeFileSync(shim, content, { mode: 0o755 })
  log(`[cli] wrote ${shim}`)

  return [shim]
}

/** Prepend `binDir` to the Windows User PATH once, preserving the registry value type via .NET. */
function addWindowsUserPath(binDir: string, options: Required<Pick<ProvisionOptions, 'log' | 'exec' | 'readUserPath'>>): boolean {
  const current = options.readUserPath()

  if (current && current.split(';').some(entry => entry.trim().replace(/[\\/]+$/, '').toLowerCase() === binDir.replace(/[\\/]+$/, '').toLowerCase())) {
    return false
  }

  const script = [
    `$dir = ${POWERSHELL_QUOTE(binDir)}`,
    "$path = [Environment]::GetEnvironmentVariable('Path', 'User')",
    '$hit = $false',
    'if ($path) {',
    '  foreach ($entry in ($path -split ";")) {',
    '    if ($entry -and (($entry -replace \'\\\\+$\', \'\') -ieq ($dir -replace \'\\\\+$\', \'\'))) { $hit = $true; break }',
    '  }',
    '}',
    'if (-not $hit) {',
    '  $new = if ($path) { $dir + ";" + $path } else { $dir }',
    '  [Environment]::SetEnvironmentVariable("Path", $new, "User")',
    '}'
  ].join('\n')

  options.exec('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script])
  options.log(`[cli] added ${binDir} to the User PATH`)

  return true
}

const SHELL_PATH_LINE =
  'case ":$PATH:" in *":$HOME/.local/bin:"*) ;; *) export PATH="$HOME/.local/bin:$PATH" ;; esac'

const SHELL_PATH_PATTERN = /^\s*([^#\s].*)?PATH=.*\.local\/bin/m
const FISH_PATH_LINE = 'fish_add_path "$HOME/.local/bin"'
const FISH_PATH_PATTERN = /^\s*fish_add_path.*\.local\/bin/m

function appendShellPath(rc: string, line: string, pattern: RegExp, log: (m: string) => void): boolean {
  let text = ''

  try {
    text = fs.readFileSync(rc, 'utf8')
  } catch {
    // Missing (or unreadable) rc: create it, same as the POSIX installer.
  }

  if (pattern.test(text)) {
    return false
  }

  fs.mkdirSync(path.dirname(rc), { recursive: true })
  fs.appendFileSync(rc, `\n# Hermes Agent command\n${line}\n`)
  log(`[cli] added ~/.local/bin to PATH in ${rc}`)

  return true
}

function profilePathFiles(homeDir: string, shell: string): Array<{ file: string; line: string; pattern: RegExp }> {
  const zsh = { file: path.join(homeDir, '.zshrc'), line: SHELL_PATH_LINE, pattern: SHELL_PATH_PATTERN }
  const zprofile = { file: path.join(homeDir, '.zprofile'), line: SHELL_PATH_LINE, pattern: SHELL_PATH_PATTERN }
  const bashrc = { file: path.join(homeDir, '.bashrc'), line: SHELL_PATH_LINE, pattern: SHELL_PATH_PATTERN }
  const profile = { file: path.join(homeDir, '.profile'), line: SHELL_PATH_LINE, pattern: SHELL_PATH_PATTERN }

  const fish = {
    file: path.join(homeDir, '.config', 'fish', 'config.fish'),
    line: FISH_PATH_LINE,
    pattern: FISH_PATH_PATTERN
  }

  if (shell === 'fish') {
    return [fish]
  }

  if (shell === 'zsh') {
    return [zsh, zprofile]
  }

  if (shell === 'bash' || shell === '') {
    const files = [bashrc, profile]

    for (const name of ['.bash_profile', '.bash_login']) {
      const file = path.join(homeDir, name)

      if (fs.existsSync(file)) {
        files.push({ file, line: SHELL_PATH_LINE, pattern: SHELL_PATH_PATTERN })
      }
    }

    return files
  }

  return [profile]
}

function shimBinDir(platform: NodeJS.Platform, homeDir: string, localAppData: string | undefined): string {
  if (platform === 'win32') {
    return path.win32.join(localAppData || path.win32.join(homeDir, 'AppData', 'Local'), 'hermes', 'bin')
  }

  return path.posix.join(homeDir, '.local', 'bin')
}

/**
 * Publish the `hermes` shim and register its directory on the login PATH.
 * Best-effort: every failure is logged and the caller continues to start.
 */
export function provisionUserCli(target: CliTarget, options: ProvisionOptions = {}): ProvisionResult {
  const platform = options.platform ?? process.platform
  const env = options.env ?? process.env
  const homeDir = options.homeDir ?? os.homedir()
  const log = options.log ?? (() => {})
  const result: ProvisionResult = { written: [], pathAdded: false }

  try {
    const binDir = shimBinDir(platform, homeDir, options.localAppData ?? env.LOCALAPPDATA)
    fs.mkdirSync(binDir, { recursive: true })

    const name = platform === 'win32' ? 'hermes.cmd' : 'hermes'
    const shim = platformPath(platform).join(binDir, name)

    // A real launcher already owns the command; never shadow or replace it.
    const occupied = platform === 'win32'
      ? ['hermes.exe', 'hermes.bat', 'hermes.com', 'hermes.cmd'].some(entry => fs.existsSync(path.win32.join(binDir, entry)))
      : fs.existsSync(shim)

    if (!occupied || isOurs(shim)) {
      result.written = writeShim(target, shim, platform, log)
    }

    if (platform === 'win32') {
      result.pathAdded = addWindowsUserPath(binDir, {
        log,
        readUserPath: options.readUserPath ?? (() => readWindowsUserEnvVar('Path', { platform: 'win32' })),
        exec: options.exec ?? ((file, args) => {
          execFileSync(file, args, { windowsHide: true, stdio: 'ignore' })
        })
      })
    } else {
      const shell = path.posix.basename(env.SHELL || '')

      for (const entry of profilePathFiles(homeDir, shell)) {
        result.pathAdded = appendShellPath(entry.file, entry.line, entry.pattern, log) || result.pathAdded
      }
    }

    return result
  } catch (error) {
    log(`[cli] PATH provisioning skipped: ${(error as Error).message}`)

    return result
  }
}
