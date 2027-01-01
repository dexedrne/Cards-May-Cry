#!/usr/bin/env bash
set -euo pipefail
: "${KHCOM_DIR:?Set KHCOM_DIR to a configured khcom checkout}"
KHCOM_DIR="$(cd "$KHCOM_DIR" && pwd)"
export KHCOM_DIR
cd "$(dirname "$0")/.."
(cd "$KHCOM_DIR" && tools/build.sh --version us -- "$@")
rom="$KHCOM_DIR/build/us/com_us.gba"
cmp "$KHCOM_DIR/roms/B8CE.gba" "$rom"
node action/build.js "$rom"
node action/test.js "$rom"
