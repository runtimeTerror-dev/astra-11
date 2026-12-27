#!/bin/sh
# sh b.sh script.py args...: Blender without its chatter, on the processor: six threads at most, below normal priority (low.py)
cd "$(dirname "$0")";. ./where.sh;s=$1;shift
"$BLENDER" -b -t 6 --python-exit-code 1 -P low.py -P $s -- "$@" 2>&1|quiet
