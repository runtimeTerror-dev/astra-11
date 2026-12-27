#!/bin/sh
# sh out.sh <model.blend> <folder with the pictures, or -> <folder to write>: checks, exports and packs the craft with the pipeline of the project, below normal priority on six threads, and tries whether the page can fly it
# sh out.sh pictures <folder with the pictures> <folder>: only makes the pictures small for a craft that is exported already, and tries it again
cd "$(dirname "$0")";. ./where.sh;p(){ cygpath -m "$(realpath "$1")";};mkdir -p "$3";O=$(p "$3");export THREADS=${THREADS:-4};low(){ cmd //c "start /affinity FC0 /belownormal /b /wait $*";}
if [ "$1" = pictures ];then P=$(p "$2");Y=$(cygpath -w "$PY");cd "$CRAFT";low $Y -I pipeline/craft/pictures.py $P $O;low node tools/test/node/craft.mjs $O;low node tools/test/node/torn.mjs $O
else A=$(p "$1");[ "$2" = - ]||P="pictures=$(p "$2")";cd "$CRAFT";BLENDER=$(cygpath -w "$BLENDER") PYTHON=$(cygpath -w "$PYTHON") low node pipeline/craft/make.mjs $A $O $P anyway;fi
