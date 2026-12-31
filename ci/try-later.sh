#!/usr/bin/env bash
# Installs the app from its bundle on an Android phone that runs inside this computer, as Google Play would, and checks
# that what isn't in the install comes when it is asked for. Needs ANDROID_HOME, a debug bundle and a running emulator.
set -euo pipefail
cd "$(dirname "$0")/.."
AAB=apps/android/android/app/build/outputs/bundle/debug/app-debug.aab
DIR="$(mktemp -d "${RUNNER_TEMP:-/tmp}/later.XXXXXX")"
# Google's own tool for bundles, Apache 2.0.
curl -fsSL -o "$DIR/bundletool.jar" https://github.com/google/bundletool/releases/download/1.18.3/bundletool-all-1.18.3.jar
echo "a099cfa1543f55593bc2ed16a70a7c67fe54b1747bb7301f37fdfd6d91028e29  $DIR/bundletool.jar" | sha256sum -c -
bundletool() { java -jar "$DIR/bundletool.jar" "$@"; }
# --local-testing: the parts lie on the phone, and the library brings them from there and not from Google Play.
bundletool build-apks --bundle "$AAB" --output "$DIR/app.apks" --local-testing --connected-device
bundletool install-apks --apks "$DIR/app.apks"
# When the app closes or stops answering, the reason is only in the phone's own diary.
why() {
  local code=$? adb="timeout 20 $ANDROID_HOME/platform-tools/adb"
  [ "$code" = 0 ] && return
  echo "::group::What the phone says"
  # The phone itself may have stopped, and then only what started it knows.
  $adb devices || true
  # Whether the computer ran out of memory, or the phone fell by itself.
  pgrep -af qemu | cut -c1-120 || true
  free -m || true
  sudo dmesg 2>/dev/null | grep -iE "oom|killed|segfault|trap" | tail -20 || true
  tail -60 "${RUNNER_TEMP:-/tmp}/phone.log" || true
  $adb logcat -d -b crash | tail -120 || true
  $adb logcat -d -b main,system |
    grep -iE "fatal|crash|died|killed|killing|lowmemory|not responding|render process|gpu process|splitcompat|ActivityManager.*byebored|chromium.*(error|console)" |
    tail -120 || true
  $adb shell dumpsys meminfo com.eshet.byebored | head -40 || true
  echo "::endgroup::"
}
trap why EXIT
# On a good day it takes two minutes.
timeout 360 node ci/try-later.mjs
