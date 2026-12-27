#!/bin/sh
# sh build.sh: makes fighter.blend from the scripts, wings open, and lays the unwrap in uv/ onto it. 1 to 3 minutes, no graphics card. After a change of shape: sh unwrap.sh
set -e;cd "$(dirname "$0")";. ./where.sh;mkdir -p work uv
[ -f work/screen3.png ]||"$PY" screens.py                      # what the four displays of the cabin show
sh b.sh model.py build;[ -f uv/geo.npz ]||sh b.sh dump.py      # the craft as numbers, for lay.py and bake.py
sh b.sh lay.py;sh b.sh small.py fighter.blend fighter.blend    # packed into one small file
