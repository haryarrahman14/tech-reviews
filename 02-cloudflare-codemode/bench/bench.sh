#!/usr/bin/env bash
# Runs each task through Claude Code twice per round: once with plain MCP, once with codemode.
# Usage: bench/bench.sh [runs]   (default 5). Raw stream-json goes to results/raw/, the table to results/summary.md.
set -euo pipefail
cd "$(dirname "$0")/.."   # the review folder: server.mjs and results/ live there
RUNS=${1:-5}
MODEL=${MODEL:-sonnet}
HERE=$PWD
NODE=${NODE:-$(command -v node)}
mkdir -p results/raw
WORK=$(mktemp -d)   # empty folder: no CLAUDE.md, no project settings

for m in plain codemode; do
  printf '{"mcpServers":{"store":{"command":"%s","args":["%s/server.mjs","%s"]}}}' "$NODE" "$HERE" "$m" > "$WORK/mcp-$m.json"
done

prompt() { case $1 in
  simple) echo "What is the email address of customer C017? Reply with only the email." ;;
  multi)  echo "What is the total revenue (sum of qty x product price) from orders with status \"paid\" dated in November 2026, from customers whose city is Bandung? Reply with only the number in IDR, digits only." ;;
  large)  echo "For every city, what is the total revenue (sum of qty x product price) from orders with status \"paid\" dated in November 2026? Reply with one line per city as City: number (digits only)." ;;
esac; }

for i in $(seq 1 "$RUNS"); do
  for task in simple multi large; do
    for m in plain codemode; do
      out="results/raw/$task-$m-$i.jsonl"
      echo "run $i  $task  $m"
      (cd "$WORK" && claude -p "$(prompt $task)" --output-format stream-json --verbose --model "$MODEL" \
        --mcp-config "$WORK/mcp-$m.json" --strict-mcp-config --allowedTools mcp__store \
        --tools "" --setting-sources "" --disable-slash-commands --no-session-persistence) > "$HERE/$out"
    done
  done
done
"$NODE" bench/summarize.mjs
