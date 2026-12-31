#!/usr/bin/env bash
# Starts an Android phone inside a GitHub computer, and waits until it is awake.
set -euo pipefail
IMAGE="system-images;android-35;google_apis;x86_64"
SDK="$ANDROID_HOME/cmdline-tools/latest/bin"
# Without this the phone runs without the speed of the real processor, and is far too slow.
echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm.rules
sudo udevadm control --reload-rules
sudo udevadm trigger --name-match=kvm
"$SDK/sdkmanager" --install emulator platform-tools "$IMAGE" >/dev/null
echo no | "$SDK/avdmanager" create avd --force --name phone --package "$IMAGE" --device pixel_6
nohup "$ANDROID_HOME/emulator/emulator" -avd phone -no-window -no-audio -no-boot-anim -no-snapshot \
  -gpu swiftshader_indirect -memory 4096 -cores 4 >"${RUNNER_TEMP:-/tmp}/phone.log" 2>&1 &
ADB="$ANDROID_HOME/platform-tools/adb"
timeout 120 "$ADB" wait-for-device
for _ in $(seq 120); do
  [ "$("$ADB" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && exit 0
  sleep 2
done
echo "::error::The phone didn't wake up"
exit 1
