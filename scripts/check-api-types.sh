#!/bin/sh
# Warns when src/types/api.gen.ts no longer matches the backend's openapi.json on a branch:
#   scripts/check-api-types.sh develop
# A difference doesn't fail: a backend change shouldn't block an unrelated frontend PR.
set -e
branch="${1:?usage: $0 <backend branch>}"
types=src/types/api.gen.ts
url="https://raw.githubusercontent.com/TranXuanAnh930/i-dolly-backend/$branch/openapi.json"
tmp="$(mktemp -d)"

if ! curl -fsS --retry 2 "$url" -o "$tmp/openapi.json"; then
  echo "::warning::Couldn't download $url, so the API types were not compared."
  exit 0
fi

API_SCHEMA="$tmp/openapi.json" API_TYPES="$tmp/api.gen.ts" npm run -s gen:api
if cmp -s "$types" "$tmp/api.gen.ts"; then
  echo "API types match the backend's $branch."
else
  echo "::warning file=$types::The API types differ from the backend's $branch. Run 'npm run gen:api' against it and fix what the type check finds."
  diff "$types" "$tmp/api.gen.ts" | head -40
fi
