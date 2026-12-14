#!/bin/bash
# restarts.sh K SECS FIRSTSEED NSEEDS OUTDIR seedfile...   (round-robin seeds over the given seed files)
D=$(cd "$(dirname "$0")" && pwd); cd "$D/../../../../../.."
K=$1; SECS=$2; FIRST=$3; NS=$4; OUT=$5; shift 5; FILES=("$@")
mkdir -p $OUT
for ((i=0;i<NS;i++)); do s=$((FIRST+i)); f=${FILES[$((i % ${#FILES[@]}))]}
  npx tsx $D/kclimb.mts from=$f k=$K seed=$s secs=$SECS T=0.05 drift=0.3 out=$OUT/r$s.jsonl > $OUT/r$s.log 2>&1
done
