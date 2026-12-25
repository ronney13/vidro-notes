#!/usr/bin/env bash
# Builds the Linux packages (AppImage, deb, rpm, pacman) inside WSL.
# Usage (from Windows PowerShell):
#   wsl -d LuzBuild -- bash "/mnt/c/.../vidro-notes/scripts/build-linux-wsl.sh"
set -euo pipefail

SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BUILD_DIR="${HOME}/vidro-build"
NODE_DIR="${HOME}/.local/node"

echo "==> Preparing Node.js (Linux) in ${NODE_DIR}"
if ! "${NODE_DIR}/bin/node" --version >/dev/null 2>&1; then
  mkdir -p "${HOME}/.local"
  cd /tmp
  curl -fsSLO https://nodejs.org/dist/latest-v22.x/SHASUMS256.txt
  NODE_FILE="$(grep 'linux-x64.tar.xz' SHASUMS256.txt | awk '{print $2}')"
  curl -fsSLO "https://nodejs.org/dist/latest-v22.x/${NODE_FILE}"
  tar -xJf "${NODE_FILE}" -C "${HOME}/.local"
  mv "${HOME}/.local/${NODE_FILE%.tar.xz}" "${NODE_DIR}"
  rm -f "${NODE_FILE}" SHASUMS256.txt
fi
export PATH="${NODE_DIR}/bin:${PATH}"
echo "    node $(node --version) / npm $(npm --version)"

echo "==> Copying project to ${BUILD_DIR}"
rm -rf "${BUILD_DIR}"
mkdir -p "${BUILD_DIR}"
cd "${SRC_DIR}"
tar -cf - --exclude node_modules --exclude dist --exclude .git . | tar -xf - -C "${BUILD_DIR}"

cd "${BUILD_DIR}"
echo "==> Installing dependencies"
npm install --ignore-scripts --no-audit --no-fund
node scripts/fix-stdout-update.mjs

echo "==> Building Linux targets"
mkdir -p dist
STATUS=0
# AppImage goes last: it is the auto-updatable format, and the final
# latest-linux.yml must describe the AppImage, not another package.
for target in deb rpm pacman AppImage; do
  echo "--- ${target}"
  if npx electron-builder --linux "${target}"; then
    echo "    ${target} ok"
  else
    echo "    ${target} failed (continuing)"
    STATUS=1
  fi
done

echo "==> Copying artifacts back to ${SRC_DIR}/dist"
mkdir -p "${SRC_DIR}/dist"
cp -f dist/*.deb dist/*.rpm dist/*.pacman dist/*.pkg.tar.zst dist/latest-linux.yml "${SRC_DIR}/dist/" 2>/dev/null || true
# The updater metadata uses the GitHub-safe name: "Vidro Notes" -> "Vidro-Notes".
APPIMAGE="$(ls dist/*.AppImage 2>/dev/null | head -1)"
if [ -n "${APPIMAGE}" ]; then
  cp -f "${APPIMAGE}" "${SRC_DIR}/dist/$(basename "${APPIMAGE}" | tr ' ' '-')"
fi
ls -lh "${SRC_DIR}/dist" | grep -Ei 'appimage|\.deb|\.rpm|\.pacman|pkg\.tar|latest-linux' || true
exit "${STATUS}"
