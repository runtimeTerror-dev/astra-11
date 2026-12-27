#!/bin/sh
# sh card.sh views [more of model.py]: pictures of the saved craft on the graphics card, through the turn-taker of the project. LANE=short: beside the queue, 40 s at most. LANE=alone: with nobody beside it
cd "$(dirname "$0")";. ./where.sh
v=$1;shift;t=${LIMIT:-115};[ "$LANE" = short ]&&t="short 40";[ "$LANE" = alone ]&&t="alone ${LIMIT:-170}"
node "$CRAFT/tools/test/turn.mjs" $t "$BLENDER" -b -t 6 --python-exit-code 1 -P low.py -P model.py -- shoot views=$v "$@" 2>&1|quiet
