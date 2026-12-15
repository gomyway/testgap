#!/usr/bin/env bash
# Captures a demo recording from one TestGap run.
#
# usage: scripts/capture-recording.sh <pr> <diff-file> <head-tree> [mock-responses.json]
#
# Without a mock file the run uses the configured model route and the
# credential from the environment; the credential is never printed or stored.
# With a mock file the run is mocked and needs no credential.
#
# Set TESTGAP_RECORDING_SOURCE=live when the run is real so the page labels the
# recording honestly. The result is written to web/recordings/pr-<pr>.json.
set -euo pipefail

if [ "$#" -lt 3 ] || [ "$#" -gt 4 ]; then
  echo "usage: $0 <pr> <diff-file> <head-tree> [mock-responses.json]" >&2
  exit 2
fi

pr="$1"
diff_file="$2"
head_tree="$3"
mock="${4:-}"

root="$(cd "$(dirname "$0")/.." && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

args=(run --diff "$diff_file" --root "$head_tree" --format json --out "$work/report.json")
if [ -n "$mock" ]; then
  args+=(--mock "$mock")
fi

node "$root/dist/cli.js" "${args[@]}"

node "$root/scripts/build-recording.mjs" "$work/report.json" "$pr" \
  > "$root/web/recordings/pr-$pr.json"
