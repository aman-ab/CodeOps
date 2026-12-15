#!/usr/bin/env bash
# Day 61, criterion 1: register, login, call, tamper, refresh, logout.
#   ./auth-flow.sh                          server running on localhost:3000
#   WAIT_FOR_EXPIRY=6 ./auth-flow.sh        (start the server with JWT_ACCESS_TTL_SECONDS=5 to prove expiry)
cd "$(dirname "$0")" || exit 1
exec node scripts/auth-flow.mjs
