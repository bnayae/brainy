#!/usr/bin/env bash
# Opens the very build that goes to Google Play, shrunk and signed, on an Android phone that runs inside this computer.
# It passes only when the player stands in the square. Needs ANDROID_HOME, a running phone (ci/start-phone.sh), a release
# bundle, and the key it was signed with in KEY (a folder of ci/setup/upload-key.sh).
set -euo pipefail
cd "$(dirname "$0")/.."
AAB="${1:-apps/android/android/app/build/outputs/bundle/release/app-release.aab}"
APP=com.eshet.byebored
ADB="$ANDROID_HOME/platform-tools/adb"
DIR="$(mktemp -d "${RUNNER_TEMP:-/tmp}/release.XXXXXX")"
mkdir -p apps/web/shots
# Google's own tool for bundles, Apache 2.0.
curl -fsSL -o "$DIR/bundletool.jar" https://github.com/google/bundletool/releases/download/1.18.3/bundletool-all-1.18.3.jar
echo "a099cfa1543f55593bc2ed16a70a7c67fe54b1747bb7301f37fdfd6d91028e29  $DIR/bundletool.jar" | sha256sum -c -
value() { grep "^$1=" "$KEY/signing.properties" | cut -d= -f2-; }
printf '%s' "$(value storePassword)" >"$DIR/store"
printf '%s' "$(value keyPassword)" >"$DIR/key"
java -jar "$DIR/bundletool.jar" build-apks --bundle "$AAB" --output "$DIR/app.apks" --local-testing --connected-device \
  --ks "$KEY/upload.p12" --ks-pass "file:$DIR/store" --ks-key-alias "$(value keyAlias)" --key-pass "file:$DIR/key"
rm -f "$DIR/store" "$DIR/key"
java -jar "$DIR/bundletool.jar" install-apks --apks "$DIR/app.apks"
"$ADB" shell getprop ro.build.version.release
"$ADB" shell dumpsys package com.google.android.webview | grep -m1 versionName || true
"$ADB" logcat -c || true
"$ADB" shell am start -W -n "$APP/.MainActivity"

why() {
  echo "::group::What the phone says"
  "$ADB" exec-out screencap -p >"apps/web/shots/release-failed.png" || true
  "$ADB" logcat -d -b crash | tail -150 || true
  "$ADB" logcat -d -b main,system | grep -iE "fatal|AndroidRuntime|crash|died|killed|lowmemory|not responding|render process|byebored|Capacitor|chromium" | tail -150 || true
  echo "::endgroup::"
  echo "::error::$1"
  exit 1
}
# The page tells its words to whoever reads the screen aloud, also in a build that can't be looked into.
for i in $(seq 60); do
  [ -n "$("$ADB" shell pidof "$APP" | tr -d '\r')" ] || why "The app closed by itself"
  "$ADB" shell uiautomator dump /sdcard/seen.xml >/dev/null 2>&1 || true
  if "$ADB" shell cat /sdcard/seen.xml 2>/dev/null | grep -q "כיכר המזרקה"; then
    # It still stands a little later.
    sleep 10
    [ -n "$("$ADB" shell pidof "$APP" | tr -d '\r')" ] || why "The app closed in the square"
    [ "$("$ADB" logcat -d -b crash | grep -c "$APP")" = 0 ] || why "Something in the app fell"
    "$ADB" exec-out screencap -p >"apps/web/shots/release.png"
    echo "PASS  the release build opens in the square, after $i looks"
    exit 0
  fi
  sleep 3
done
why "The square never came"
