#!/bin/bash
# Build the GBA-only mGBA libretro port as a static library.
set -euo pipefail
rev=d93e4449b8b2ed334e70bd1eb629d3a4484851cb
mkdir -p "$1"
cd "$1"
if [ ! -f engine.tgz ]; then
  curl -fLsS --retry 3 "https://codeload.github.com/mgba-emu/mgba/tar.gz/$rev" -o engine.tgz
fi
echo "8efbb1431bac49ff13217f69f39d9bb847be35e36ab0aa60278f4d91212a1013  engine.tgz" | shasum -a 256 -c -
mkdir -p mg
tar -xzf engine.tgz --strip-components=1 -C mg
sed -i.bak 's/_libretro SHARED /_libretro STATIC /;s/DEPLOYMENT_TARGET "10.6"/DEPLOYMENT_TARGET "16.0"/;s/if(APPLE OR CMAKE_C_COMPILER_ID STREQUAL "GNU" AND BUILD_LTO)/if(BUILD_LTO)/' mg/CMakeLists.txt
# The GBA can switch to 8x its initial sample rate. Drain each frame
# at its actual rate so no old samples spill into a later batch.
sed -i.bak 's/internalAudioBufferSize = audioSamplesPerFrame \* 2;/internalAudioBufferSize = audioSamplesPerFrame * 16;/;s/samplesToRead = (size_t)(audioSamplesPerFrameAvg);/samplesToRead = (size_t)samplesAvail;/' mg/src/platform/libretro/libretro.c
shift
cmake -S mg -B out -DCMAKE_BUILD_TYPE=Release -DBUILD_LTO=OFF -DBUILD_LIBRETRO=ON -DM_CORE_GB=OFF \
  -DBUILD_QT=OFF -DBUILD_SDL=OFF -DBUILD_GL=OFF -DBUILD_GLES2=OFF -DBUILD_GLES3=OFF \
  -DBUILD_STATIC=ON -DBUILD_SHARED=OFF -DDISABLE_DEPS=ON -DCMAKE_POLICY_VERSION_MINIMUM=3.5 "$@"
cmake --build out --target mgba_libretro -j 4
