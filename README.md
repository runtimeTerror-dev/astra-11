# ASTRA XI — Interactive WebGL 2 Kerr Black Hole Raytracer

A real-time black hole to look at, and a world around it to fly through. The still views are the original single-file raytracer, built over 11 iterations with GPT-6.3 Astra. This version adds **Flight Mode** to it: hand-written WebGL 2 and Web Audio without an engine or a framework, a modelled starfighter and recorded sound. A lightweight ~82KB mobile edition (ASTRA II Mobile) is here too.

## Live Demos
- **Desktop with Flight Mode (this version):** https://runtimeterror-dev.github.io/astra-11/
- **Desktop (ASTRA XI — full Kerr & Schwarzschild):** https://userpx1.github.io/astra-11/
- **Mobile (ASTRA II Mobile — lightweight touch edition):** https://userpx1.github.io/astra-11/mobile/

## Highlights
- Real-time Kerr and Schwarzschild geodesic integration (4th-order RK4 in Mino time, gravitational redshift/Doppler beaming, Einstein ring)
- Volumetric 3D accretion plasma, procedural basalt coastline with ocean reflections, and a low-orbit volcanic planet
- Automatic resolution scaling enabled by default (plus a Performance mode in settings)
- **Flight Mode:** pilot a four-engined starfighter over the whole planet Nox, from the valley floor through the storm deck to low orbit and on to the black hole, without a cut
- **A living planet:** a rolling ocean that breaks on its coasts, lakes and rivers of lava, volcanoes that erupt and send ash and glowing clouds down their slopes
- **Journeys:** choose a place and the craft flies there by itself, through hyperspace when it is far
- **Into the Black Hole:** fly through the accretion disk, lose the craft part by part, cross the horizon and see the sky close behind you. No barrier, and one set of physics for picture and flight
- **Sound from recordings:** engines, afterburner, wind, surf, lava, hull, disk and music are cut and layered from real recordings, all of them CC0 or in the public domain ([credits](assets/CREDITS.md)). The still views have it too

## Flight Mode
Choose **Enter Flight Mode**, or press `Enter`, in any still view that offers it. With a controller, press `A` or `Menu`. The craft starts where that view was taken. Keyboard and mouse or a controller will do, and both work side by side: whatever you touch last is what the hints on the screen show.

| Action | Keyboard and mouse | Xbox controller |
| --- | --- | --- |
| Accelerate | `W` | `RT` |
| Brake and reverse | `S` | `LT` |
| Steer | `A` `D`, or mouse | Left stick |
| Aim the nose up or down | Mouse | Left stick |
| Roll | `Q` `E` | Right stick, sideways |
| One whole roll, and a step aside | | Right stick, flicked to a side |
| Take off, climb | `Space` | `A` |
| Drift (while steering), descend, set down | `X` or right button | `B` |
| **Boost**, without any limit | `Shift` or left button | `LB` |
| **Double Boost** | `Shift` twice, quickly | `LB` twice, or `RB` |
| Cockpit view | `C` | `Y` |
| Look around while held | | `LS`, with the right stick |
| Look back while held | `B` | Down on the cross |
| Lens back behind the craft | | `RS` |
| Camera distance | Mouse wheel | |
| What the place offers | | `X` |
| Next course: Canyon Run, Coast Skim, Skyreach Ascent | `G` | Right on the cross |
| Fly to a place | `Tab` | `View` |
| Pause, resume | `Esc` | `Menu` |
| Back to the start | `R` | in the pause menu |
| Engines off and on near the hole | `V` | `X`, near the hole |
| Wings by hand, again for automatic | `N` | Left on the cross |
| Hide instruments | `H` | Up on the cross |
| Sound, full screen, save a picture | `M` `F` `P` | in the pause menu |

Every one of these can be put on another key or button in the pause menu, under **Keys and buttons**. `Ctrl` also descends in full screen in Chrome and Edge. Elsewhere it is ignored, because `Ctrl+W` would close the tab.

**Two boosts.** Boost is there whenever you want it, for as long as you want it: no meter, no cooling, near the black hole too. Press it twice, quickly, and the engines draw breath and light with a blow; how quickly is a setting. That is **Double Boost**: about twice the push of boost, and in thin air and space far more speed. It has a charge of its own, 11 seconds down in the air and up to 22 in space, which fills again within 15 seconds; the ring beside the speed shows it. Hold the second press for as long as you want it, or only tap it and it burns until the charge is gone, you brake, or you let the accelerator go. When the charge is used up you still have boost.

**Controller.** Built around the Xbox Elite Series 2; whatever the browser knows as a standard gamepad works. The stick turns the craft itself, without the lag of a pointer, and the bank leads the nose into the bend. The pause menu has a page for it: which one is connected, a drawing that moves with it, three layouts of the sticks or your own, sensitivity for turning, nose and roll, dead zones and curve, triggers, a strip to try the double press on, and vibration by strength and kind. The paddles of an Elite reach a browser as the buttons they stand for, so give them `LB` and `RB` in the Xbox Accessories app. Unplug it in flight and the flight waits for you. How strong the vibration is and how Double Boost feels are still being tuned.

**Vibration** follows what the craft really does: the shafts of its four engines, what the throttle asks and they cannot give yet, flaps in the wind, a hard bend, gusts, water close below, rock on one side, stones in the ash, the gas of the disk, a part that breaks away, an engine that limps. Level flight is quiet. In Chrome and Edge the motors in the triggers take part; where a browser offers only the two in the grips, or none, the rest works the same.

**One world.** Nox is a whole planet of 400 km radius. The valley, the volcanic coast of Last Light, the oceans, the storm deck, Low Orbit, and the black hole share one set of coordinates, so you can fly between them without a cut. Above 60 km you can also fly right round the planet, with one short fade on the way. The pause menu also flies you to the place of any still view but Portrait, and to five more down on Nox: Ember Lake, Burning Canyon, Fire Mountain, Black Coast and Open Sea.

**The fighter** was modelled in Blender for this game: 307 separate pieces and 512,000 triangles, a third of them for what shows only once a plate is gone, and four engines on wings that open in the air. Every piece has its own mass, strength and hold. A hard blow tears pieces off, and what hangs on them goes along. The craft flies on with what is left: on three engines it leans, on two it limps, with none it glides. When it breaks up, its pieces tumble, slide, burn or sink where they fall, and a few seconds later you go on from open ground near the last safe place, or from the last ring of a course.

**How it works**
- The land is generated on the graphics card around the craft, in rings that get coarser with distance. Running water has shaped it: while the page loads, rock rises, streams gather and wear their beds down, over a map 400 km square that repeats around the planet without an edge. Collisions read back the same heights that are drawn. Each pixel is lit once, however dense the mesh.
- The black hole is the same raytracer. Its picture is traced in strips over several frames and turned to follow the camera in between. Near the hole a second tracer takes over, which works from the place and the motion of your eye.
- The sea is a wind sea with a swell from far away, worked out on the graphics card from waves as they were measured in the North Sea. It breaks on the coasts and throws spray, and the engines press it down.
- Lava carries a skin of plates that drift, tear and are born again in the seams. It runs from the craters down the valleys that are there. Most volcanoes only breathe, some run, and now and then one within reach explodes: first the ground trembles, light comes before the sound, a column climbs, and when it can no longer carry itself a glowing cloud runs down the slopes.
- Burners, fires, lava and lightning are lamps that light rock, water, hull and smoke. The exposure is that of the still views. Only in deep shade, with little sky in the picture, does it open up.
- Physics runs at a fixed 120 Hz, separate from the frame rate.
- Some 470 sound files, made from some 300 recordings, are mixed while you fly. The engines and the wind are layers that follow thrust and speed, single sounds come from where they happen, and the walls of a canyon throw them back. The pause menu has a master volume and separate volumes for engines, surroundings, hull and cabin, interface, and music.
- Pictures come at an even pace, always after the same whole number of display refreshes: 60 a second on a 60 or 120 Hz screen, 72 at 144 Hz, 82 at 165 Hz, as long as the graphics card can hold it. When it gets tight, what nobody would miss gives way first (how often the sky is traced anew, the steps of clouds and smoke), then the render scale, down to 60 %, and in the end every picture takes one refresh more. All of it comes back when there is room, and the screen says so each time. You can fix the scale and the frame rate in the pause menu. With the scale fixed at 100 % and high detail at 2560 × 1600, an RTX 4070 Laptop drew 28 to 55 a second low over the land and 33 to 41 close to the hole.
- The first flight loads about 22 MB and builds some 260 shader programs, so it takes a while to begin. The browser keeps them, and later flights start much sooner. Another 14 MB of sounds and music follow while you fly.
- Flight takes about 2.5 GB of graphics memory at 1920 × 1080 and 2.9 GB at 2560 × 1600, about four times what the still views need. Three minutes after you leave it, all but 0.2 GB of the difference is given back.

## Into the Black Hole
There is no barrier around the hole. Press `Tab` and choose **Black Hole**, or fly there by hand, and keep going: over the disk, through it, past the last way out, across the horizon and on to the end.

| Near the hole | Control |
| --- | --- |
| Engines off, free fall, and on again | `V` |
| Look back while held, at what comes off | `B` |
| After the end: another craft on Nox | `R` or `Enter` |

**The disk** is gas in motion. Fly with it, against it, across it or straight through it: what counts is your speed against the gas and how dense it is where you are. The strands you see are the strands that hit you. The plasma flares of the still views burn here too, at the same places, and the hull feels them.

**The craft** is made of 307 parts. Each has its own heat, coating, strength and hold, and tears off when it can take no more. It then flies on with the gas and the gravity, and makes the sound of its size and metal. The craft steers as well as what is left of it. Damage stays until you stand on rock or ice on Nox for a few seconds, or start again. Trips from the list start in clear space only: out of the gas you fly by hand. If you are falling when you choose one, the autopilot brakes the fall first.

**The way in.** The closer you are, the harder the engines have to work just to stay. The red line on the ladder at the right is the last way out, worked out from the engines you have left. The horizon is no surface and no cut. Your clock runs on, and from there every way leads inward. The far clock and your signal show what somebody far away would see.

**How it works**
- Picture, gravity, gas, tides and clocks belong to one hole, with the spin set in the still views, Schwarzschild included. At the usual time scale it has the mass of about 277,000 suns, so the tide at the horizon is still less than one g from end to end. It grows until it breaks the craft, deep inside.
- The craft moves through the curved space of a rotating hole (Kerr geometry, in coordinates that run on through the horizon) with engines of limited force. The last stable orbit, the dragging of space, the clocks and the point of no return follow from that. None of them is a trigger.
- Close to the hole the sky is traced from where you are, in the same geometry and with the same disk as in the still views, with the shift and brightness of the light that belong to it. The gas you see around you is the gas that acts on the craft. When the graphics card runs short, the gas of the disk is traced with fewer rays. The hole itself and the sky keep every line.
- From the horizon to the end the craft's own clock counts about half a second at the usual spin. You see it in slow motion, and the instruments say how slow.
- What is simplified: you see the hole as somebody would who goes along with the craft, only more slowly. At its full speed all that lies ahead would draw together, and the hole would seem to back away while you fly at it. The gas is a painted model on its orbits, not a simulation of magnetised plasma. How much the craft can take is invented, and so is its force. The map is about 350 times smaller than the clocks imply. Sound is what hull and cockpit would pass on. What happens behind the inner horizon is unknown, and the screen says so.

## Run it on your own machine
A browser reads the files beside the page only from a server, so `index.html` cannot be opened by double click any more. With [Node](https://nodejs.org) 22 or newer:

    npm ci
    npm run play

`node tools/play.mjs pack <folder>` makes a folder with the built page and a small server, to give away: `play.cmd` starts it on Windows, `node play.mjs` anywhere. How the code is laid out, built and tested is in [DEVELOPMENT.md](DEVELOPMENT.md).
