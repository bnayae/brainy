#!/usr/bin/env bash
# Opens the very build that goes to Google Play, shrunk and signed, on an Android phone that runs inside this computer.
# It passes only when the player stands in the square, and what isn't in the install came when it was asked for.
# Needs ANDROID_HOME, a running phone, a release bundle, and KEY: the folder with the key that signed it.
# With BEFORE, the bundle of an earlier version, it is installed and opened first, and then updated.
set -euo pipefail
cd "$(dirname "$0")/.."
AAB=apps/android/android/app/build/outputs/bundle/release/app-release.aab
APP=com.eshet.byebored
: "${KEY:?the folder of the key is missing}"
DIR="$(mktemp -d "${RUNNER_TEMP:-/tmp}/later.XXXXXX")"
# Google's own tool for bundles, Apache 2.0.
curl -fsSL -o "$DIR/bundletool.jar" https://github.com/google/bundletool/releases/download/1.18.3/bundletool-all-1.18.3.jar
echo "a099cfa1543f55593bc2ed16a70a7c67fe54b1747bb7301f37fdfd6d91028e29  $DIR/bundletool.jar" | sha256sum -c -
bundletool() { java -jar "$DIR/bundletool.jar" "$@"; }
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
adb() { timeout 120 "$ANDROID_HOME/platform-tools/adb" "$@"; }
value() { grep "^$1=" "$KEY/signing.properties" | cut -d= -f2-; }
install() {
  printf '%s' "$(value storePassword)" >"$DIR/password"
  # --local-testing: the parts lie on the phone, and the library brings them from there and not from Google Play.
  bundletool build-apks --bundle "$1" --output "$DIR/app.apks" --overwrite --local-testing --connected-device \
    --ks "$KEY/upload.p12" --ks-key-alias "$(value keyAlias)" --ks-pass "file:$DIR/password" --key-pass "file:$DIR/password"
  rm -f "$DIR/password"
  bundletool install-apks --apks "$DIR/app.apks"
}
# An app that falls at its start does so within a moment.
opens() {
  adb shell am start -W -n "$APP/.MainActivity"
  sleep "$1"
  if [ -z "$(adb shell pidof "$APP" | tr -d '\r')" ]; then
    echo "::error::The app closed by itself when it was opened"
    exit 1
  fi
}
if [ -n "${BEFORE:-}" ]; then
  install "$BEFORE"
  opens 30
  adb shell am force-stop "$APP"
  echo "PASS  the version before is installed and opens"
fi
install "$AAB"
adb logcat -c || true
opens 8
# It is closed and opened once more, as anyone does. On a phone that has just been made, the first time may come before its
# storage is open to the app, and then the library doesn't find where the parts lie.
adb shell am force-stop "$APP"
# On a good day it takes five minutes, and on a slow one nine. It has more pictures to open with every version.
if ! timeout 840 node ci/try-later.mjs; then
  # On a phone that has just been made, Play services may start over by themselves. Android then closes everyone who was
  # given something by them, such as the web view of any app. Only for that reason one looks once more.
  adb logcat -d -b main,system | grep -E "Killing [0-9]+:$APP/.*com\.google\.android\.gms/.* in dying proc" || exit 1
  echo "Play services started over and took the app with them. Once more."
  adb logcat -c || true
  timeout 840 node ci/try-later.mjs
fi
# The phone shows our icon for it, and not the one that Android gives to whoever has none.
adb shell am start -a android.settings.APPLICATION_DETAILS_SETTINGS -d "package:$APP" || true
for i in 1 2 3 4 5 6; do
  sleep 5
  if adb exec-out screencap | python3 ci/icon.py >"$DIR/icon.txt"; then
    cat "$DIR/icon.txt"
    echo "PASS  the phone shows our own icon"
    break
  fi
  [ "$i" -lt 6 ] || { cat "$DIR/icon.txt"; echo "::error::Our icon isn't seen in the settings of the phone"; exit 1; }
done
# Nothing in the app fell on the way, also where nobody noticed.
if adb logcat -d -b crash | grep -q "$APP"; then
  echo "::error::Something in the app fell"
  exit 1
fi
