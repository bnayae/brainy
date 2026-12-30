#!/usr/bin/env bash
# Makes brainy's upload key, once, on the owner's own computer, and stores it in GitHub as two secrets.
# The key and its password are never printed, never committed, and go nowhere but GitHub's secret store.
# Usage: upload-key.sh                      the owner's run: makes the key and stores it
#        upload-key.sh --only-make <folder> makes a key in a folder and stops there (CI uses it with a key it throws away)
set -euo pipefail
umask 077
REPO="bnayae/brainy"
stop() { printf '\nSTOPPED: %s\n' "$*" >&2; exit 1; }

make_key() {
  local dir="$1" pw tmp
  [ ! -e "$dir/upload.p12" ] || stop "there is already a key in $dir, and it was left as it is"
  mkdir -p "$dir"
  tmp="$(mktemp -d)"
  pw="$(openssl rand -hex 24)"
  printf 'storePassword=%s\nkeyAlias=upload\nkeyPassword=%s\n' "$pw" "$pw" > "$dir/signing.properties"
  # RSA, 2048 bits or more, is what Play asks for. The dates only have to outlive the app.
  openssl req -x509 -newkey rsa:4096 -sha256 -nodes -days 10950 -subj "/CN=brainy upload" \
    -keyout "$tmp/key.pem" -out "$tmp/cert.pem" 2>/dev/null
  # These settings give a file that both a Mac's openssl can write and Java can read.
  PW="$pw" openssl pkcs12 -export -name upload -inkey "$tmp/key.pem" -in "$tmp/cert.pem" -out "$dir/upload.p12" \
    -keypbe PBE-SHA1-3DES -certpbe PBE-SHA1-3DES -macalg sha1 -passout env:PW
  openssl x509 -in "$tmp/cert.pem" -noout -fingerprint -sha1 | sed 's/.*=//' > "$dir/upload-key-sha1.txt"
  rm -rf "$tmp"
}

if [ "${1:-}" = "--only-make" ]; then
  make_key "${2:?folder}"
  exit 0
fi

DIR="$HOME/.brainy-signing"
if [ -e "$DIR/upload.p12" ]; then echo "The key is already on this computer. Using it."; else make_key "$DIR"; fi
key() { base64 < "$DIR/upload.p12" | tr -d '\n'; }

if command -v gh >/dev/null && gh secret list -R "$REPO" >/dev/null 2>&1; then
  key | gh secret set ANDROID_KEYSTORE_B64 -R "$REPO"
  gh secret set ANDROID_SIGNING_PROPS -R "$REPO" < "$DIR/signing.properties"
else
  command -v pbcopy >/dev/null || stop "GitHub's own tool isn't signed in here, and this isn't a Mac"
  for name in ANDROID_KEYSTORE_B64 ANDROID_SIGNING_PROPS; do
    if [ "$name" = ANDROID_KEYSTORE_B64 ]; then key | pbcopy; else pbcopy < "$DIR/signing.properties"; fi
    open "https://github.com/$REPO/settings/secrets/actions/new"
    printf '\nGitHub is open in the browser.\n  Name:   %s\n  Secret: paste (Cmd+V)\nPress "Add secret", then come back here and press Enter. ' "$name"
    read -r _ < /dev/tty
  done
  printf '' | pbcopy
fi
printf '\nDONE. The key is in %s. Keep a copy of that folder somewhere safe.\nCopy this line to Claude (it is not a secret):\nUPLOAD_KEY_SHA1=%s\n' "$DIR" "$(cat "$DIR/upload-key-sha1.txt")"
