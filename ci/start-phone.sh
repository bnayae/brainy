#!/usr/bin/env bash
# Starts an Android phone inside a GitHub computer, and waits until it is awake.
set -euo pipefail
IMAGE="system-images;android-${ANDROID:-35};google_apis;x86_64"
LOG="${RUNNER_TEMP:-/tmp}/phone.log"
# The tool that makes the phone and the one that starts it look for it in different places unless they are told.
export ANDROID_AVD_HOME="$HOME/.android/avd"
mkdir -p "$ANDROID_AVD_HOME"
SDK="$ANDROID_HOME/cmdline-tools/latest/bin"
# Without this the phone runs without the speed of the real processor, and is far too slow.
echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm.rules
sudo udevadm control --reload-rules
sudo udevadm trigger --name-match=kvm
"$SDK/sdkmanager" --install emulator platform-tools "$IMAGE" >/dev/null
echo no | "$SDK/avdmanager" create avd --force --name phone --package "$IMAGE" --device pixel_6
# A newer Android fills more of its own storage, and then there is no room for the app and its parts.
sed -i '/^disk.dataPartition.size/d' "$ANDROID_AVD_HOME/phone.avd/config.ini"
echo "disk.dataPartition.size=10G" >>"$ANDROID_AVD_HOME/phone.avd/config.ini"
nohup "$ANDROID_HOME/emulator/emulator" -avd phone -no-window -no-audio -no-boot-anim -no-snapshot \
  ${EXTRA:-} -gpu swiftshader_indirect -memory "${MEMORY:-4096}" -cores 4 >"$LOG" 2>&1 &
PHONE=$!
ADB="$ANDROID_HOME/platform-tools/adb"
for _ in $(seq 150); do
  if [ "$("$ADB" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ]; then exit 0; fi
  kill -0 "$PHONE" 2>/dev/null || break
  sleep 2
done
tail -40 "$LOG"
echo "::error::The phone didn't wake up"
exit 1
