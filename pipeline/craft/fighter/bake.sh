#!/bin/sh
# sh bake.sh [prep] [open] [look] [fine] [join]: bakes both sheets into baked/. Every step saves what it made; what is there already is not made again (delete uv/bk to start over). On the graphics card through the turn-taker, never longer than 170 s at a time
#  prep: three scenes to bake from. open: how open each place is. look: colour, roughness, metal and normals with 4 rays a point. fine: once more with 24. join: the six pictures
cd "$(dirname "$0")";. ./where.sh;W="${*:-prep open look fine join}"
card(){ node "$CRAFT/tools/test/turn.mjs" alone 170 "$BLENDER" -b -t 6 --python-exit-code 1 -P low.py -P bake.py -- "$@" 2>&1|grep "^ *[0-9.]* s \|Error\|error\|line \|waited\|stopped";}
has(){ [ $(ls $1 2>/dev/null|wc -l) -ge 8 ];}
case "$W" in *prep*) sh b.sh bake.py prep;rm -f uv/bk/*;; esac
case "$W" in *open*) for s in 1 2;do for m in whole bare;do [ -f uv/bk/open_${m}_${s}_prints.npy ]||card open $m $s;done;done;for s in 1 2;do "$PY" sheets.py open $s& done;wait;; esac
case "$W" in *look*) for n in 1 2 3 4 5 6 7 8;do has 'uv/bk/look_?_?_extra_normal.npy'||card look;done;; esac
case "$W" in *fine*) for n in 1 2 3 4;do has 'uv/bk/fine_?_?'||card fine;done;; esac
case "$W" in *join*) for s in 1 2;do "$PY" sheets.py make $s& done;wait;for s in 1 2;do "$PY" sheets.py join $s;done;; esac
