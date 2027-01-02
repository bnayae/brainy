#!/bin/bash
# Takes the review pages from our own public repository, each as it stands at one commit: the first round at the root, and the second at round-2.
set -euo pipefail
take() { # commit, folder
  rm -rf from; git init -q from; cd from
  git remote add origin https://github.com/bnayae/brainy.git
  git sparse-checkout set review/pronunciation
  git fetch -q --depth 1 --filter=blob:none origin "$1"
  git checkout -q FETCH_HEAD; cd ..
  mv from/review/pronunciation "$2"; rm -rf from "$2"/{table.sql,remove.sql,README.md,package.json,vercel.json}
}
rm -rf public
take 2821ccc6d98b3708895aff6a86183b48ea97859d public
take cc8eb4d7ac42450a6899f393d6400529f99dcf82 public/round-2
find public -type f | wc -l
