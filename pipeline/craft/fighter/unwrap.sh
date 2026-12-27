#!/bin/sh
# sh unwrap.sh: lays the craft out flat, anew. Needed after every change of its shape. 25 to 40 minutes on the processor, no graphics card
set -e;cd "$(dirname "$0")";. ./where.sh
sh b.sh model.py build;sh b.sh dump.py          # the craft as numbers
sh b.sh see.py;sh b.sh ahead.py;sh b.sh own.py;sh b.sh allbacks.py 2000000   # what is seen, from where, and from the seat; what can never be; whose back shows
"$PY" need.py;"$PY" charts.py 4;"$PY" place.py only=1 to=uv/laid1.npz&"$PY" place.py only=2 to=uv/laid2.npz;wait;"$PY" place.py join;"$PY" stick.py   # points a metre; flat pieces; onto the two sheets; bolts and prints set down on them
# place.py looks for the largest scale that fits. The finished layout has 1=.887 and 2=.79; with these and tries=1 a sheet takes a minute instead of five
"$PY" wear.py;sh b.sh lay.py;sh b.sh small.py fighter.blend fighter.blend   # soot, oil, scratches; the map onto the model
