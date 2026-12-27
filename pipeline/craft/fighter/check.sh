#!/bin/sh
# sh check.sh [file.blend]: contract, room round the wings, the skids and everything that moves by itself, view from the seat, faces the wrong way round. Six at a time, about 90 s, no graphics card
cd "$(dirname "$0")";. ./where.sh;F=${1:-fighter.blend};mkdir -p work/chk;q='^Read\|^$\|Blender'
"$BLENDER" -b -t 6 --python-exit-code 3 -P low.py $F --python "$CRAFT/pipeline/craft/check.py" 2>&1|grep -v "$q" > work/chk/contract.txt &
sh b.sh gap.py $F steps=21 > work/chk/gap.txt 2>&1 &
sh b.sh seat.py $F > work/chk/seat.txt 2>&1 &
sh b.sh skid.py $F > work/chk/skid.txt 2>&1 &
sh b.sh moves.py $F > work/chk/moves.txt 2>&1 &
"$BLENDER" -b -t 6 -P low.py $F -P backs.py -- 60000 2>&1|grep -v "$q" > work/chk/backs.txt &
wait
for f in contract gap skid moves seat backs;do echo "== $f";cut -c1-${W:-230} work/chk/$f.txt;done
