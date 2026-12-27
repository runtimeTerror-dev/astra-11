#!/bin/sh
# sh p.sh script.py args...: the Python that where.sh finds, for the scripts that work without Blender
cd "$(dirname "$0")";. ./where.sh;"$PY" "$@"
