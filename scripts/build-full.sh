#!/usr/bin/env bash
# Full sealed Linux build: bundled Python/uv runtime + .deb/.rpm packages.
# Program files install under /opt/kouri-harness; user data stays in HERMES_HOME.
set -euo pipefail

ROOT=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
APP="$ROOT/apps/desktop"
OUTPUT="$APP/release-full"
export HERMES_DESKTOP_VARIANT=bundled
export HERMES_BUNDLE_TOOLS=python,uv
export HERMES_DESKTOP_LOCAL_ROOT="$ROOT"
export HERMES_PYTHON="${HERMES_PYTHON:-$ROOT/.venv/bin/python}"

if [[ $# -gt 1 || ( $# -eq 1 && "$1" != "--rebuild-payload" ) ]]; then
  echo "Usage: $0 [--rebuild-payload]" >&2
  exit 2
fi
if [[ $(uname -s) != Linux ]]; then
  echo "[FAIL] This build script requires Linux." >&2
  exit 1
fi
for command in node pnpm flock; do
  if ! command -v "$command" >/dev/null 2>&1; then
    echo "[FAIL] $command is required but was not found on PATH." >&2
    exit 1
  fi
done
if [[ ! -x "$HERMES_PYTHON" ]]; then
  echo "[FAIL] The build interpreter is unavailable: $HERMES_PYTHON" >&2
  echo "Set HERMES_PYTHON to a prepared Python interpreter." >&2
  exit 1
fi
if [[ ! -f "$APP/node_modules/electron-builder/cli.js" ]]; then
  echo "[FAIL] Desktop dependencies are missing; run pnpm install --frozen-lockfile at the repository root." >&2
  exit 1
fi
if [[ ! -x "$ROOT/vendor/sandctl/sandctl" ]]; then
  echo "[FAIL] The Linux sandctl launcher is missing: $ROOT/vendor/sandctl/sandctl" >&2
  echo "Build it from the sandctl source checkout; build.sh prepares it automatically." >&2
  exit 1
fi
node_major=$(node -p "process.versions.node.split('.')[0]")
if [[ ! "$node_major" =~ ^[0-9]+$ ]] || (( node_major < 26 )); then
  echo "[FAIL] Node.js 26 or newer is required; run pnpm install --frozen-lockfile with a supported Node.js version." >&2
  exit 1
fi

case $(uname -m) in
  x86_64) arch=x64 ;;
  aarch64|arm64) arch=arm64 ;;
  i?86) arch=ia32 ;;
  armv7l) arch=armv7l ;;
  *) echo "[FAIL] Unsupported Linux architecture: $(uname -m)" >&2; exit 1 ;;
esac

mkdir -p "$ROOT/.build"
# Share the Windows entry's lock name so concurrent full builds cannot mix payloads.
exec 9>"$ROOT/.build/.desktop-build.lock"
flock 9
cd -- "$APP"

node scripts/build-fork-inputs.mjs "$@"
mkdir -p "$OUTPUT"
rm -f -- "$OUTPUT"/*.deb "$OUTPUT"/*.rpm
pnpm run builder:fork --linux deb rpm --"$arch" --publish never "-c.directories.output=$OUTPUT"

shopt -s nullglob
for format in deb rpm; do
  artifacts=("$OUTPUT"/*."$format")
  if [[ ${#artifacts[@]} -eq 0 ]]; then
    echo "[FAIL] electron-builder did not produce a .$format package in $OUTPUT." >&2
    exit 1
  fi
done
echo "Linux full packages are ready in $OUTPUT"
