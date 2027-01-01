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

# An app for children asks for the internet, and for what Google's library needs to bring the rest of the game
# (Play Asset Delivery and the androidx.work inside it; docs/release.md). None of these asks the player anything. The
# microphone is only for whoever presses it in the search of the menu (specs/2026-12-31-0821-sign-menu.md), and one switch
# takes it out. No location, no advertising id, no phone details: whatever else appears here stops the build.
VOICE="${VOICE:-$(sed -n 's/^byebored.voice=//p' "$(dirname "$0")/../apps/android/android/gradle.properties")}"
mic=""
[ "$VOICE" != on ] || mic="android.permission.RECORD_AUDIO "
allowed="android.permission.ACCESS_NETWORK_STATE android.permission.FOREGROUND_SERVICE \
android.permission.FOREGROUND_SERVICE_DATA_SYNC android.permission.INTERNET \
android.permission.RECEIVE_BOOT_COMPLETED ${mic}android.permission.WAKE_LOCK "
perms="$(sed -n "s/^uses-permission: name='\([^']*\)'.*/\1/p" <<<"$badging" | grep -v '^com.eshet.byebored\.' | LC_ALL=C sort | tr '\n' ' ')"
check "permissions" "$perms" "$allowed"

# Tied to the fonts of Google Play services, the app is closed by Android whenever those start over (AndroidManifest.xml).
manifest="$("$BT/aapt2" dump xmltree --file AndroidManifest.xml "$APK")"
if grep -q EmojiCompatInitializer <<<"$manifest"; then bad "the app asks Play services for a font"; else ok "the app asks Play services for no font"; fi

# Google Play doesn't accept an app for children that only shows a website, so the games must be inside.
files="$(unzip -l "$APK")"
if grep -q 'assets/public/index.html' <<<"$files"; then ok "the games are inside the app"; else bad "the games are not inside the app"; fi
if unzip -p "$APK" assets/capacitor.config.json | grep -q '"server"'; then bad "the app loads a website"; else ok "the app loads no website"; fi

# The bundle: every file is in the install or in the part that brings it, and nowhere twice.
if [ -n "$AAB" ]; then
  inside="$(unzip -l "$AAB")"
  problem="$(unzip -p "$AAB" base/assets/public/in-parts.json | jq -r 'to_entries[] | .key as $p | .value[] | "\($p) \(.)"' |
    while read -r part file; do
      grep -q " $part/assets/$file\$" <<<"$inside" || echo "$file isn't in $part"
      ! grep -q " base/assets/public/$file\$" <<<"$inside" || echo "$file is in the install too"
    done)"
  if [ -z "$problem" ]; then ok "what comes later is in its parts"; else bad "$problem"; fi
  # In kilobytes as they are packed, which is what a phone downloads, or a little more.
  size="$(unzip -v "$AAB" | awk '$8 ~ /^base\// { all += $3 } END { print int(all / 1000) }')"
  most="$(jq .install "$(dirname "$0")/../budgets.json")"
  if [ "$size" -le "$most" ]; then ok "the install: $size of $most KB"; else bad "the install is $size KB, and $most KB is the most"; fi
fi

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
