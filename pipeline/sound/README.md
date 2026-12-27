# The recordings

102 sounds in 425 files, 12.5 MB, cut and layered out of 289 recordings of real things. All of these are CC0 or in the public domain. `src/sound/cues.js` says when each is heard, `assets/sound/bank.json` what there is. The music has its own page, `music/README.md`.

Nobody needs any of this to build the page: the finished files lie in `assets/sound/`.

## Tools

- Python 3.12 with numpy 2.5, scipy 1.18, soundfile 0.14 and soxr 1.2. matplotlib only for pictures (`tools/sound/analyse/spectro.py`)
- ffmpeg and ffprobe with libopus and libsoxr, made with 8.1. They come from the PATH, or from the folder in `FFMPEG_DIR`
- curl, for `fetch.py`
- the raw recordings, 1.6 GB, outside the repository: in `audio/` beside it, or in the folder in `ASTRA_AUDIO`
- for the tests in the engine Node and Chrome, and `PYTHON=` with the path of that Python

## How it is made

    python -I pipeline/sound/fetch.py          gets the recordings, each from its publisher, and compares their sums. -n only says what is missing
    python -I pipeline/sound/first.py          makes a pack, names behind it only these sounds: first.py idle hover
    python -I pipeline/sound/check.py first    measures every finished file, says what is wrong with it
    python -I pipeline/sound/join.py           writes assets/sound/bank.json and assets/CREDITS.md
    node tools/sound/tests.mjs tag=x           what has to hold in the engine itself, 15 minutes
    node tools/sound/trim.mjs                  whether every sound still has the loudness that the engine counts on

The same recordings give the same files, to the last byte with the same versions.

| file | |
|---|---|
| `first` `canyon` `sea` `fire` `high` `break` `hole` `jump` `.py` | one pack each: a function for every sound, which says which seconds of which recordings and what is done to them |
| `lib.py` | the workbench: read, measure, cut, layer, loop, finish. Its head shows a pack in ten lines |
| `worldlib.py` | what the packs of the planet and the hole share |
| `sources.json` | every recording: title, author, licence, its page, the address of the sound, which seconds of it, and a sum over the samples |
| `cues/` | what was made of each pack, and which seconds of which recording are in it |
| `shafts.json` | the speed of three jets over time, followed line by line, so that their run-up can be laid on ours |
| `plan.json` | the lengths and numbers that were planned, for `check.py` |
| `choices.md` `choices_world.md` | what else was tried and why these won |

## Another recording

A line in `sources.json` (`from` is the sound file itself, `part` the seconds that are kept), then `fetch.py` with a part of its name, which prints the sum that belongs into the line. `raw(...)` finds it by its number or a part of its name. Only CC0 and the public domain: `raw` refuses the rest. Before it is used somebody has to look at it: people, birds and music are named in no title, `check.py` finds whistles and no voices.
