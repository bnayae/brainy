#!/usr/bin/env bash
# Builds the signed bundle for Play, and the same app as an APK so that it can be checked.
# The key comes in KEYSTORE_B64 and SIGNING_PROPS, lives in a private folder during the build, and is deleted right after.
set -euo pipefail
: "${KEYSTORE_B64:?the key is missing}" "${SIGNING_PROPS:?the key settings are missing}"
cd "$(dirname "$0")/../apps/android/android"
# What isn't needed at first leaves the install, and Google Play brings it later.
node ../split.mjs
DIR="$(mktemp -d "${RUNNER_TEMP:-/tmp}/signing.XXXXXX")"
trap 'rm -rf "$DIR"' EXIT
printf '%s' "$KEYSTORE_B64" | base64 -d > "$DIR/upload.p12"
{ printf '%s\n' "$SIGNING_PROPS"; echo "storeFile=$DIR/upload.p12"; } > "$DIR/signing.properties"
unset KEYSTORE_B64 SIGNING_PROPS
BRAINY_SIGNING_PROPS="$DIR/signing.properties" ./gradlew --no-daemon bundleRelease assembleRelease
