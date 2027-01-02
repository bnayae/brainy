#!/bin/sh
# Brings the browser that the tests play in, and Mesa, which draws the 3D on a computer without a graphics chip: it does
# the same three times sooner than what comes with the browser (docs/check-once.md). A download that stalls says nothing
# and once took a whole job with it, so each try has an end, and the next one begins again. What installs for the system
# runs on as root after its try has ended, and holds the lock that the next one needs, so it is stopped too.
set -eu
# `set -e` doesn't hold inside an `if`, so each step says by itself that it failed. Without a drawer nothing may go on: the
# browser then draws nothing, and every test waits until its time is over.
mesa() {
  timeout --kill-after=10 180 sudo apt-get install -y -qq --no-install-recommends mesa-vulkan-drivers libvulkan1 >/dev/null || return 1
  drawer="$(ls /usr/share/vulkan/icd.d/lvp_icd*.json)" || return 1
  echo "VK_DRIVER_FILES=$drawer" >>"${GITHUB_ENV:-/dev/null}"
  echo "The 3D is drawn by Mesa: $drawer"
}
for try in 1 2 3; do
  if timeout --kill-after=10 300 npx -w @brainy/web playwright install --with-deps --only-shell chromium && mesa; then exit 0; fi
  echo "The browser didn't come, try $try."
  sudo pkill -x apt-get || true
  sleep 5
  sudo dpkg --configure -a || true
done
exit 1
