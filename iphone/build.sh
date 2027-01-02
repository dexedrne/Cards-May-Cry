#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
bash prepare.sh
xcodebuild -project CardsMayCry.xcodeproj -target CardsMayCry -configuration Release \
  -sdk iphoneos CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO SYMROOT="$PWD/build/Products" build
cd build
app=Products/Release-iphoneos/CardsMayCry.app
plutil -lint "$app/Info.plist"
python3 - "$app/Info.plist" <<'PYTHON'
import plistlib, sys
with open(sys.argv[1], "rb") as stream:
    info = plistlib.load(stream)
assert set(info["UISupportedInterfaceOrientations"]) == {
    "UIInterfaceOrientation" + name for name in ("Portrait", "PortraitUpsideDown", "LandscapeLeft", "LandscapeRight")
}
assert not info.get("UIRequiresFullScreen")
assert info["UIApplicationSceneManifest"]["UIApplicationSupportsMultipleScenes"] is False
PYTHON
cmp "$app/Roxas.bps" ../Roxas.bps
cmp "$app/roxas.sha256" ../roxas.sha256
cmp "$app/Twilight.png" ../../art/Twilight.png
cmp "$app/RoxasTitle.png" ../../art/RoxasTitle.png
cmp "$app/RoxasHP.png" ../../art/RoxasHP.png
cmp "$app/Faceplate.jpg" ../../art/Faceplate.jpg
cmp "$app/Logo.png" ../../art/Logo.png
cmp "$app/Action.bps" ../Action.bps
cmp "$app/UpgradeBuild38.bps" ../UpgradeBuild38.bps
cmp "$app/Upgrade12.bps" ../Upgrade12.bps
cmp "$app/Upgrade13.bps" ../Upgrade13.bps
cmp "$app/Upgrade11.bps" ../Upgrade11.bps
cmp "$app/Upgrade10.bps" ../Upgrade10.bps
cmp "$app/Upgrade09.bps" ../Upgrade09.bps
cmp "$app/Upgrade08.bps" ../Upgrade08.bps
cmp "$app/Upgrade07.bps" ../Upgrade07.bps
cmp "$app/Upgrade06.bps" ../Upgrade06.bps
cmp "$app/Upgrade05.bps" ../Upgrade05.bps
cmp "$app/Upgrade04.bps" ../Upgrade04.bps
cmp "$app/target.sha256" ../target.sha256
xcrun lipo "$app/CardsMayCry" -verify_arch arm64
# Xcode can leave old resources in an incremental build.
for file in "$app"/{RoxasFloat.png,RoxasHit*.pcm,*.gba,*.srm,*.sav,*.mobileprovision}; do
  if [[ -e "$file" ]]; then echo "Found a private file in the public app. Clean the build folder." >&2; exit 1; fi
done
stage=$(mktemp -d)
trap 'rm -r "$stage"' EXIT
mkdir "$stage/Payload"
cp -R "$app" "$stage/Payload/"
xcrun strip -S "$stage/Payload/CardsMayCry.app/CardsMayCry"
out="$PWD/Cards-May-Cry.ipa"
rm -f "$out"
(cd "$stage" && zip -qr "$out" Payload)
