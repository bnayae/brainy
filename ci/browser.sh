#!/bin/sh
# Brings the browser that the tests play in. A download that stalls says nothing and once took a whole job with it, so each
# try has an end, and the next one begins again. What installs for the system runs on as root after its try has ended, and
# holds the lock that the next one needs, so it is stopped too.
set -eu
for try in 1 2 3; do
  if timeout --kill-after=10 300 npx -w @brainy/web playwright install --with-deps chromium; then exit 0; fi
  echo "The browser didn't come, try $try."
  sudo pkill -x apt-get || true
  sleep 5
  sudo dpkg --configure -a || true
done
exit 1
