# The craft

A design of our own. It was modelled and painted for this project, in Blender, from nothing. No model, drawing, photograph, scan or texture of anybody else went into it, and it carries no name or mark of anybody else.

| file | what it is | made with | licence |
|---|---|---|---|
| fighter.pack, fighter.json | the shape, piece by piece, its joints and sockets, what each piece weighs and what it holds | Blender 4.5.18, the solids built by scripts; brought here by `pipeline/craft/make.mjs` | made for this project |
| hull_base.avif, works_base.avif | colour of the skin and of the works | the materials of the same Blender file, baked with Cycles. Grain, dust and heat stains are noise worked out there. Soot and oil that start at slits, seams and bolts and run back with the air, and the scratches, are worked out from the shape with Python 3.12, NumPy and SciPy, and written with Pillow | made for this project |
| hull_orm.avif, works_orm.avif | how open, how rough, how much of a metal | the same | made for this project |
| hull_bump.avif, works_bump.avif | the finest slopes: bolts, seams, prints | the same | made for this project |
| hull_rim.webp, works_rim.webp | how far the next hard edge is, where damage begins | worked out from the shape by `pipeline/craft/pictures.py` | made for this project |

The letters and numbers on the hull are outlines of the typeface that Blender brings along for text (Bfont). No font file is passed on.

What the displays in the cockpit show is drawn by the page (`src/craft/ink.js`).

`assets/test/craft` is a small craft for the tests, made for this project in the same way.
