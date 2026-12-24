// Fork packaging overlay — Windows via NSIS/portable, Linux via deb/rpm.
//
// Kept as a separate file on purpose: `electron-builder.config.cjs` is upstream's
// only build config and is consumed verbatim by the upstream release workflow
// (.github/workflows/desktop-bundled-release.yml stages *.msix / *.msixbundle).
// Editing it in place would conflict on every upstream tag sync. A new file that
// upstream does not have can never conflict.
//
// The fork uses NSIS/portable on Windows and deb/rpm on Linux, with the same
// lossless resource copy as upstream.
//   pnpm run build
//   pnpm run builder:fork --win nsis --x64
//   ../../scripts/build-full.sh
//
// @ts-check
'use strict'

const base = require('./electron-builder.config.cjs')
const { store, artifactNamePascal } = require('./product-identity.cjs')

module.exports = {
  ...base,

  // Fork builds never publish and never check for updates. Base falls back to
  // `NousResearch/hermes-agent` when GITHUB_REPOSITORY is unset
  // (electron-builder.config.cjs:60) — leaving a feed configured would offer
  // upstream releases as "updates" and silently replace this fork.
  publish: null,

  // electron-builder v27 hardcodes /opt and derives the directory from
  // productName. A kebab productName is what puts Linux files under
  // /opt/kouri-harness; keep the display name on other platforms.
  productName: process.platform === 'linux' ? 'kouri-harness' : base.productName,

  // The command-sandbox launcher ships with the app on both desktop platforms:
  // Linux resolves resources/sandctl/sandctl, Windows resources/sandctl/sandctl.exe.
  // `from` is relative to apps/desktop, where this config lives.
  extraResources: [
    ...base.extraResources,
    ...(process.platform === 'win32'
      ? [{ from: '../../vendor/sandctl/sandctl.exe', to: 'sandctl/sandctl.exe' }]
      : [{ from: '../../vendor/sandctl/sandctl', to: 'sandctl/sandctl' }])
  ],

  linux: {
    ...base.linux,
    executableName: 'kouri-harness',
    target: ['deb', 'rpm'],
    // v27 derives the .desktop `Name` from productName, which must stay kebab-case
    // for the /opt/kouri-harness path. Override only the launcher display name.
    desktop: { entry: { Name: 'Kouri Harness' } }
  },

  // v27 moved per-format options out of `linux` and dropped `deb.prefix` /
  // `rpm.prefix`; the install path comes from productName above.
  deb: { packageName: 'kouri-harness' },
  rpm: { packageName: 'kouri-harness' },

  win: {
    ...base.win,
    // A store build must stay MSIX: Partner Center only accepts that identity.
    // Everything else ships as a normal Electron installer.
    target: store ? ['msix'] : ['nsis', 'portable']
  },

  nsis: {
    // NSIS and portable are one `win.target` list, and both would otherwise
    // resolve the shared `${artifactName}` and write release/<same>.exe — the
    // portable pass then silently overwrites the installer. Per-target names
    // keep both artifacts, which is what §5.5 asks for.
    artifactName: `${artifactNamePascal}-\${version}-\${os}-\${arch}-setup.\${ext}`,
    // Guided install: the user picks the installation directory (user request) —
    // the default stays per-user (%LOCALAPPDATA%\Programs\<product>), and
    // allowToChangeInstallationDirectory is what surfaces the path page. Still no
    // elevation and never per-machine: Application data lives in HERMES_HOME, not
    // here, so an overwrite install never touches memories/ or notes/ (T-12).
    oneClick: false,
    allowToChangeInstallationDirectory: true,
    allowElevation: false,
    perMachine: false,
    // LZMA archives are extracted into $PLUGINSDIR\7z-out and then CopyFiles'd into the
    // install dir — a silent second pass over every file that leaves the progress bar
    // parked (T-47). zip extracts straight into $INSTDIR: one write, visible progress.
    // The archive is larger; install time is what this build optimises for.
    useZip: true,
    // Differential packaging forces a 7z payload even when NSIS uses its ZIP extractor.
    differentialPackage: false,
    include: 'scripts/nsis/fork-installer.nsh'
  },

  portable: {
    // Embed the files directly so the portable target cannot reuse the setup ZIP as a 7z archive.
    useZip: true,
    artifactName: `${artifactNamePascal}-\${version}-\${os}-\${arch}-portable.\${ext}`
  }
}
