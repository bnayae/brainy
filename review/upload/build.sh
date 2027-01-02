#!/bin/bash
# Takes the review page, as it stands at one commit, from our own public repository.
set -euo pipefail
commit=${REVIEW_COMMIT:-2821ccc6d98b3708895aff6a86183b48ea97859d}
rm -rf from public
git init -q from
cd from
git remote add origin https://github.com/bnayae/brainy.git
git sparse-checkout set review/pronunciation
git fetch -q --depth 1 --filter=blob:none origin "$commit"
git checkout -q FETCH_HEAD
cd ..
mv from/review/pronunciation public
rm -rf from public/table.sql public/remove.sql public/README.md public/package.json public/vercel.json
find public -type f | wc -l
