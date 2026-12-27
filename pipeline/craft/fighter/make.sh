#!/bin/sh
# The fighter of ASTRA, from the scripts to the page. sh make.sh [build] [unwrap] [bake] [out] [check] [prove]    Without a word: build bake out
#  build    fighter.blend, wings open, 307 pieces, with its layout. 1 to 3 minutes on the processor
#  unwrap   only after a change of shape: lays the craft out flat anew (uv/), 25 to 40 minutes on the processor. Then all is to be baked again, so delete uv/bk before
#  bake     baked/, six pictures of 4096 points. Some ten turns on the graphics card, 170 s each at most; about 7 GB in uv/bk, which can go afterwards
#  out      out/: fighter.pack, fighter.json, six small pictures, two rims, tried with the pipeline of the project. 7 minutes on the processor. Into the page: node pipeline/craft/take.mjs <this folder>/out
#  check    contract, air round all that moves, view from the seat, faces the wrong way round, layout. 3 minutes on the processor
#  prove    source and export in the same pictures, side by side: sheets/r_new.jpg and r_new_close.jpg. Two turns on the graphics card
# Which script does what stands in its first lines. Shape: shape.py has the lines, solid.py and kit.py make pieces, body.py wing.py engine.py cabin.py are the parts, looks.py the materials, stage.py light and lenses,
# model.py puts it together. Layout: dump see ahead own allbacks need charts place stick wear lay; atlas.py reads what came of it. Bake: bake.py and sheets.py. Proof: proof.py and pairs.py.
# In uv/ lies the layout that the finished pictures were baked with, so build and bake need no unwrap. Everything is drawn by these scripts, nothing comes from elsewhere; the letters are the font built into Blender.
# Needs Blender 4.5, Node, a Python with NumPy, SciPy and Pillow (where.sh finds them), and the sh of Git for Windows (cygpath, cmd) for out and prove.
cd "$(dirname "$0")";. ./where.sh;W="${*:-build bake out}";V=chase155,engine,seat,cockpit,top
case " $W " in *" build "*) sh build.sh;; esac
case " $W " in *" unwrap "*) sh unwrap.sh;; esac
case " $W " in *" bake "*) sh bake.sh;; esac
case " $W " in *" out "*) sh out.sh fighter.blend baked out;; esac
case " $W " in *" check "*) sh check.sh fighter.blend;"$PY" layout.py;; esac
case " $W " in *" prove "*) mkdir -p work sheets;LIMIT=170 sh card.sh $(echo $V|sed 's/,/:dark,/g'):dark tag=src size=2560x1600 spp=48;sh prove.sh out baked $V spp=48;"$PY" pairs.py r_new;; esac
