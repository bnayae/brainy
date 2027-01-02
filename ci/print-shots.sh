#!/bin/sh
# Only for a trial: pictures of a run go into its log, small, because that is what can be read from everywhere.
set -e
cd apps/web/shots
if [ -d film ]; then
  ffmpeg -loglevel error -y -framerate 15 -i film/%05d.jpg -vf scale=412:892:flags=lanczos -c:v libx264 -preset slow -crf 21 -pix_fmt yuv420p -movflags +faststart film.mp4
  rm -r film
  echo "FILE film.mp4"
  base64 -w 4000 film.mp4 | sed 's/^/DATA /'
fi
find . -name '*another*' -o -name '*13-globe*' -o -name '*help-*' -o -name '*16-hint*' -o -name '*math-3*' -o -name '*54-bell*' -o -name '*57-door*' | sort | while read -r f; do
  ffmpeg -loglevel error -y -i "$f" -vf "scale='min(720,iw)':-2" -q:v 6 /tmp/one.jpg </dev/null
  echo "FILE $(echo "$f" | tr -c 'a-zA-Z0-9.\n' -)"
  base64 -w 4000 /tmp/one.jpg | sed 's/^/DATA /'
done
echo "FILE end"
cd ../test-results 2>/dev/null && find . -name error-context.md -exec head -60 {} + || true
