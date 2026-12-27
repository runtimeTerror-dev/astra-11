# ASTRA: how it is built

A raytraced black hole to look at, and a world around it to fly through. It runs in a browser on WebGL 2. There is no framework: plain JavaScript modules, shaders as text in modules, one build tool (esbuild).

    npm ci            once
    npm run dev       a server that builds and reloads the page when a file changes
    npm run play      the page as it will be published, in the browser of this machine
    npm run check     finds in a second what would only show in the browser
    npm test          the checker and the tests that need no browser
    npm run build     writes index.html and build/

Node 22 or newer.

## Where things live

| folder | what is in it |
|---|---|
| `src/main.js` | starts the page and hands it the flight |
| `src/page/` | the original simulation: still views, tours, controls. It knows nothing of the flight but `setFlight` and `resume` |
| `src/base/` | numbers and vectors, where things are on the planet, clock, settings, systems, files beside the page. Takes nothing from the folders below |
| `src/world/` | land: shape, height, streaming, ground up close, the planet from far |
| `src/sky/` | traced sky, air, clouds, smoke, haze, sparks |
| `src/sea/` | water and ice |
| `src/hole/` | the black hole: its physics, its gas, the sky from close up |
| `src/craft/` | the craft: model, skin, flames, damage, pieces |
| `src/fly/` | what the hands ask for, handling, both boosts, places, trips, camera, courses |
| `src/touch/` | what the hands feel: the motors of a controller |
| `src/render/` | programs, targets, one frame, exposure, pace |
| `src/sound/` | everything that is heard in flight |
| `src/ui/` | the flight as a mode of the page, keys, menu, instruments, what is said |
| `assets/` | sounds, textures, models, served as they are |
| `tools/` | build, checker, server, tests |
| `pipeline/` | how the assets are made: the fighter out of Blender, sounds and music out of recordings, the sheets of the flames. Nothing of it runs in the page, and nobody needs it to build the page. `pipeline/craft/CONTRACT.md` says what a craft from Blender has to bring |

`something.glsl.js` holds shader text and nothing that runs. `state.js` in a folder holds what others read and one module writes. The first lines of every file say what it is.

## Rules the checker holds to

- Every name is declared or imported. No import is unused, and no file is imported twice by the same one. What is imported exists.
- A variable of another module cannot be written. Its owner gives a setter (`setGateAt(0)`), or it lives in an object (`F.jump=true`).
- What a module needs **while it loads** (constants, shader text, `const` functions it calls at once) comes from a module that does not bring it in again, not even through others. Put such things into a small module that imports little, like `base/planet.js` or `render/shared.glsl.js`. Anything needed only later, inside a function, may be imported in a circle.
- Function declarations are there from the start. `const f=()=>…` is not.
- A name of the browser that is new here goes into the list `BROWSER` in `tools/names.mjs`.
- An asset that is named has to be there, with the same capitals.

It also says which modules nothing asks for, which names nobody uses, and which functions of a shader no `main()` leads to. Those are notes and no errors.

Why the third rule: the bundle turns `const` at the top of a module into `var`. What is used too early is not an error there but `undefined`, and a program is then built without its shader text.

## A new system

A program, something to do in every frame, a file, a setting. It is one module that plugs itself in through `src/base/systems.js`, whose head names every stage it can take part in and in which order they come. Nobody else's file is touched but `src/main.js`, which gets one line: `import './sky/rain.js';`

```js
// src/sky/rain.js
// Rain on the glass.
import {asPicture} from '../base/assets.js';
import {part} from '../base/detail.js';
import {prefs,savePrefs} from '../base/prefs.js';
import {add} from '../base/systems.js';
import {craft} from '../fly/state.js';
import {gl} from '../page/observatory.js';
import {give} from '../render/draw.js';
import {flatJob} from '../render/programs.js';
import {F} from '../render/targets.js';

const drops={tex:null};let fallen=0;prefs.rain??=1;
part('rain','Rain');                            // a row of its own under Detail in the menu, level('rain') tells what was chosen
add({name:'rain',order:5,
 jobs:()=>({rain:flatJob('uniform sampler2D drops;uniform float fallen;void main(){frag=vec4(.2*texture(drops,uv*vec2(16,9)+vec2(0,fallen)).rgb,0);}')}), // then F.P.rain
 assets:['sky/drops.png'],                      // assets/sky/drops.png, there before the first picture
 async ready(P,got){
  const b=await asPicture(got.get('sky/drops.png'),'image/png');drops.tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,drops.tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,b);gl.generateMipmap(gl.TEXTURE_2D);
 },
 tick(dt){fallen=(fallen+dt*(1+craft.speed/200))%1},
 after(){if(!prefs.rain)return;gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);give(F.P.rain,{drops},{fallen:[fallen]});gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3)},
 settings:[{label:'Rain',get:()=>prefs.rain,set:v=>{prefs.rain=v?1:0;savePrefs()}}],
});
```

Its program is built side by side with the others behind the loading screen. Long shader text goes into `rain.glsl.js` beside it. `npm run check` says what is missing.

A module that is no system is just written and imported where it is needed. If nothing that `src/main.js` brings in asks for it, it is not in the page, and the checker says so.

## Keys, controller, touch

**One place knows devices.** Keys, mouse and controller end in `src/fly/hands.js`. The flight asks it once a picture with `controls()` and gets one object: throttle and brake from 0 to 1, steering, nose and roll from -1 to 1, what is held, and which boost is wanted. Nobody else asks for a key or a button. `src/ui/input.js` brings keys and mouse there, `src/ui/pad.js` the controller, read at the head of every picture and every few milliseconds between two of them.

- `ACTIONS` lists all there is to ask for, `KEYS` and `PADS` where each lies as delivered. What the player has moved is in `prefs.keys` and `prefs.pad.map`. A new action is one line in each of the three; the menu, the hints and the test find it by themselves.
- **No text names a key.** `press('boost')` from `src/ui/prompts.js` is a piece of text that turns into the sign of whatever is in the hands when it is drawn. In the page the same is `<span class="sign" data-sign="boost">`.
- **Times are those of the hand**, `e.timeStamp` of a key and `timestamp` of the controller, not those at which the page got round to it. Whether two presses are a double press depends on this, and a late picture must not decide it. The rules stand under "Two boosts on one key" in `hands.js`, their cases in `tools/test/node/tap.mjs`.
- What is held when a menu closes, a window comes back or a controller appears counts as let go until it is pressed anew.

**Two boosts.** Boost is there whenever a key asks for it, and nothing measures it. Double Boost is a state machine in `src/fly/boost.js` (`ready`, `wind`, `burn`, `fade`) with a charge of its own, `craft.energy`. All that shows it reads the same four numbers, `craft.wind` (the breath before it), `craft.punch` (1 at the blow, gone after a second), `craft.over` (how much of it there is) and `craft.energy`, and the events `{type:'over', step}`. Nobody keeps a clock of his own, so flame, lens, sound and motors meet in the same picture.

**On the screen** the ring of Double Boost is `src/ui/charge.js`, a function of the moment and nothing else: `tools/test/panel/charge.html` shows all its states side by side. `src/ui/glyphs.js` draws the signs of the buttons, for the page and for the canvas.

**The menu of a halted flight** is a frame with four pages. `src/ui/pages.js` says how one gets about in it with a controller, with keys alone or with a mouse. `menu.js` fills places and settings, `keypage.js` the table of keys and buttons, `padpage.js` the page of the controller, out of the parts in `widgets.js`, and `padart.js` is the drawing that moves with the real one. A new setting for the hands is one line in `padpage.js` and its value as delivered in `src/base/prefs.js`. `npm test -- panel` sets every one of them, loads the page anew and gives them back. What only a laid out page can show the browser is asked for, `tools/test/scenes/panel.mjs`: with `ONLY=laid` that in seven sizes nothing lies over anything else, is cut off, or jumps when the hands change over, with `ONLY=reach` that the cross reaches everything and never leaves the sight. While the page loads each of them is drawn once, unseen (`faint`), or the first halt of a flight would wait for the browser; `tools/test/panel/first.mjs` measures that.

**Touch** is a system like the others, `src/touch/`:

| file | what is in it |
|---|---|
| `touch.js` | reads the flight into one flat state, every .045 s, every .021 s while something has strokes, every picture while a blow is under way; and says which event is which blow |
| `layers.js` | what goes on: engine, pull, bend, air, water, walls, ash, gas, a limping engine. Each a small function of that state with a rhythm of its own |
| `blows.js` | what happens once: each a rhythm in lines of `[seconds, heavy, light, left trigger, right trigger]` |
| `desk.js` | the rules between them: a blow makes room for itself, the stronger of two is felt, a hand gets used to what stays the same |
| `motors.js` | what the four motors make of an order, and what order makes them shake as wanted |
| `send.js` | the way to the browser: one order at a time, at most one in 50 ms over Bluetooth, all still on pause, blur and hidden page |

A new blow is one line in `blows.js` and one in `event` of `touch.js`. What it feels like only a hand can say. What a test can see it does see (`npm test -- touch`): that Double Boost has its silence, its blow in all four motors at the moment of the light, its gap and its second wave, that a long quiet flight leaves the hands in peace, and that nothing is sent when it is switched off or the keys are in the hands.

**Without a controller at hand** `tools/test/simpad.mjs` is one: it answers for `navigator.getGamepads` as Chrome does and writes down what its motors are told. `open`, `launch` and `fly` take it as `early:simPad()`, then `__pad.stick('left',.5,0)`, `__pad.tap(4)`, `__pad.sent`. `tools/test/moment.mjs` flies one Double Boost at a named place with it, picture by picture, and `moment.py` lays pictures, push, flames, lens, motors and sound over each other on one line of time. That sheet is the way to judge a change to any of them.

## Files beside the page

Everything under `assets/` is served as it is. A system names in `assets` what there is no flight without, all else is asked for with `load('sound/idle.ogg')` from `src/base/assets.js` when it is wanted. A file that does not come is asked for three more times. If one of the first kind stays away, the flight does not begin and the screen says why. Without a recording it begins all the same. The checker compares every such name with the folder. The build writes a table of all files with their size and a hash of what is in them into the script, and the hash goes into the address, so an old copy in a cache is never used for a new file. The addresses work from any folder the page is served from. What lies in `assets/test/` is there for test pages only. Without a server, from a disk, a browser gives the page no such files.

`tools/dev.mjs` and the published page serve the same files. Nothing is packed or converted here: that is done before, and the recipe belongs beside the file, with where it is from and under which licence.

## What a first visit waits for

Some 260 programs are built behind the loading screen, and that is most of the wait: Direct3D needs 80 seconds of processor time for them on a quiet machine, side by side about seven by the clock. `src/render/programs.js` hands them over, `prepareFlight` in `src/render/frame.js` goes on with each part as soon as its own are there. Four rules keep it so:

- **What is long paints one picture.** Direct3D builds a program that paints several twice, the second time on the thread that draws, and until that is over nothing of the page moves, the loading bar included. `src/render/pair.js` packs two pictures into one, what is short goes into a program of its own. `npm test -- letters` fails when a program of more than 8,000 letters breaks this, or when one holds more than 25,000 words.
- **A great function is called at one place.** The time grows with more than the square of the length, and every call is written out. So choose the arguments first and call once. A small loop round the one call does the same where its count is known to the card only (`i<4+min(0,int(cam.w))`); inside another loop it costs more than it saves. `node tools/test/weigh.mjs name` says what a change is worth, `node tools/test/unfold.mjs name` where the words come from.
- **Nothing is built in flight.** Every program paints one point while the page loads, so the driver has done its part as well. Something new gets this by itself if it comes through `jobs()`. `node tools/test/late.mjs` flies a tour and names whatever is built all the same.
- **The browser keeps a program for the next visit for certain only if Direct3D had to add something at its first draw.** A flat value in the vertex shader is enough. Long ones of one picture get it by themselves, for others `weigh.mjs` says so, and the name goes into `WEIGHTY`.

`LONG` in `programs.js` says how long each of them takes. The order in which they are built and the loading bar go by it, and `node tools/test/weigh.mjs` prints it anew.

## Build

`npm run build` writes `index.html` and `build/astra-<hash>.js` into the project folder, `node tools/build.mjs <folder>` into another one, with `assets/`, `mobile/` and `preview.jpg`, ready to be served. The source map goes to `.maps/`, which is not published. `index.html` and `build/` are in the repository, because GitHub Pages serves the branch `main` as it is. `--plain` leaves the script readable. Shaders go in as they were written: comments and all, the text the card gets is the text in the source.

`node tools/play.mjs pack <folder>` makes a folder to give away: the built page and a little server, started by `play.cmd` or `node play.mjs`. The page cannot be opened as a file, because its sounds and pictures lie beside it. While it is open the server writes `flight.log` beside itself: where the craft is, which detail, size and rate are chosen and in use, and every picture that took over 80 ms. It asks the page's own `astra.where()` (`src/ui/where.js`). Nothing of that leaves the machine, and the published page writes nothing.

## Tests

`npm test` runs the checker, builds a test page, and runs what is in `tools/test/lab` side by side in Node, in about a minute. `rig.mjs` is the flight as pure logic (physics, damage, trips, camera) over flat land, `page.mjs` is the whole page in a browser that draws nothing: every call to the card, the canvas and the sound is taken and checked for numbers that are none. A test prints what it saw, and that has to be what lies in `tools/test/lab/right`. When a change is meant to change it, look at the difference and keep it: `npm test -- keep rest`. `npm test -- all` adds the long ones, `npm test -- rest trip` runs single ones. A file in `tools/test/node` is a test that judges itself, by its exit code.

The page lab can also record: `boot({record:true})` keeps every call of a frame in `P.calls`. With fixed dice two builds can be compared call by call, which finds a change that no picture shows.

`npm test -- browser` starts the page in Chrome on the graphics card, flies, goes to the hole and back, and lists every error.

A test page has `window.A`: `A.s` the settings of the still views, `A.gl`, `A.preset(i)`, `A.flight`, and `A.flight.T` with every name of every module, exported or not, always as it is now. Variables and functions can be set, so a test can put its own function in place of one of ours. Where two modules use the same name, `T.of['hole/abyss.js'].name` says which. In a script of your own:

```js
import {open,takeoff,done} from '../next/tools/test/browser.mjs';
const c=await open({w:1920,h:1080});               // builds the project and opens it
if(await takeoff(c)){                              // still page, then into flight
 await c.ev("A.flight.T.travel(6)");               // runs in the page
 await c.shot('there.jpg');
}
await done(c);
```

Run everything that uses the card through `node tools/test/turn.mjs [alone|short] [seconds] node script.mjs`. It takes turns with whoever else is on the card: `alone` waits for a time without others, for measuring, `short` is for the small pages.

These are ready made, in `tools/test/`. The head of each says how it is called:

| script | what it answers |
|---|---|
| `fly.mjs` | the director: goes to places, holds keys, sets the lens, takes pictures and strips of pictures, exchanges the text of a shader, measures what each program costs on the card and each part on the processor, and how evenly pictures come. Most work begins here |
| `scenes.mjs` | nine scenes as films that can be taken again at any time: take-off, a journey, the hole, ocean, coast, lava, eruption, glowing cloud, ash. For laying two versions side by side |
| `small.mjs` | a new shader in a small page of its own, in seconds, before it goes into the great one |
| `programs.mjs` | do all programs build on the real card, with how many textures, and how long does each take on a first visit |
| `same.mjs` | is the picture still the same, to the last bit, after work that must not change it |
| `stages.mjs` | is every stage of a system asked, in the right order, with the card in the state it promises |
| `stills.mjs` | are the thirteen still views the same as in an older page: clock and dice are held, every view is filmed at the same moment, also after a flight. `FILE=<old page.html>` films the old one, `same.mjs <a> <b>` compares the two folders |
| `visit.mjs` | what a first visit waits for: every program that is built behind the loading screen, how long, on which thread |
| `weigh.mjs` | how long does Direct3D build at each program, on which thread, and will the browser keep it. Without the card and without a turn |
| `late.mjs` | a tour through everything a flight can meet: is any program still built, and which pictures come late |
| `twin.mjs` | the old and the new text of a program at the same draws of one flight, compared as numbers: for changes that must not show |
| `memory.mjs` | does the flight leave anything behind, after ten times in and out |
| `music.mjs` | levels, crossfades and silence of the music, in numbers |
| `moment.mjs`, `moment.py` | one Double Boost at a named place, picture by picture, with flight, sound and motors on one line of time |
| `even.mjs`, `firsts.mjs` | does anything stand still at the first boost, the first gas, the first menu |

- `PROJECT=<folder>` opens another copy of the project, `FILE=<page.html>` a single old page.
- `CUT='[["old text","new text"]]'` changes the sources on their way into the build, to try something without touching a file. Imports and exports that the new text needs are put in by themselves.
- `A=<page or folder> B=<page or folder> node tools/test/shaders.mjs` compares all shader programs of two builds, text for text.
- `node tools/test/flat.mjs out.html` joins all modules into one closure again, for old scripts that change the text of the page.
- `node --import file:///<this folder>/tools/test/old.mjs <script>` runs an old script that imports `lib.mjs` or `cdp.mjs` on this project.

## Several people at once

`git worktree add ../work/<name> -b <name>` gives a copy of its own. `node_modules` is found in a folder above, or copied. Merge into `main` in one place, and run `npm run check` and `npm test` after every merge: two changes that are right by themselves can still take away a name from each other.

## Publishing

`npm run build`, look at it through a server (`npm run play`), commit `index.html` and `build/` together with the sources. GitHub Pages serves `main`. The page asks no other host for anything.

Its address is `homepage` in `package.json`: the build writes it into the head, for the card that is shown where somebody shares the page. The script of the page committed there last stays in `build/` for one more publication, because a browser may still hold that page; the build takes the older ones away.
