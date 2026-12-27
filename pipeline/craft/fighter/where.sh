# where the tools lie. Read by the other scripts (. ./where.sh); set BLENDER, PYTHON or CRAFT beforehand to use others.
# BLENDER: Blender 4.5. PYTHON: one with NumPy, SciPy and Pillow. Both are looked for in a folder tools beside this one or above it.
# CRAFT: a copy of the project, for its checker, its exporter and its tests. The graphics card is used through its turn-taker, tools/test/turn.mjs
F=$PWD;d=$F;first(){ for x;do [ -f "$x" ]&&{ echo "$x";return;};done;:;}
while :;do
 [ -n "$BLENDER" ]||BLENDER=$(first "$d"/tools/blender/blender-4.5*/blender.exe "$d"/tools/blender/blender-4.5*/blender)
 [ -n "$PYTHON" ]||PYTHON=$(first "$d"/tools/py/Scripts/python.exe "$d"/tools/py/bin/python)
 [ -n "$CRAFT" ]||{ [ -f "$d/pipeline/craft/make.mjs" ]&&CRAFT=$d;}
 [ -n "$CRAFT" ]||{ [ -f "$d/work/craft/pipeline/craft/make.mjs" ]&&CRAFT=$d/work/craft;}
 case "$d" in /|.|?:/|/?) break;; esac;d=$(dirname "$d")
done
export BLENDER PYTHON CRAFT;PY=$PYTHON
quiet(){ grep -v "^Fra:\|^Saved\|^ Time\|^$\|Read blend\|^Time\|Blender 4\|Blender quit\|^Info";}   # Blender's chatter
