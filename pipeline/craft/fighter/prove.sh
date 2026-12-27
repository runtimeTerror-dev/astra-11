#!/bin/sh
# sh prove.sh <folder of the export> <folder with the pictures> views [tag=p] [more of proof.py]: pictures of the craft as the page gets it, on the graphics card through the turn-taker of the project. LANE=alone: with nobody beside it, which is quicker by far when the machine is full
cd "$(dirname "$0")";. ./where.sh;O=$(cygpath -m "$(realpath "$1")");P=$(cygpath -m "$(realpath "$2")");V=$3;shift 3;[ "$LANE" = alone ]&&L=alone
node "$CRAFT/tools/test/turn.mjs" $L ${LIMIT:-170} "$BLENDER" -b -t 6 --python-exit-code 1 -P low.py -P proof.py -- "$O" "$P" views=$V "$@" 2>&1|quiet
