# The fighter, from scripts

The craft of the page is drawn by these scripts in Blender 4.5: 307 pieces, their joints, their paint and wear, the cabin and its displays. Nothing comes from elsewhere; the letters are the font that is built into Blender.

    sh make.sh build        fighter.blend, 1 to 3 minutes on the processor
    sh make.sh bake         the six great pictures, some ten turns on the graphics card
    sh make.sh out          out/, ready for the page, 7 minutes on the processor
    node ../take.mjs out    puts it into assets/craft

`make.sh` says at its head what else it can do and which script does what; `where.sh` says how it finds Blender and Python (NumPy, SciPy, Pillow). `uv/` holds the layout the pictures of the page were baked with. After a change of shape it has to be made anew (`sh make.sh unwrap`, 25 to 40 minutes), and then everything has to be baked again.

What the page expects of a craft, this one or another, stands in `../CONTRACT.md`.
