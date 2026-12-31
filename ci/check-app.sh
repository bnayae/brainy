#!/usr/bin/env bash
# Checks a built app against the promises brainy makes. Usage: ci/check-app.sh <apk> [expected version code] [upload key SHA-1] [bundle]
set -euo pipefail
APK="$1"; WANT_CODE="${2:-}"; WANT_SHA1="${3:-}"; AAB="${4:-}"
BT="$(find "$ANDROID_HOME/build-tools" -mindepth 1 -maxdepth 1 -type d | sort -V | tail -1)"
fail=0
ok() { echo "PASS  $1"; }
bad() { echo "::error::$1"; fail=1; }
check() { if [ "$2" = "$3" ]; then ok "$1: $2"; else bad "$1 is '$2', expected '$3'"; fi; }

badging="$("$BT/aapt2" dump badging "$APK")"
field() { sed -n "s/.*$1='\([^']*\)'.*/\1/p" <<<"$badging" | head -1; }
check "package" "$(field 'package: name')" "com.eshet.byebored"
[ -z "$WANT_CODE" ] || check "version code" "$(field versionCode)" "$WANT_CODE"

# An app for children asks for nothing but the internet, and the microphone for whoever presses it in the search of the
# menu (specs/2026-12-31-0821-sign-menu.md): no location, no advertising id, no phone details.
perms="$(sed -n "s/^uses-permission: name='\([^']*\)'.*/\1/p" <<<"$badging" | grep -v '^com.eshet.byebored\.' | sort | tr '\n' ' ')"
VOICE="${VOICE:-$(sed -n 's/^byebored.voice=//p' "$(dirname "$0")/../apps/android/android/gradle.properties")}"
want="android.permission.INTERNET "
[ "$VOICE" != on ] || want+="android.permission.RECORD_AUDIO "
check "permissions" "$perms" "$want"

# Google Play doesn't accept an app for children that only shows a website, so the games must be inside.
files="$(unzip -l "$APK")"
if grep -q 'assets/public/index.html' <<<"$files"; then ok "the games are inside the app"; else bad "the games are not inside the app"; fi
if unzip -p "$APK" assets/capacitor.config.json | grep -q '"server"'; then bad "the app loads a website"; else ok "the app loads no website"; fi

if [ -n "$WANT_SHA1" ]; then
  sha1="$("$BT/apksigner" verify --print-certs "$APK" | sed -n 's/.*SHA-1 digest: //p' | head -1 | tr a-f A-F | sed 's/../&:/g;s/:$//')"
  check "signed with the upload key" "$sha1" "$WANT_SHA1"
  if [ -n "$AAB" ]; then
    sha1="$(keytool -printcert -jarfile "$AAB" 2>/dev/null | sed -n 's/.*SHA1: //p' | head -1)"
    check "the bundle is signed with the upload key" "$sha1" "$WANT_SHA1"
    echo "INFO  bundle size: $(du -h "$AAB" | cut -f1)"
  fi
fi
exit "$fail"
