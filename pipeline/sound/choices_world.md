# Why these recordings: canyon, sea, fire, high, hole

Nobody who chose here can hear. Every choice rests on three things: numbers (below), spectrograms laid next to each other, and two listening models (`tools/ear`): **AST** names what it hears out of 527 kinds of sound (share 0 to 1), **CLAP** says which of 45 sentences fits best (score, and in brackets how the 45 share 100 %). A score of 40 and more is a clear yes for a layered sound, 25 is a guess. What a model says is a hint, not an ear.

Words used below: *swing* = how far the level moves in .4 s windows (dB); *back* = how much of the waveform comes back later (1 = the same again); *lines* = share of the energy in steady tones; *centre* = where half of the energy lies. Keys such as `45642` are the numbers in the lists of the recordings; titles, authors and addresses stand in `assets/sound/<pack>/CREDITS.md`.

What was found on the way and holds for all of it:

- **Slower than about .8 stone becomes mud, slower than .5 metal becomes a cow.** Speed is the strongest tool and the first thing that gives itself away.
- **The listening model wants the top octave.** The same canyon wind scored 45 as WAV, 44 at 48 kHz and 80 kbit/s, 39 at 56 kbit/s and 27 as a 24 kHz file, and then it was "hot gas". By itself, that is: in the engine, under the wind of the valley, the 24 kHz file is *hollow wind … canyon* 60 (100 %). So the six cues with nothing above 11.5 kHz (`wind_canyon`, `throw`, `vent_hot`, `column`, `orbit`, `field`) are 24 kHz files; that saves 11 MB of memory.
- **A single steady line spoils a bed** (siren, whale, sine wave, gong), a mix of three sources that move against each other hides it.
- **Short loops inside recordings.** These come round by themselves and were used for one turn only or not at all: 387924 (.94 after 3.4 s), 351275 (.54 after 4.6 s), USC lava flow (.60 after 14.5 s), Burn rumble (.99), Oil well (.63), G43_09, G43_07, G43_06, G45_32, 234634, 219491, 333509.
- **Slates.** The tapes of the USC archive begin with a spoken number. Nothing is taken from the first two seconds of any of them, nor from R28_38 35 to 37 s and Nozzle 2 and 36 s.

## canyon

**wind_canyon** (hollow, over edges)

| candidate | heard as | verdict |
|---|---|---|
| 45642 whistling wind | canyon 59 (100 %), but Siren .62 | the only one that howls; used at .455 and .74 of its speed, where the siren is gone |
| 69509 wind in a ruin | canyon 48, Ocean .46 | hollow, but short and with blips at 3.7, 6.2, 8.9, 9.4 s; third layer |
| 71909 wind in wires | canyon 46, Pigeon .15 | moves well (swing 4.2); -4 |
| 113173 wind through a gap | canyon 62, but Whale .36, Gong .16 | 75 % lines at 454 Hz, and a line at 15.7 kHz; out |
| 41780 wind in a tube | Sine wave .28, Singing bowl .22 | one tone, 95 % lines; out |
| 55629, 30717, 58770 storms | Ocean .39 to .80 | what a storm on a microphone is taken for; only their low end is used |

Mixes: first cut 57 with Ocean .39; with a wind from Howth 39 to 45, Subway .34 (a constant band at 5 kHz); the one that was taken **66 (100 %)** as WAV, 54 as the finished file.

## sea

**sea** (deep wash with weight, no hiss)

| candidate | measured | verdict |
|---|---|---|
| 34705 Ploumanach, heavy waves from a middle distance | centre 318 Hz, swing 2.1, no lines, back .10 | taken as the body |
| 65330 North Sea storm | centre 94 to 118 Hz, true peak -.5 dB | the weight below 420 Hz |
| 63160 rather noisy sea | centre 376 Hz, swing 1.2 | whitecaps above 700 Hz, -9 dB |
| 371153 Pacific beach | centre 755 Hz, all hiss | out |
| G54_30 from a ship's hold, G53_11 surf on rocks | hum at 59 Hz, back .27 to .35 | out |

Heard as *the open ocean, a deep heavy swell* 41 (82 %), Ocean .66.

**wave** (a crest that tips over). Single waves were looked for in 26 recordings (strokes that stand more than 6 dB out). In the first cut six of eight came from 425072 to 425074 and 392647, recorded at the water's edge: they were *somebody falls into water* and *a bubble in mud* (36 to 43), not a wave. What counts is some distance:

| candidate | heard as | verdict |
|---|---|---|
| 372020 a beach from some steps away, at 8.6, 10.8, 3.5, 13.8, 21.8 s | *a single ocean wave breaking on a beach* 42, 43, 38, 39, 37 (90 to 99 %), Waves .57 to .68 | takes 1, 2, 3, 5, 7 |
| 425072 at 9.8 s, and at 6.8 s at .82 of its speed | 38 (98 %), 42 (65 %) | takes 4 and 8 |
| 391974 at 20.0 s | 40 (82 %) | take 6 |
| 391974 at 12.1 s, 425074 slower | a speedboat 42; mud 41 | out |
| 333923, 279047 (a cave) | splash 40; mud 44 | out |

**slap** (water under the hull). 100400, the bow of a boat heard through its wood, is the real thing, but weak (30 % lines: 53, 158, 316, 445 Hz) and heard as steel; paddles alone (316568 to 316596) were *Slap, smack*; splashes alone (164591, 164595) were *Plop*. Together, the splashes at half their speed under the smack of the paddle: Slosh .33, Water .21, Gurgling .11.

**skim** (hiss and tear behind the craft)

| candidate | measured | verdict |
|---|---|---|
| 352902 waterfall from its edge | swing .2, back .11, centre 1550 Hz | tears without a beginning or an end; body of take 1 |
| 348818, 349068 a near waterfall, rapids | centre 3977 and 2422 Hz | body of take 2 |
| 319220 wild water | drops one can count | third layer |
| 415236 a tin roof | Rain | out here, used in `spray_hull` |

A waterfall stands still and a wake does not, so all of it is moved by the flutter of a spray that is swept about (166544, level only). Heard as Ocean .68, Waves .64 (take 1) and *a violent stream of gas over a metal hull* 44 (take 2).

**splash** (water thrown up, and down again)

| candidate | heard as | verdict |
|---|---|---|
| 280219, 280220, 316744, 250317, 243519: jumps into water, 1.5 s, with a blow at half speed below | *a big slow bubble in mud* 32 to 46, *a big splash* 22 to 36, Bang .35 | the first cut: a body, no sea |
| 389987, 391943 (somebody comes out of the water), 186747 (tar) | mud | only their low end, in `throw` |
| the jumps, behind them a stroke of the rocky shore (58002) that comes down, foam (44998), and the blow of a wave on rock below 190 Hz, 3.2 s | *a big splash, something heavy falls into water* 32 to 46, Waves .34, Slosh .32, no Bang | **taken** |

The drops and the water that comes down make the size; the plan had 1 s. 280219 stays only as the second jump: in front it is a double knock (32).

**spray_glass** 369492 and 54964 (rain on a windscreen and on a window) with paddles as the blow and the tail of a splash. The first cut, eight pieces of rain, was the same sound eight times; now each has its own pattern of blows (one, two, a row) and its own colour. Heard weakly: *water spraying hard onto a metal hull* 22 to 24.

**spray_hull** 73260 (roof of a car), 415236 (tin roof), 369492, 54964. The tin roof alone clicks (single drops 14 dB out), the car roof alone rings. Together, single drops held down: *water spraying hard onto a metal hull* 44 to 46 (99 %).

**surf**

| candidate | measured, heard as | verdict |
|---|---|---|
| 44998 Ploumanach, on a rock | swing 2.6, waves one can follow; Ocean .77, Waves .75 | taken, 40 to 74 s |
| 44997 the same coast from farther off | centre 155 Hz; Ocean .72 | below 220 Hz, -4 |
| 34705, 58002, 34704 | Ocean .65, .66, .46 | 34705 is in `sea` |
| 63330 with 44998, 65330 and 380646 on top of each other (the first cut) | alone Waves .41, in the engine 200 m away Vehicle .50, Aircraft .29 | out: three beaches fill each other's gaps |
| 62602 a sea cave, 61015 waves through rocks | highest +26.9 and +23 dB | out here, 61015 is the hollow of `breaker` |

In the engine, 120 m away, the craft switched off: *the open ocean* 58 (99 %), *distant heavy surf rolling onto a coast* 53, Ocean .53.

**breaker** (rise, fall, burst on rock, run back). 58002 (24 bits, a rocky shore in Chile) gave 17 strokes; eight were taken, the three with clicks and the two that are nothing but foam were left. Alone they burst but have no weight and no way back: *rushes past very fast* 35. With the rise of another wave, a burst (392647, 391974) and its half-speed ground, the hollow of 61015 and the pull-back over pebbles (245674, 164764, 333923): *a big splash, something heavy falls into water* 43 to 44 (97 to 99 %), Waves .36 to .39. Each take has its own weights of these parts: with the same ones, two of the eight were the same sound to `check.py`.

## fire

**lava** (thick and wet, no campfire)

| candidate | heard as | verdict |
|---|---|---|
| USC "lava bubbling" (its own name) | *thick lava bubbling* 51 (97 %) | body, at .72 and .88 of its speed |
| 343743 hot pot | *boiling mud pots* 59 (100 %), Boiling .50 | an octave down it is the thin boil on top |
| 351275 hot pot | mud pots 63 | comes round after 4.6 s; out |
| 352904 mud | regular plops: with it the mix was Train .63 | out |
| 21162 Benbow, the only real lava lake | Eruption .37, wind | below 900 Hz, 1 to 22.5 s; people speak after 60 s |
| YELL Beryl Spring | aircraft .35 | half speed below 420 Hz |
| Fountain Paint Pots, Dragon's Mouth | Animal, Horse; Rain .70 | out |

The first cut had nothing above 1500 Hz. Alone it was *boiling mud pots* 52 (100 %); in the engine, 46 m away and with the wind of the valley over it, *hot gas* 53 and Aircraft .35. Five tops were tried under that wind:

| top, 700 Hz and more | with the wind over it |
|---|---|
| none | mud pots 45, Thunder .19 |
| the hot pot at .78 of its speed | 53, but Rain .52 |
| the same and thick bubbles at full speed | 54 to 56, Rain .34 to .41 |
| the hot pot below 3600 Hz | 54, Rain .26 |
| thick bubbles at .8 and the hot pot at .6, below 3000 Hz | **55, Rain .11** |

In the engine then *boiling mud pots, thick slow bubbles* 60 (100 %) beside the craft, but with the craft switched off one window of three was *a rockslide* 51 (82 %): the lake of Benbow and the spring below it rolled too much. Both are 4 dB softer now and the hot pot 4 dB louder: mud pots 56, 51 and 54 in the same three windows (before 51, 48 and 52).

**glug** 168861 (single bubbles), 164591 and 164595 (plops), the implosions of Black Sand Pool as the dome that rises. At full speed they are drops, at a third a bubble as wide as a table: *a big slow bubble bursting in thick mud* 47 to 65 (100 %), Plop up to .84. 222879 and 184304 (52 and 20 % lines) sing; 352904 is regular.

**crust** 194682/194684 (vases), 336623/336624/336630 (shells), 342546/262632/177214 (ice), 389692 (a hammer on stone). Glass alone was *Coin dropping*; at half speed and three of them together: Breaking .84, Crack .57, *cooling lava crust cracking* 29 (100 %).

**hiss** 155516 (powder extinguisher), Brst_Steam (extinguisher blasts), G39_23 (steam), 181480 to 181483 (water on a hot plate). Three short puffs in a row were *Snort* .20 and *Gasp* .13, so takes 3 and 4 are now one long burst each: Steam .33, Hiss .30, Spray .24.

**tremor** 63878, a geophone in the slope of Etna, with G43_11 (earthquake). 61153 (cable of a bridge) is one tone at 35 Hz, 434156 thunder with strokes, OF explosion rumble comes round (.99). *A deep volcanic tremor* 51.

**vent_hot**

| candidate | heard as | verdict |
|---|---|---|
| G43_13 steam rocket, close: 3.6 to 13 and 58.4 to 68.6 s, brighter above 900 Hz, its movement made larger | in the valley's wind *hot gas roaring out of a volcanic vent* 43 (99 %), Eruption .41 | taken |
| the same as it is, 28.4 to 42.6 s (nearer) | Vehicle .35 | out |
| the first cut: 58.4 to 73.4 s, an octave down below it, hissing gas on top | alone 38 (87 %), in the engine *the open ocean* 52 | out |
| the new one with the octave and the gas | 38 (94 %) | out |
| Black Growler (Yellowstone) | Vehicle .41 | went to `column` and `gas` |
| Brst_Steam | White noise .29 | steady only from 20.8 to 27.4 s; out |

The tape has spoken slates at 24 and 54 s; nothing is taken from there.

**throw** strokes of Yasur (58757) at eight places, with a splash at .42 of its speed inside and lumps that land. Yasur alone is thunder, the splash alone mud: together Explosion .41, Burst .28, Eruption .16.

**column** Launch noise alone (SLS, half speed) is a jet; with thunder it was Thunder .20, with a landslide Train .68, with more Black Growler Vehicle .45. The one that was taken is launch noise, steam eruption, spring and a quiet stretch of Yasur (150 to 172 s, no strokes): Eruption .53.

**eruption** 251759, 253953, 354023 as blow, 251759 at a quarter of its speed as the push .4 s before it, Yasur, R28_38 and R30_06 for the size, falling rock at the end. 178632 clips and rings, 414064 has no top, 81207 is thunder with rain. Heard as Eruption .72 and .62, *a volcano throws out lava* 49 to 51; take 3 also Thunder .61. Takes 2 and 3 were too much alike: now the first is one clean blast, the second blows twice, the third is the deep one.

**eruption_far** 397952, 432163, 243780 (thunder heard inside houses: the walls took the top away), rolls from 68337 and 55843. *A deep volcanic tremor* 55 (100 %).

**bomb** (a block that strikes and breaks)

| candidate | heard as | verdict |
|---|---|---|
| "Heavy stone falling onto stone" (USC), twice, near its own speed | *a heavy boulder crashes into the ground* 30 to 37 (81 to 100 %), take 6 34 (28 %) | taken |
| the same slower than .85 | *a big slow bubble in mud* 36 to 46 | out |
| 369981 stones dropped on the ground | mud 45, steel 34 | out, one hears a hall |
| 400997 thumps | mud | out |
| a rush of air before the blow | Sound effect .19 | out |
| boulders crashing (USC) behind it | mud 30 to 36, Slam | out |

**ash_thunder** eight near strokes: 259316, 354023, 361772, 186907, 253953, 399656, 200990, 264826. The rolls behind them are closed by a filter: ash swallows them. *A dry sharp crack of thunder* 33 (99 %). 186907 is also Artillery .32.

**slide** Boulders fall, Boulders crashing, Landslide starts and stops, Rocks falling (USC), G43_05 (small rockslide), single stones 369981 at half speed. Without the single stones it was water (Slosh .12, *speedboat* 40): now *a rockslide* 41 (99 %).

**cloud_run** (a train without wheels). Landslide 14 to 35.5 s, earthquake, launch noise at half speed, boulders at .62. What moves it is the swaying of a real train that goes by (331885, level only). Thunder, rock 58 (50 % above 800 Hz) and the sum with steam lost the weight. *A gigantic volcanic explosion with a long roll* 45 to 47 (100 %), Train .30.

**ash_air**

| candidate | heard as | verdict |
|---|---|---|
| steam under a wind | aircraft .41 to .48 | out |
| gravel, pebbles, hail (22 to 24 s cuts) | Rain .56 to .63, Crackle | out |
| dust of an extinguisher in runs, a howling wind | *a sandstorm* 40 (100 %) | taken |

**ash_glass** pane and hail: Rain .85, Frying .80; pebbles on glass: boiling; dry snow that the wind drives (65561) is Rain on surface .51 to .66, also behind a wind; 164747, a stone crusher from near: Crackle .38, *sand and grit blowing against a window* 42 (95 %) and 37 (67 %). The crusher stops and starts at once; with a slower stretch under its pauses take 1 was *a rockslide* 43, so the pauses stay.

## high

**heat** (the hull in heat)

| candidate | heard as | verdict |
|---|---|---|
| girders that give (USC) with ticks of thin metal, the first cut | Hammer .46, *metal ticking* 32 (51 %), Music .14 | out |
| the same without ticks, or with rare ones | *steel groaning* 41; ticking 36, Hammer .21 | out |
| 73257 the groans of a ship at .7 of their speed, ticks half a second apart | *metal ticking and creaking in great heat* 36 to 41 (89 to 100 %), Creak .30, Mechanisms .16 to .48, no Hammer | taken |
| the same ship at .52 | a cow | out |

Twelve seconds of it were too few: one groan came back every few seconds and could be learnt from a spectrogram of the engine. So it is 19.6 s long (planned 12).

**thin**

| candidate | heard as | verdict |
|---|---|---|
| 337692 soft wind | canyon 60, 48 % lines | body, evened |
| with steam as the top | *hot gas* | out |
| with 30717 as the top | *frying food* 35 | out |
| G56_18 hurricane alone | aircraft .19 | only above 4.5 kHz, -15 dB |

Heard as *hollow wind* 49 (97 %).

**orbit** (only the machine is left)

From outside, in a vacuum, the page lets through only what lies below 420 Hz (two filters one after the other); in the seat everything, with the air of the cabin over it. So the last ones were heard both ways in the engine:

| candidate | from outside | in the seat | verdict |
|---|---|---|---|
| 326986 a heating plant, with G45_22, the air in a submarine | with its mains hum **Gong .92**, with the hum held down Gong .08 to .50 | Vehicle .44, Aircraft .34 | out by itself |
| 219491, 352807 fans, a freezer | - | hum 25 to 30, comes round .75 to .97 | out |
| the drum of a large machine (USC) alone, or in front of the heating plant | *a volcanic explosion* 39, Eruption .45 | *a slow pump in a machine room* 45 | only as a beat |
| a submarine's engine room (G45_24) with the drum | *a dark drone* 45, Eruption .23 | *hot gas* 42 | out |
| G45_16, the motor of a submarine's compressor, at .74 of its speed, with the drum | Rumble .20, *a dark drone* 43, no Gong | alone *a slow pump* 46 (100 %), but with the cabin over it **Helicopter .54** | out: it throbs 13.7 times a second |
| the heating plant and the submarine's air, under them the motor below 160 Hz and the drum, both 3 dB softer | Gong .07, Eruption .09, *a dark drone* 39 (97 %) | Vehicle .41, Aircraft .21, no Helicopter | **taken** |

The motor's speed is .736 because then every line of it is an overtone of A. The recording has a voice in it before 6 s and after 20.4 s; only 6.6 to 20.2 s are used.

## hole

**gas** (three densities, against the hull)

| candidate | heard as | verdict |
|---|---|---|
| spray of fire 166544 with plasma waves | Ocean .36, Boat .29 | too even; now in runs |
| 33943 a flame that is blown, G43_13 | *hot gas* 48 (89 %) | take 1 |
| steam eruption, wires, flame | Eruption .42 | take 2 |
| launch noise, Black Growler, Etna | Eruption .42 to .60 | take 3 |
| three more mixes with the crackle of the torch | 145 to 276 clicks | out |

The flame 33943 burns only from 3.1 to 10.7 s; the first cut had taken it from 0 to 11 s, and its start and end stood in takes 1 and 2 as a jump of 12 dB. Now it is 3.8 to 10.5 s, once as it is and once backwards and slower.

The threads in all of them are the only sound of a plasma there is: what an antenna in Alberta hears of particles in the field of the Earth (VLF, a quarter of its speed). All of it is laid over the blow on a steel barrel.

**strand** a torch swung past (249809), jets at two and three times their speed (251961 to 251963), the breath of a window (204347) and a plasma wave, all nearest at the same moment. With the whistle of the window it was a sound effect; without it Whoosh .28 to .46. Sound effect .09 to .24 is left.

**field** (metal that sings)

| candidate | measured | verdict |
|---|---|---|
| 54141 a steel bridge in the wind | hums 82, 222.7, 430.7 Hz: E, A, A within 37 cents | taken, each band moved the last cents |
| 375546 to 375549 bowed metal | 90 to 95 % lines off the scale, Music .58 | out |
| 65505 wires | 91 % lines, none in tune | out |
| 57003 wire | back -.82 | out |
| 155462 a gong | 73.2 and 219.7 Hz: D and A within 4 cents | the breath below, -12 |

Heard as Music .20, Rumble .17, *hollow wind* 43: it is meant to be close to music.

**tide** (space pulls at the frame)

| candidate | heard as | verdict |
|---|---|---|
| R29_47 a giant door, 56.6 s and 45.4 s | *a deep metallic resonance inside a steel structure* 49 (99 %) | takes 1, 2, 4 |
| G45_30 the hatch of a submarine | 47 (100 %) | take 6 |
| G27_11 a ship, 18.8 and 51 s | tremor 45, steel 44 | takes 3 and 5 |
| R29_47 at 36.3 and 55.1 s | Music .59 to .64 | out |
| a creaking boat | Music .71 | out |
| R26_05 | Machine gun, Knock .39 | out |
| 352987 a long door creak | a cow | out |

**edge** (below everything)

| candidate | heard as | verdict |
|---|---|---|
| 72709 the stairwell of a lighthouse in a storm | Whale .39: it sings at 240 Hz | only below 120 Hz: 36.6 and 54.2 Hz, D and A |
| 155462 the gong an octave down | Sine wave .79 | out |
| G43_11 earthquake at half speed, 63878 Etna | Rumble .52 | taken |
| 58757 Yasur, 150 to 166 s, below 350 Hz | no strokes | far off, so that a small speaker has something of it |

The low end of the lighthouse with the earthquake: Rumble .88 to .91, Whale .08, *a dark ominous sub bass drone* 52 to 55, *a deep volcanic tremor* 51 to 53.

## In the engine

A file by itself is not what the page plays: two rows of random pieces, distance, echo, the wind of the valley. So the packs were put into a copy of the sound engine (`sound` 4292ea6, the last round ea1fb5c, with the changes named below), and every place was played for 64 s with the craft switched off and heard again (seconds 24 to 38):

| place | heard as |
|---|---|
| in a canyon | *hollow wind howling through a narrow rock canyon* 60 (100 %) |
| over the open sea | *the open ocean, a deep heavy swell* 49 (100 %), Ocean .70 |
| surf at 120 m | the same 55 (99 %), *distant heavy surf rolling onto a coast* 50, Ocean .59 |
| lava at 40 m | *boiling mud pots, thick slow bubbles* 56, 51 and 54 in three windows (100, 40 and 99 %) |
| vent at 40 m | *hot gas roaring out of a volcanic vent* 50 (100 %), Eruption .22 |
| eruption column at 1500 m | *a gigantic volcanic explosion with a long roll* 46 to 48, *a dark drone* 46, Eruption .38 |
| ground current at 700 m | the same 45 (72 %), *a deep volcanic tremor* 44 |
| 9000 m up | *hollow wind* 50 (57 %) |
| in orbit, from outside | *a dark drone* 39 (97 %), nothing else above .1: a machine behind a wall |
| in ash, standing still | *metal ticking* 47 (100 %), Glass .11: the single stones on the hull are in front of the dust, dull ones too (45). With a tenth of them *an avalanche* 31 or *a huge wave* 38: a soft roar and nothing else |
| skimming the water | *water slapping against the hull of a boat* 47 (100 %), Ocean .43 |
| in the disk | *lava crust cracking like glass and stone* 39 to 56, *metal ticking and creaking* 38: hail on the hull and the frame in front of the gas; Music .25 to .31 is the field |
| a wave breaks at 108 m | *a single ocean wave breaking* 49, *a big splash* 48, Ocean .75, Waves .69 |
| something falls into the water, 20 m | *a big splash, something heavy falls into water* 59 (100 %) |
| rock comes down, 250 m | *a rockslide* 47, *a boulder* 46 |

One thing in the engine stands in the way of these recordings: a wide place sounds like an aircraft. It goes to the ear along two ways, once through the shape of the ear and once straight, and the first is about 6.3 ms late. The sum has a notch every 158 Hz (peak in the cepstrum 12 to 16 times the usual for the surf, 8 for lava and column, 4 to 5 without it). With plain panning for wide places it is gone, and the surf went from Vehicle .50 and Aircraft .29 to Ocean .28, the column from Aircraft .34 and no Eruption to .11 and .23. The change is two lines in `src/sound/places.js`. All values in the table are with it.

A second thing is the moment. The world reports a wave when it strikes, and the recording rises for 1.9 s before it does: at 108 m the blow came 2.6 s after the event. The cues that swell up to their blow say so (`hit`: seconds); when the engine starts them that much earlier, as far as the way of the sound allows, and leaves out the rest of the swell, it comes after .5 s. All values for single events are with that change (`there` in `cues.js`, `say` in `voices.js`).

Both changes are in the engine since `sound` 2e91d31, in its own words. Measured there with the final files: a wave at 108 m strikes .57 s after the event, a bubble .30 s, the eruption at 950 m 2.6 to 2.8 s.

**With the craft running** (the held states of `tapes.mjs`, engine 2e91d31, buses environment and mechanical) the machine is heard too, and by itself it is already Aircraft engine .76:

| place | heard as |
|---|---|
| canyon at 250 m/s | *hollow wind … canyon* 50 (67 %), *an avalanche* 49; Vehicle .46 |
| surf at 200 m | *the open ocean* 50 (93 %), *surf rolling onto a coast* 46; Vehicle .29, Ocean .21 |
| lava at 46 m | *boiling mud pots* 53 (100 %); Vehicle .47 |
| disk | *lava crust cracking* 57 (100 %); Ocean .22, Music .17 |
| orbit | *a dark drone* 39 (97 %) |
| eruption column at 1000 m | **not known again**: *a jet engine* 43 to 45, *hot gas* 41 to 44, *a gigantic volcanic explosion* 42, Eruption .07. With the craft switched off, at the same distance, *a gigantic volcanic explosion* 47 (60 %), Eruption .45 |

The column has little above 1 kHz (2 kHz: -20 dB), as it must from a kilometre away, and there the craft's own machine is heard in its place, although it is 22 dB softer. The blows (`eruption`, `bomb`, `ash_thunder`) have to say that it is a volcano; the standing roar alone does not while the machine runs.
