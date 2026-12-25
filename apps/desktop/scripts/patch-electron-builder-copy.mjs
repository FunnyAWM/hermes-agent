// builder-util's walk() drops .gitkeep/.DS_Store and copyDir() never makes empty dirs; the payload needs every entry.
import path from 'node:path'
import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'

const require = createRequire(import.meta.url)
const appBuilderLib = require.resolve('app-builder-lib')
const builderUtil = createRequire(appBuilderLib).resolve('builder-util')
const fsUrl = pathToFileURL(path.join(path.dirname(builderUtil), 'fs.js')).href
const nsisUrl = pathToFileURL(path.join(path.dirname(appBuilderLib), 'toolsets', 'nsis.js')).href

const fsPatches = [
  [
    `            if (name === ".DS_Store" || name === ".gitkeep") {
                return null;
            }
`,
    ''
  ],
  [
    `        consume: async (file, stat, parent) => {
            if (!stat.isFile() && !stat.isSymbolicLink()) {`,
    `        consume: async (file, stat, parent) => {
            if (stat.isDirectory()) {
                await mkdir(file.replace(src, destination), { recursive: true });
                return;
            }
            if (!stat.isFile() && !stat.isSymbolicLink()) {`
  ]
]

// NSIS 1.2.1 ships a makensis.cmd wrapper; cross-spawn runs batch files through cmd.exe,
// whose second parse doubles the embedded quotes of -XVIAddVersionKey values. A FileDescription
// containing an apostrophe (Kal'tsit) then reads as an unterminated NSIS string. Run the bundled
// makensis.exe directly instead, with NSISDIR set the way the wrapper sets it.
const nsisPatches = [
  [
    `    const entrypointBundle = (bundlePath) => {
        // the entrypoint script auto-sets NSISDIR
        return { path: path.resolve(bundlePath, process.platform === "win32" ? "makensis.cmd" : "makensis") };
    };`,
    `    const entrypointBundle = (bundlePath) => {
        if (process.platform === "win32") {
            const root = path.resolve(bundlePath, "windows");
            return { path: path.resolve(root, "makensis.exe"), env: { NSISDIR: root } };
        }
        return { path: path.resolve(bundlePath, "makensis") };
    };`
  ]
]

function patchSource(source, patches) {
  for (const [needle, replacement] of patches) {
    if (!source.includes(needle)) {
      throw new Error('electron-builder source shape changed; revalidate patch-electron-builder-copy.mjs')
    }
    source = source.replace(needle, replacement)
  }
  return source
}

// Transform electron-builder in memory only; an upstream shape change must fail the build, not drop files again.
registerHooks({
  load(url, context, nextLoad) {
    const loaded = nextLoad(url, context)
    if (url !== fsUrl && url !== nsisUrl) return loaded
    return { ...loaded, source: patchSource(loaded.source.toString(), url === fsUrl ? fsPatches : nsisPatches) }
  }
})
