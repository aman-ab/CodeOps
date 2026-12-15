#!/usr/bin/env bash
# Day 62: every rule x every kind of caller, against a server that has JUST started (the calls mutate data).
#   ./authz-matrix.sh                 run the checks
#   node scripts/authz-matrix.mjs --markdown > docs/authz-matrix.md      regenerate the written table
cd "$(dirname "$0")" || exit 1
exec node scripts/authz-matrix.mjs
