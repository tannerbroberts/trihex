#!/usr/bin/env bash
# Slice the trihex print files for an Ender-3 S1 / S1 Pro (PLA, 0.2 mm) with OrcaSlicer's CLI.
#   bash print/orca/slice.sh        (run print/make-stl.mts first)
set -euo pipefail
cd "$(dirname "$0")"
B="${ORCA:-$HOME/Applications/OrcaSlicer.app/Contents/MacOS/OrcaSlicer}"
K=../k16-u16
D="${TMPDIR:-/tmp}/trihex-orca-data"
run() { # name, files...
  local name=$1; shift
  rm -rf "out/$name"; mkdir -p "out/$name"
  "$B" --datadir "$D" --arrange 1 --orient 0 --slice 0 \
    --load-settings "ender3-s1.machine.json;pla-0.2mm.process.json" --load-filaments "pla.filament.json" \
    --export-statistics --outputdir "out/$name" "$@" >/dev/null 2>&1 || { echo "slice failed: $name" >&2; exit 1; }
  mv "out/$name/plate_1.gcode" "out/trihex-$name.gcode"
  printf '%-16s %s, %s g\n' "$name" \
    "$(grep -m1 'estimated printing time' "out/trihex-$name.gcode" | sed 's/.*= //')" \
    "$(grep -m1 'total filament used \[g\]' "out/trihex-$name.gcode" | sed 's/.*= //')"
  rm -rf "out/$name"
}
run test-fit "$K/piece-01-3cells.stl" "$K/piece-15-4cells.stl"
run pieces-all-16 "$K/plate-solved-all-16.stl"
run tray "$K/tray.stl"
