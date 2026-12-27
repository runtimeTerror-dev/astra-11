# The music

Twelve pieces of 84 seconds. `src/sound/music.js` streams them, and a scene is a row of weights over them. They have one ground, D at 36.7 Hz, and no common time: any of them may meet any other at any moment.

## The thought

A presence, not a tune. Long tones that shift under the picture, nothing that is struck, no pulse, no chord that asks for the next one. It rests, and in the canyons there is none.

One idea belongs to the hole. `call` is four notes that fall, D A F E, each step smaller than the last and each note longer: 5, 8, 13, 21 seconds. It comes nearer to its ground and never gets there. What it leaves behind does not end, it grows dim and dark and sinks a little, like the light of something that falls in. At the disk the same recording runs at half speed, an octave lower. At the end `home` plays it the other way round, E F# A D, and there the last note is the ground.

When the flight reaches orbit and the edge of the planet appears, the greatest wave of `swell` rises once and ebbs. A rest that is on ends there, as it does for the hole, the disk, the jump and the end.

## Who plays

Single notes of real instruments, held by many players: each has his own place, small errors of time and pitch, and changes his bow when he has to. Everything is tuned in pure steps over D, so that nothing beats when two pieces meet. Each may use only certain notes, so that no two of them quarrel. Only `dark` has the B flat.

| piece | notes | who |
|---|---|---|
| floor | D | a sixteen foot organ pipe and double basses at half speed |
| strings | D E G A | basses, cellos, violas, violins; a third of the desks at half speed |
| metal | D E A | scraped and rolled gongs at a half to a quarter of their speed, soft cymbal rolls, a bowed vibraphone |
| organ | D E F# G A B | a pipe organ and a Renaissance organ, soft flutes |
| breath | air on D E A | flutes, recorders and an organ blower without their tones |
| voices | D E F# G A B | flutes and recorders at half speed, violas, horns, far away |
| thread | D E A | one violin, a few more and violas an octave below |
| swell | D E G A | tremolo, horns, rolls on gong and cymbal: three waves that ebb before they break |
| glass | D E F# A B | bowed vibraphone and glass rims, eight single tones |
| dark | D F A B flat | trombones, tuba, cellos and trembling basses at half speed, a rubbed drum |
| call, home | D E F A; E F# A D | horns, violas, violins, flutes and recorders |

What the listening model (see aaa/tools/ear) did not take for an orchestra is out:

- violas behind the filter of a mouth, meant as a choir: synthesizer. No real choir is free of rights, so there is none
- bowed cymbals at a quarter of their speed: siren
- many violins or a glass rim as the high line: theremin. One violin is a violin

Too much of the floor and of the metal in a calm scene: something to be afraid of (with the first weights even the valley was heard as scary music, .57). They are kept for the hole, the disk, fire and storm.

The room is a church: its first 160 ms are recorded, the rest is noise that dies as such a room lets it die. Nothing under 100 Hz goes into it. Only the floor and the lowest strings play below that.

## How it is made

    python -I fetch.py                 the raw notes, 680 MB, outside the repository
    python -I make.py                  plays all pieces and writes assets/sound/music/*.ogg. Half an hour on a busy machine
    python -I make.py strings files    one piece; `files` only codes again what has been played
    python -I measure.py               loudness, lines, movement and what the scenes add up to
    node tools/test/music.mjs out      plays it in a browser and records it
    python -I heard.py out             measures those recordings
    python -I notes.py                 measures the raw notes again (pitch, what holds), only needed for new ones

Played again from these lists on 2026-12-25, every piece came out the same to the last bit. Opus is coded from that.

`stems.py` is the score, `kit.py` the players and the room, `notes.json` what is known of each note, `sources.json` where it is from.

The files are never decoded as a whole: at most two `<audio>` elements for each piece that sounds, with a second of reserve behind each (`src/sound/reserve.worklet.js`), because elements stand still when the machine has too much to do.

The loudness of a scene stands in `SCENES` in music.js. The music is meant to lie far below the craft: -50 LUFS in the valley, -40 in orbit.
