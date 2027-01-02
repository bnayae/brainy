#!/bin/sh
# Brings the browser that the tests play in, and Mesa, which draws the 3D on a computer without a graphics chip: it does
# the same three times sooner than what comes with the browser (docs/check-once.md).
#
#   browser.sh         What the first job of the round brought is installed from ~/browser-packages, with no network.
#                      Whatever is missing there comes from its official place, as it does when there is nothing at all.
#   browser.sh fetch   For that first job: installs, and leaves the packages there for the other computers.
#
# A download that stalls says nothing and once took a whole job with it, so each try has an end, and the next one begins
# again. What installs for the system runs on as root after its try has ended, and holds the lock that the next one needs,
# so it is stopped too.
set -eu
STORE="$HOME/browser-packages"
browser() { timeout --kill-after=10 300 npx -w @brainy/web playwright install "$@" --only-shell chromium; }
# `set -e` doesn't hold inside an `if`, so each step says by itself that it failed. Without a drawer nothing may go on: the
# browser then draws nothing, and every test waits until its time is over.
drawer() {
  drawer="$(ls /usr/share/vulkan/icd.d/lvp_icd*.json)" || return 1
  echo "VK_DRIVER_FILES=$drawer" >>"${GITHUB_ENV:-/dev/null}"
  echo "The 3D is drawn by Mesa: $drawer"
}
mesa() {
  timeout --kill-after=10 180 sudo apt-get install -y -qq --no-install-recommends mesa-vulkan-drivers libvulkan1 >/dev/null || return 1
  drawer
}
stored() {
  ls "$STORE"/*.deb >/dev/null 2>&1 || return 1
  # apt and not dpkg: some of them take the place of an older one that others here need, and apt knows in which order.
  # They also go where apt keeps what it downloaded. Without that it brings the same version from the network all the same,
  # and on a computer with a slow one that took six minutes and not fifteen seconds.
  sudo cp "$STORE"/*.deb /var/cache/apt/archives/
  timeout --kill-after=10 180 sudo apt-get install -y -qq --no-download --no-install-recommends "$STORE"/*.deb >/dev/null || return 1
  browser && drawer
}
if [ "${1:-}" = fetch ]; then
  echo 'APT::Keep-Downloaded-Packages "true";' | sudo tee /etc/apt/apt.conf.d/99-keep >/dev/null
elif stored; then
  exit 0
fi
mend() {
  sudo pkill -x apt-get || true
  sleep 5
  sudo dpkg --configure -a || true
  sudo apt-get install -f -y -qq >/dev/null || true
}
for try in 1 2 3; do
  if browser --with-deps && mesa; then
    if [ "${1:-}" = fetch ]; then
      mkdir -p "$STORE"
      cp /var/cache/apt/archives/*.deb "$STORE"
    fi
    exit 0
  fi
  echo "The browser didn't come, try $try."
  mend
done
exit 1
