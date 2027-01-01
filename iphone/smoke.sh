#!/bin/bash
# Launch the import screen on an ephemeral simulator without supplying a game.
set -euo pipefail
cd "$(dirname "$0")"
device=$(xcrun simctl list devices available -j | python3 -c '
import json,sys
devices = json.load(sys.stdin)["devices"]
print(next(d["udid"] for key in sorted(devices,reverse=True) if ".iOS-" in key
           for d in devices[key] if d["name"].startswith("iPhone ")))')
xcrun simctl boot "$device"
trap 'xcrun simctl shutdown "$device"' EXIT
export SDKROOT="$(xcrun --sdk iphonesimulator --show-sdk-path)"
arch=$(uname -m)
mkdir -p build/simulator
cp build/engine.tgz build/simulator/
bash core.sh build/simulator -DCMAKE_SYSTEM_NAME=iOS -DCMAKE_OSX_SYSROOT="$SDKROOT" \
  -DCMAKE_OSX_ARCHITECTURES="$arch" -DCMAKE_OSX_DEPLOYMENT_TARGET=16.0
unset SDKROOT
xcodebuild -project CardsMayCry.xcodeproj -target CardsMayCry -configuration Release \
  -sdk iphonesimulator ARCHS="$arch" OTHER_LDFLAGS="$PWD/build/simulator/out/mgba_libretro.a" \
  SYMROOT="$PWD/build/Products" build
xcrun simctl bootstatus "$device"
xcrun simctl install "$device" build/Products/Release-iphonesimulator/CardsMayCry.app
app=com.dexedrne.CardsMayCry
xcrun simctl launch "$device" "$app"
sleep 5
xcrun simctl io "$device" screenshot build/Start.png
xcrun simctl terminate "$device" "$app"
