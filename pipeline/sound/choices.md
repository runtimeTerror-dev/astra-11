# Why these recordings won

Nobody has listened to any of this. Candidates were compared by their spectrograms next to each other, by numbers (loudness, bandwidth, lines, movement, sudden steps, whether a waveform comes back) and by two listening models (`tools/ear` of the workshop, section 5 of the study). The model tells real things from beeps and names what it hears. It was used as a gate and never decided between two good versions.

**How to read the numbers.** `12/20` is CLAP's lead of "a recording of a real ..." and of "sound design from a film" over "8-bit, synthesizer, arcade", in hundredths of the cosine. Nine of ten arcade sounds lie below -9. It depends on the sentence, so numbers can be compared within one row only, and below half a second it is mostly noise. `Name .5` is a class of AST with its probability. `n` is the speed of the shaft, *.5 is half speed.

**In the finished engine.** All 66 events and the held states were played through the engine of the page with these files and heard once more (sentences about a spaceship and about a jet fighter). Held states and the run-up: 17 to 32/7 to 18, named "Vehicle, Aircraft, Fixed-wing aircraft, Aircraft engine", music at most .04; the same model gives a real F-22 5/15. Events: lowest -11, one was at -16 (the old buzzer) and has been replaced. Of the 61 acceptance tests of `tools/sound/tests.mjs` 60 hold with the last state of both; the far thunder fails the one for single tones, and it has none: 57 % of it lies below 60 Hz, where a third of a second is too short to tell a rumble from a note, and over its 45 s nothing in it is a steady line. This is the most that can be said without ears.

## What was learnt on the way

1. **Real machines at half speed.** Every turbine on tape is far smaller or faster than ours should sound. The F-16's run-up scores 11/-5, 6/-10 and 3/-12 (idle, climb, full) as recorded and 22/-2, 22/-2 and 23/-1 at half speed.
2. **Four engines that play the same beds add up to plain noise.** The sum of independent pieces loses the life that each recording has. So every bed is led by one living recording, the second lies 5 dB or more below it, and more material is put behind it instead of on top (`chain`), its slow movement enlarged (`lively`). The burner went from -21/-1 to about -4/13, a real F-22 scores 4/15.
   What moves in a recording survives in one engine and not in four: in the study's plain mix a held throttle moves by 3.4 dB after 10 s, wanted are 5.5, whatever is played. A slow drift that all four engines share brings it back. The engine has one: with these recordings cruise, full throttle and burner each move by 5.6 dB in the last run and by 5.8 to 6.7 in the one before (means of three flights).
3. **The shaft tones carry the jet.** Without `turbine_tone` the whole drive is heard as "Air conditioning, Waterfall" (4/8 instead of 13/15 at n .66).
4. **Half speed cuts the top off.** What ends at 15 kHz ends at 7.5 kHz and sounds like a telephone. `crown` sets the same machine's top at full speed above it, falling as a real jet's does (5 kHz -5 dB, 7 -11, 8 -17, 10 -20, 14 -22). The model marks every bright top down, also that of real jets, so the slope of a real jet decided here and not the score.
5. **Films are cut.** The F-22 film has ten cuts. A bed that ran over one jumped by 25 dB. `check.py` now looks for them (`cut`).
6. **A slowed door with one pitch is a cow.** Tonal creaks were heard as "Moo .8", "Baby cry" and "Foghorn" and left out. What remains is irregular: a real ship, steel girders, a very large door.
7. **Strokes laid in a row by hand are a typewriter.** Tears made of single clicks were heard as "Machine gun .5" and "Typewriter .1", a relay made of single clicks as falling coins. Runs are now used as they were recorded.
8. **Lake ice from afar is a ray gun.** High tones run faster through ice, so every distant crack is a falling whistle. Alone it was heard as "Sound effect .37, Sonar". The crack from close by leads now and the whistle lies below it at half speed.

## The drive

| cue | heard against each other | why this |
|---|---|---|
| `turbine_air` | F-80 outside 16/-3, inside 18/-4, F-16 .5/-13 to 5/-11, T-9 -4/-10, G09_19 12/-10, 94293 5/9, 174023 15/-7 ("Siren") | F-16 `dvids_512154`, the only one that runs through all its speeds close by and alone. Half speed, F-80 quietly below, crown on top |
| `turbine_tone` | shafts of F-16, F-80 inside, G09_19 | two real shafts pulled out of their noise, six pitches, so that no pitch is bent by more than a few percent |
| `turbine_low` | generator ("Music .23"), F-80 out 9/15, F-80 in 9/16, G10_01 6/15, G09_19 10/15 (in the whole drive at n .72) | G09_19 *.5 with G10_01 *.5 at -3 dB. The generator hums in fixed tones |
| `idle` | 29285 3/10, F-22 0/10, both .5/9, F-22 + G08_26 -2/11, both with generator -7 dB 4/13 (whole drive) | jet on an apron, F-22 at idle, a little generator as weight |
| `core` 1 to 3 | RS-25 3/5, 387924 6/17, G10_02 7/14, 219466 14/25 (but "Silence .15"), two or three layers at once 1/13, 4/16, 4/13 against stretches one after the other 11/6, 13/11, 11/11 | different recordings for each strength: constant jet and apron jet, then F-105 and Titan, then SLS, a landing Falcon and a big fire. In a row they move by 4.2 to 4.4 dB after a second, in layers by 3.8 |
| `exhaust` 1 to 3 | 29285 + F-105 13/9, F-22 far 10/23, F-105 + F-22 10/14, F-22 + F-105 7/14, with F-15E .5/13, RS-25 1/-8 ("Waterfall"), STS-124 -8/-6. The middle one: layers 7/7, F-105 then F-22 19/13 (but the F-22's film has nothing above 3 kHz there), F-105 then G09_18 12/7, the same with the F-22 at -7 dB 15/9 | quiet, middle, hard: apron jet and F-105, then F-105 and G09_18 one after the other with the F-22 below, then F-22 with F-15E. Rockets alone read as water |
| `burn` | F-22 16 to 19/9 to 12, F-16 pass 17/12, F-15E -13/-6 ("Rain .4"), SLS bus -19/-7, F-22 + F-16 + F-15E 13/3 | F-22 leads one, F-16 and the SLS pad the other. The first cut was -18/-11 |
| `hover` | torch 8/14, 352902 -13/-10, rocket steam 5/6, geyser 13/15, three layers 9/13 (as still as noise: 3.1 dB) against 11/10 | the geyser is a real jet that hits the air and tears; two of its outbreaks one after the other, enlarged, the steam of a rocket 5 dB below without the hum of its hall |
| `hull` | ferry 21/31, burning ground 19/29, 330264 6/28 ("Sine wave .25"), quake 17/29 against 16/26 and 15/20 | the quake has the movement, the ferry the machine. Mostly below 60 Hz |
| `gather` | drum + arc + RS-25 -6/12, roll + generator 4/14 ("Music .38"), drum + gong -1/16 ("Music .39"), quake + jet + arc + F-22 12/22 | the last. Drums and gongs are music, whatever is done to them |
| `sail` | whole cave 15/7, with wind on top 16/6 ("Car"), cave below 4 kHz 21/16, below 1.8 kHz 24/20 | a large cave below 1.8 kHz (no drops of water) with the cables of a real bridge at -12 dB |
| `reverse` | F-15E 5/-8, RS-25 .6/-16, F-16 7/17, SLS pad 8/16, F-22 + buffeting 30/26 | the last, F-15E for the edge |

The finished drive (four engines, curves of the study, mono, jet fighter engine): idle -5/8, n .72 -2/13, n .88 -5/10, full -7/15, burner -5/13. Real jets by the same sentence: F-22 idle 5/15, F-22 burner 4/15, F-105 8/8, F-80 3/8, F-15E at full power -14/3. Before the crown it was 4/13, -1/12, -4/14, 1/18, 1/16.

## Starting, stopping, trouble

| cue | heard against each other | why this |
|---|---|---|
| `starter` | F-80 14/11, compressor -7/6, generator 3/5, F-16's starter air 23/12 ("Dental drill .06") against 11/12, 10/13 | the F-16's own air swells, a ratchet and a submarine's motor engage it. Never the drill alone |
| `spark` | camera flash 8/-8, welding -3/-4, G32_16 -5/-2 against 10/-5, 12/-3, 9/-3 | a real gas lighter and a torch's igniter |
| `ignite` | old mix -.7 to 6/7 to 20 ("Explosion .23 to .65"), new 0 to 10/2 to 11 ("Explosion .70 to .84") | furnace, flame thrower and gas torch catching fire. The new cut starts on the blow |
| `burner_on` | old mix 3 to 6/20 to 21, bright edge of F-22 -5 to .2/12 to 15, old mix with a kick 6 to 10/21 to 23 | flame thrower slowed, two near explosions below, a kick below 170 Hz |
| `burner_off` | old -13 to .7/-1 to 18, new -4 to -2/8 to 9 | more even: a flame that is cut off and a breath after it |
| `surge` | old -8 to 5/3 to 16, new 7 to 21/14 to 26 ("Bang .2 to .54") | a compressor stall is a bang, not a whoosh |
| `cough` | old 3 to 9/14 to 22 ("Gasp .18"), new 9 to 16/21 to 24 | gas furnaces that light badly |
| `rundown` | vacuum 386080 14/16, 162439 20/6 (one tone), F-16 alone 6/10, G09_19 alone -22/-9, and until it stands: 327511 -13/-15 ("Siren .22"), mixer 185823 -14/-23, 386080 1/-3 against 7/11, 11/13, 5/12 ("Jet engine .3, Aircraft .2") | the only real jet on tape that comes to rest (G10_01), a vacuum cleaner's whirr 8 to 10 dB below. Level -58 and not the plan's -32: in the finished engine the old one swelled up 16 dB above the dying engine, now the sum falls from -39 through -51 to nothing |
| `grind` | wood chipper 9/13, scraping 13/12 ("Filing .85"), belt 3/-7 ("Helicopter .7"), crane 12/16 against 8/25 | chipper, crane and scraped metal: a machine that eats itself, not somebody filing |
| `howl` | alone -1/10, G55_10 9/8 and 10/11, 186555 10/18, 95067 21/27 ("Music .26"), 417657 18/22, 30717 13/3 | brakes of a tram. The drill rig that was in first has people talking behind it |
| `tick` | stove 6/12 ("Music .22"), ratchet -17/-10, button -10/-6 against -21 to -10/-12 | 55 ms, the model says nothing here. Ten sources, so that no two are alike |
| `puff` | hose coupler 1/3 (a knock without gas), extinguisher -19/-18, steam -19/-22, 405407 2/6 ("Sawing .86") against -15 to -9/-8 to .3 | the only one with both: the valve knocks, the gas is there at once and goes |

## Frame, skin, wreck

| cue | heard against each other | why this |
|---|---|---|
| `wing_go` | gantry 19/32 ("Steam whistle"), 340648 25/31 ("Vacuum cleaner"), 340696 21/22, crane 3/21 against 20/21 ("Vehicle .3") | crane for the weight, gantry for the servo |
| `wing_lock` | old -4 to 5/-6 to 9, new 4 to 15/12 to 15 ("Door .75 to .91, Slam") | hatch of a submarine, large doors |
| `buffet` | gust 0/7, torch -3/1, storm -4/0, blasts of air -22/-8 against -8 to 0/10 to 16 | flapping cloth slowed with a real air blast below |
| `creak` | 30 stretches, kept 273466 ("Mechanisms .79, Creak .77"), the ship ("Creak .18 to .53"), girders ("Mechanisms, Scrape"), 429130 17/11 and 18/16, a heavy door (R29_47) 10/19 and 20/29 | nothing with a single pitch, and no long even rows of clicks: a gate that ratchets (R26_05) made the take-off a "Machine gun .42", without it that is .04 |
| `groan` | nine stretches, kept the ship *.5 24/5 ("Creak .53"), giant door 19 to 28/19 to 22 | the same |
| `rattle` | wood -17/-7, 340505 -21/7, metal -17/-8 ("Clang .66") against -10/9, 0/10, -16/4 | six real metal rattles |
| `rattle_on` | 400784 8/4 ("Typewriter .53"), car 4/12, 340733 12/31 ("Engine"), old -5/14 ("Music .29") against 3/24 ("Gears .39") | R16_43 leads, the small one lies below it and no longer jingles |
| `strap` | wooden ship -24/-12, ratchet strap 2/2, leather -17/-3 against -10 to -6/-4 to -2 | leather jackets, a belt and a strap |
| `stone` | pebbles -22/-3, bucket -17/-8, 369981 -19/0, rocks -17/-8, old metal hits -36 to -13/-16 to -3 against -17 to 4/-1 to 14 | small hammer on real stone, slowed, with a quiet plate that answers. The old ones rang ("Clang .6") |
| `scrape` | by hand 16/14 ("Rub .5, Filing .28": strokes to and fro), joined strokes 3/-7 ("Music .13"), disk 3/-10 ("Music .3"), heavy friction *.5 11/3 | the last. It is the only one that is dragged and not rubbed |
| `hit_light`, `hit_mid`, `hit_heavy` | light: iron 3/5, sheet -13/-4, R27_37 -18/-14, 244985 -3/-5 ("Clang .3") against -7/7, -11/4. Middle old -14 to 3/-16 to 6, new -6 to .9/.7 to 9. Heavy old 3 to 14/4 to 15, new 4 to 13/-1 to 10 | dull bodies first, ringing ones quietly. Heavy: stone and iron falling, large doors |
| `blast_near`, `blast_far` | near old 17 to 18/23 to 28, new 15 to 19/24 to 27 ("Explosion .62 to .69"). Far new -4 to -1/22 to 25 ("Explosion .40 to .79") | equal by score, the new ones start on the blow. R30_06 and G45_35 |
| `tear` | nine takes from girders, crushed cans, disks, scrapes: girders 6/20, cans -12/2, sheet 3/22 ("Door") | girders and scraping lead. Cans at half speed are a typewriter. Weakest cue of the pack: -18 to -9/8 to 18 |
| `snap`, `plate_off` | snap "Door, Thunk, Whack", -18 to -4/-9 to 8. Plates first "Gunshot .48, Machine gun .47", now "Door .36, Slam", -14 to -8/.5 to 10 | large ice, chain pulleys, doors. No quick rows of strokes |
| `glass_crack`, `glass_go` | crack 0 to 19/-1 to 11 ("Crack .85"), go 0 to 3/28 to 30 ("Breaking .66, Shatter") | thick ice for the cracks, a large pane and a thump for the end |
| `air_out` | -8 to -6/10 to 12 ("Explosion .49, Burst") | ballast tanks of a submarine and a large air hiss |
| `arc` | -31 to -10/-14 to 9 at 16 kHz bandwidth, first cut -9 to 7/0 to 18 | huge arc and welding. Bright by nature, the model marks that down |
| `fire` | 6/9 ("Rain on surface .25, Fire") | a large fire, second stretch, because the first came back by itself after 5 s |
| `wreck` | -9 to 1/24 to 33 ("Explosion .41, Gunshot") | falling iron and stone, a mine that collapses, a car crusher |
| `leap`, `drop` | leaps 14 to 20/20 to 23 before, 16 and 20/28 and 34 now. Drops 11/9 and -1/10 before, 8 and 14/24 and 25 now | sonic boom of a landing Falcon, ballast tank, explosions far away |

## Air and ice

| cue | heard against each other | why this |
|---|---|---|
| `air_low` | 65561, 58770, 63795 | wind that pushes the membrane near 50 Hz, both sides independent |
| `air_mid` | 82270 10/10 (wind on the microphone), 113173 1/3 (howls, "Whale"), hurricane -3/1, 55629 -6/5, 58770 from 60 s 1/6, from 40 s -4/4, from 29 s 1/6 ("Train .36") against 4/8 | 58770 from 5 s: 24 bit, a mountain without trees, and with few birds (see the end); of its stretches the one that moves (4.3 dB after 3 s, 5.9 after 10) |
| `air_high` | waterfall 0/0, 327534 1/5 ("Hiss .43, Snake"), gas -1/-3 ("Rain .75"), dam -11/-5, dam with mountain wind -8/-4, 58770 from 5 s -3/-7 against -3/1 | the top of the same mountain wind from 100 s. The dam stood still (2.6 dB after a second) and read as a waterfall |
| `wind_valley` | 58770 20/8, 55629 8/16, 82270 6/22, ruin -4/-1, 63795 5/10; stretches of 58770: from 200 s 19/14, from 5 s 22/11, from 100 s 14/10 against 20/10, as a finished file 12/4 | 58770 from 29 s, slowed: its gusts are the widest (5.2 dB after 10 s) |
| `gust` | ruin -10/6, 352421 6/19 (something rings), window 6/18 ("Crow .34"), 65561 9/18 ("Rain") against -9 to .3/12 to 19 | storm and sea wind by turns |
| `ice` | 342546 9/9, 263925 0/8, 39246 9/15, 62548 8/2, the old far cracks -9 to -7/-7 to 2; then 14 more cracks from close by: those of 62548 are "Door .4 to .7", 39246 3 to 14/18 to 25; against 0 to 19/9 to 21 | near cracks, eight of ten from 39246, with the far ones below, see above |
| `boom` | film 7/2, shot -3/-11, 160793 11/0 against 1/10, 0/3, -1/2 | real sonic booms of a landing Falcon. The others are guns |
| `cabin` | airliners 25/9, 22/15 (people), 23/23, air conditioner 2/-11, old mix 3/-5 against 16/4 | breath of an airliner's vents, below it another cabin at -8 dB: more vents than flight, because it is also there on the ground |

## Switches

| cue | heard against each other | why this |
|---|---|---|
| `tap`, `over` | ratchet 2/-2, torch -12/-3, 414763 4/0, old button -21/-25 against 4/4, 5/1, -5/-9, 5/0. `over`: 60 ms and -40 LUFS, nothing to be told | three dry clicks |
| `open`, `close` | lock -21/3, light switch -8/-8, door handle -13/.5 against -22/-2 and -15/2 | a case and a handle, two strokes each. The model cannot tell them apart |
| `yes`, `no`, `note` | yes: camera -3/-7, button -1/13, ratchet 9/1 against 15/12, 14/4. No: -25/3, -33/-21, -27/-14 against -16/-17, -19/-11. Note: glass -13/3 ("Clang .56"), switch 12/-2, button -17/-19 against -5/4, -10/4 | best or equal in each row |
| `arrive` | thump -11/-2, door -3/5, case -13/-15, latch -12/-20 against -17/-6, -4/-4 | thump and latch: the thump alone lies below 100 Hz |
| `relay` | 386202 -1/7 ("Mechanisms .87"), 386205 4/14, 336608 -1/18 ("Ding"), row of single clicks -8/9, -7/13 ("Coin .29"), bright runs of 386205 "Coin .46"; as a cockpit's warning 386202 -3/11, against 3 to 4/12 to 18 | runs of a real ratchet, dull, with a contactor that pulls in: without the blow and with all their top they were heard as coins |
| `buzzer` | 52004 -7/-11 to -10/-1, 387537 -7/4, 407637 -1/-8, all with a relay's click, behind a panel, over a chatter -3/10; the ratchet of a rollercoaster 13/4, 17/-2, 18/-2 ("Cowbell"), with the contactor 9/13 (70 % of it above 5 kHz: shrill) against 11/17 | no buzzer any more: a clacker, as airliners have for too much speed. In the finished engine the old door bell was the only event of 66 that fell among the arcade sounds (-16/-17), now it stands at -5/6. The pawl rang at 2217 Hz (57 % of the take in lines, 61 in the room, where the engine's test allows 60): without that ring 24 %, and "Rattle" comes first |

## People, birds, music

Every stretch that is used was heard by AST in windows of 4 s at its original speed (`voices.py` in the workshop), and the places it named were looked at in the spectrogram. Found and replaced: people behind a drill rig (`howl`). The spoken slates of the USC tapes lie outside all cuts. Named but not there: "Speech .39" in an explosion (R28_38 at 8.7 s), "Speech .34" in the breath of a sea cave (62602 at 20 s: water and stone, no voice's lines), "Bird .52" in a blast of air (R28_07 at 3 s) and "Music .5" in a radiator that is knocked on. A ferry with people far away (328616) is used in `hull` below 60 Hz only, where a voice has nothing.

Birds and crickets are not found that way: the engine's author saw them in `wind_valley` (16.3 and 21.5 s, 3.4 to 7 kHz), where neither the model nor I had. What shows them is each band held against its own middle level over the whole sound, and `whistles()` in `lib.py` counts them: narrow, short, 8 dB above the middle of their pitch within a second and above their neighbours. `check.py` now asks for them in every sound of the surroundings. Looked through that way were all lasting sounds and all takes over .7 s. Found: twenty faint ones near 8 kHz in `air_mid`, three between 7 and 9 kHz in `air_high`, one in the third `gust`. Above 4.8, 6.2 and 2.7 kHz these are now only the hiss of the recording (`hiss()`), which swells with its gusts. The same pictures showed what lossy sources do above their edge: single bins that tinkle, or a top that comes and goes. `exhaust` 1 (29285, 12.2 to 14 kHz), `burn` 1 (F-22, holes above 12 kHz) and two creaks (429130) are cut off there, and the first two go on with another jet's top, as loud as they end (`crown`).

## What is not known

* How any of it sounds. The scores cannot tell a good jet from a middling one.
* Below .5 s the model guesses. Those cues rest on waveform, spectrum and sources.
* `tear`, `arc` and `snap` score lowest. If something of these packs sounds cheap, it is probably there.
