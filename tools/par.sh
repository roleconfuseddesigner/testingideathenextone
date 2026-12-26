#!/bin/sh
# Runs a balance bot's styles side by side: tools/par.sh wild 40 careless safe greedy smart
g=$1; n=$2; shift 2; cd "$(dirname "$0")"
for s in "$@"; do node "bot-$g.js" "$n" "$s" & done; wait
