#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p Vendor build
cat Patch.swift Input.swift Layout.swift test.swift > build/Check.swift
swift build/Check.swift
export SDKROOT="$(xcrun --sdk iphoneos --show-sdk-path)"
bash core.sh build -DCMAKE_SYSTEM_NAME=iOS -DCMAKE_OSX_SYSROOT="$SDKROOT" \
  -DCMAKE_OSX_ARCHITECTURES=arm64 -DCMAKE_OSX_DEPLOYMENT_TARGET=16.0 \
  -DCMAKE_TRY_COMPILE_TARGET_TYPE=EXECUTABLE
unset SDKROOT
cp build/out/mgba_libretro.a build/mg/src/platform/libretro/libretro.h Vendor/
{
  cat ../LICENSE ../UPSTREAM-CREDITS.txt
  echo "mGBA · https://github.com/mgba-emu/mgba/tree/d93e4449b8b2ed334e70bd1eb629d3a4484851cb"
  echo "Built as a static library. Build changes at https://github.com/dexedrne/Cards-May-Cry/blob/main/iphone/core.sh"
  cat build/mg/LICENSE
  head -21 Vendor/libretro.h
} > Vendor/Notices.txt
assets=Vendor/Assets.xcassets
mkdir -p "$assets/AppIcon.appiconset"
echo '{"info":{"author":"xcode","version":1}}' > "$assets/Contents.json"
echo '{"images":[{"idiom":"universal","platform":"ios","size":"1024x1024","filename":"Icon.png"}],"info":{"author":"xcode","version":1}}' > "$assets/AppIcon.appiconset/Contents.json"
sips -z 1024 1024 ../art/AppIcon.png --out "$assets/AppIcon.appiconset/Icon.png"
xcodegen generate
