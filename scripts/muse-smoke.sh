#!/usr/bin/env bash
# Usage: scripts/muse-smoke.sh ~/.config/zeon/muse-ana.json [preset]
# Saves the raw JSONL of one headless Muse turn as the parser fixture and prints the latency.
set -euo pipefail
auth="${1:?auth file path}"
preset="${2:-empty}"
out="$(dirname "$0")/../tests/fixtures/muse-exec.jsonl"
start=$(date +%s)
MUSE_AUTH_PATH="$auth" muse exec --json --reasoning-effort low --preset "$preset" "Responde solo con: hola" > "$out"
echo "preset=$preset latency=$(( $(date +%s) - start ))s lines=$(wc -l < "$out")"
