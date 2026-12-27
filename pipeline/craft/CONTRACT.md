# What a model of the craft has to be like

For whoever builds a craft for ASTRA in Blender. The page flies any model that follows this: its hinges, engines, lamps, displays, weak spots
and the points it stands on are all read from the file, nothing of them is written into the code. The exporter, the loader, the damage, the
lens and the sound rely on what stands here.

One command goes the whole road, on the processor alone, some 3 minutes for 390,000 triangles:

```
node pipeline/craft/make.mjs craft.blend out/ pictures=baked/        checks, exports, looks at it from all sides, packs, makes the sheets small, tries whether the page can fly it
node pipeline/craft/take.mjs out/                                    puts it into assets/craft, where the page takes it from
npm run play                                                         flies it
```

| in `pipeline/craft` | |
|---|---|
| `check.py` | says what is wrong with a model: `NO` is a mistake, `hm` a doubt. Run it often, it takes a minute at most: `blender -b craft.blend --python-exit-code 3 --python check.py` |
| `export.py` | writes `fighter.bin`, `fighter.json` and the hard edges of both sheets |
| `sight.mjs` | finds out which triangles nobody can see while the craft is whole, from outside or from the seat, with wings, legs, flaps and petals wherever they can be. The page leaves those out until a plate goes. Also which plates keep the sky from what lies under them, and at the end behind which pieces one looks right through the craft once they are off |
| `order.mjs` | puts the triangles of each piece in such an order that the card works out every corner about once, not twice. Same picture, a cheaper hull |
| `pack.py` | makes `fighter.pack` out of the `.bin`, a fifth as large |
| `pictures.py` | makes the baked pictures small, and the one that says how far the next hard edge is |
| `take.mjs` | tries a finished folder and copies it into the page. Nothing is copied when the page cannot fly it |

What is there to see: `SHOW=air,near,seat,torn,stand,wings,engines node tools/test/turn.mjs 150 node tools/test/fly.mjs tools/test/scenes/craft.mjs out`
takes the pictures one judges a craft by.

## 1. Axes, units, place

- Metres. **+X right, +Y nose, +Z up.** The exporter turns that into the game's axes. Never scale or turn it by hand, apply the scale of all objects.
- **The origin is the middle of mass.** The craft turns about it and the lens looks at it.
- **The file is saved with the wings open and the skids folded**, as one sees it nearly all the time. The light under the skin is worked out like that.

## 2. Size

| | limit |
|---|---|
| length | 12.5 m, nose at most 7.4 m ahead of the origin, mouths of the nozzles at most 4.6 m behind it |
| width | 10 m. The shadow map is 13.4 m wide with 6.5 mm to a point, and grows with a larger craft |
| height | 3.8 m |
| triangles | 480,000 with all modifiers, see 7 |

- **Behind and above the craft goes the lens**, 15.5 m back and 3.4 m up, and beside rock it comes in to 6.2 m from the origin. So what lies behind y = 0 and within 30 degrees of the middle plane may not be further than **5.0 m from the origin**. Wing tips far out may.
- Rings have a radius of 15 m and more, arches and canyons leave more room than that.
- It stands on its `skid` sockets with the wings shut: nothing may hang lower than they are then.

## 3. The view that counts

From (0, -15.5, 3.4), with a vertical angle of 62 to 79 degrees and 1600 points of height, **one point on the screen is 12 to 16 mm on the craft**, at the closest 5 mm. So:

- Steps, gaps and bolts below 10 mm do not show from behind. Gaps between panels **12 to 20 mm wide** and 20 mm deep read as lines, 6 mm flicker or vanish: leave those to the baked slopes.
- Real geometry for everything that changes the outline or throws a shadow of 15 mm and more.
- From the seat the frame of the canopy, the hood and the nose are half a metre to 7 m away: 1 mm shows there.

## 4. Names and properties

Every piece that can come off is one mesh object with these custom properties (`o['kind'] = 'plate'`):

| property | what | needed |
|---|---|---|
| `kind`, `system` | see 5 | always |
| `parent` | name of the piece it hangs on. When that one goes, this one goes along. The keel has `''` | always |
| `joint` | name of the hinge that moves it, without the word `joint `. Empty for the hull | for all that moves |
| `mass` | kg. Left out: area times a usual weight | for heavy things |
| `hold` | how firmly it sits, 1 normal, .4 a lamp, 3 an engine mount. Left out: by kind. What carries more than one engine is made to hold half as much again as the firmest that hangs on it: of two pieces that a blow has loosened the heavier goes first, and one blow would take all four wings with their frame | no |
| `out` | (x, y, z), the way it looks outward. Left out: from its faces. Give it for closed bodies: flaps, tips, petals | for closed plates |
| `seat` | (x, y, z) where it is held, it bends about that. Left out: where it meets its parent. For petals it is a point on their own hinge | petals |
| `hinge` | (x, y, z), the axis a petal turns about at its `seat`. Which way is open the page sees from `out` | petals |
| `of` | instead of all the above: this object is a part of the piece named here and is joined to it on the way out | for small parts |
| `tear`, `tear_plane` | a piece that **tears** instead of coming off at a joint: its parent's name, and (x, y, z, d), the normal pointing out along the piece, d = normal · a point on the line. The page frays the edge there | wing spars, fins, crest |
| `over`, `mode` | on an `of` object that shows **only when another piece has gone**: that piece's name, and `mode` 5 = the torn stub that stays on the parent, up to the tear line, 1 = anything else that must not be there before | with every `tear` |
| `ram_from`, `ram_to` | (x, y, z), the two ends of a ram with the wings open, on the hull and on the wing. The tube has no `joint`, the rod that of the wing, and both have both ends. The page aims them | rams |
| `pilot` | 1: it sits in the seat from outside and is out of the picture from the seat | the pilot |
| `touch` | 1: may touch what moves past it, `check.py` leaves it out | hinge barrels |

- Names: plain English, left and right spelled out: `left upper fore cowl top`. No two alike, no `.001`. The announcements on screen and the sound use the last words.
- Objects without `kind` and without `of` are not exported: lights, floors, lenses, what is only there for the bake.
- **Triangulate as the last modifier**, or the baked slopes will not fit.
- Parent objects in Blender as you like. Only `parent` and `joint` count.

**Materials** say what a surface is:

| property | what |
|---|---|
| `class` | a number, see below |
| `sheet` | 1: its look comes from the hull's sheet, 2: from that of the works, 0: the page makes it |
| `coat` | 1: painted, burns off and shows bare metal under it. 0: bare metal, ceramic, rubber, cloth |
| `tone` | 0 to 255, 128 as it is: darker or lighter. For displays, which one it is |
| `look` | what it looks like without a picture: red, green, blue (linear), roughness, 1 for metal. For the classes 1 and 10. Without it the page paints everything dark grey |

| class | name | what the page does with it |
|---|---|---|
| 1 | PAINT | everything ordinary with a sheet: colour, metal, roughness all from the pictures |
| 12 | HOT | outside of the nozzles and hot metal near them: glows with the temperature of its engine. On a piece whose `system` is no engine it is a radiator and glows between its fins with the heat of all four: there the red of `orm` says how deep a place lies within ten centimetres, .62 and more is dark, .05 shines most |
| 5 | CORE | inside of the nozzle, throat, face of the turbine: lit by the fire |
| 4 | GLASS | clear panes. Single sheets, no thickness, no picture |
| 6, 7, 16, 8 | STRIP, BEACON, LAMP, LIFT | white light strips, flashing lamps (red on the left, white on the right), headlights, plates that glow while it hovers |
| 10 | CABIN | everything inside the cockpit: gets the light of the displays |
| 11 | SCREEN | displays. `tone` 0 left, 1 middle, 2 right, 3 the row of warning lights |
| 23 | RIB | bare structure under the skin, seen from both sides |

For what lies inside and has no sheet the page's own materials are there: 0 CARBON, 3 GUN (dark metal), 9 METAL, 13 RUBBER, 14 CLOTH, 15 COPPER, 18 STEEL, 21 FELT, 24 PRIMER (green), 25 FOIL (gold), 26 LOOM (cables), 27 TANK. 2, 17, 19, 20 and 22 are not for models.

## 5. Pieces

240 to 330 of them. Fewer than 200 look like a toy breaking, many more cost time without showing.

| system | what | kinds, and how many |
|---|---|---|
| `hull` | the keel, one beam from nose to tail that never comes off, 900 to 1500 kg. Frames, tail | 1 `keel`, 8 to 20 `frame`, 30 to 40 `plate` |
| `engine0` upper left, `engine1` upper right, `engine2` lower left, `engine3` lower right | machine, shell, nozzle | `engine` twice: the heavy core (500 to 700 kg) and the fan, 8 to 12 `cowl` (the foremost is the intake lip), 1 ring and 10 to 12 petals of kind `nozzle`, `pipe` |
| `steer` | the four outer wings with flaps, tips, fins, rams | 4 spars (`vane`), per wing 6 to 12 `plate`, 1 or 2 `flap`, tip, fins |
| `lift` | lift plates, skids, inner wings | |
| `cool` | radiators, heat exchangers and their pipes | |
| `sense` | nose, eyes, aerials, lamps | |
| `canopy` | panes, frame, tub, seat, panel | `glass`, `frame`, `cabin` |
| `shield` | emitters that carry the shield | 4 to 6, spread over the hull |

Kinds: `keel frame plate vane fin flap cowl nozzle engine glass lamp aerial cabin pipe door`. Each has a heat it can bear, a stiffness and a sound of its own.

- All masses together **8,500 to 11,000 kg**.
- Every piece hangs on the keel through its `parent` chain: plate on frame, frame on keel, petal on ring, ring on engine, engine on spar, spar on keel. **A wing that comes off takes its engine along.**
- A piece is a thing a hand could take off: whole panel, whole petal. The page does the tearing, bending and burning.

## 6. Under the skin

Every plate, cowl, door and pane that can go shows what lies behind it:

- A ledge it sat on (15 to 30 mm wide), ribs every .4 to .7 m, and between them pipes, looms, tanks, boxes. Behind that **a dark wall or the plate of the other side**, never the open air: one must not look through the craft. `sight.mjs` takes every piece off alone and names those where one does, with the place and the side it is seen from. For a whole engine or a frame that is no fault.
- Under the cowls the whole engine. It belongs to the piece `... engine`, not to the cowls.
- Under the panes the tub is closed, floor to sill, also round the feet and the stick. Under the frame there is a sill.
- Wings have two skins, between them spars and ribs, open at the root.
- Plates are real plates: outer face, rim turned inward by 20 to 25 mm, open at the back.
- Little texture is enough here, 150 points a metre.
- Nothing of it may stick out through the skin with the wings open, shut or on the way.
- **What tears.** Wing spars, fins and crest tear 0.1 to 0.3 m outside their root: `tear` and `tear_plane` on the piece, and the stub, a short copy of its root that reaches 10 to 30 mm past the line, `of` the parent, `over` the piece, `mode` 5.

## 7. Budget and sheets

| | limit |
|---|---|
| triangles in Blender, modifiers applied | 480,000. The exporter splits every side longer than .23 m on what bends |
| what `sight.mjs` prints: in all / can be seen while whole | 750,000 / 500,000 |
| longest side | 1.2 m |
| hinges | 48. Petals share one per ring |

**Two sheets of 4096 x 4096**, both square, a power of two, best alike in size:

| sheet | what is on it | points a metre |
|---|---|---|
| 1 `hull` | skin of fuselage and wings, every place laid out once: left and right are not the same | what one sees 230 to 320, what is hidden 80 to 140 |
| 2 `works` | one engine with cowls and nozzle, **shared by all four**, hinges, inside structure, cockpit | nozzle and cockpit 420, cowls 310, engine 250, inside 100 to 150 |

- `check.py` asks for 240 points a metre in the mean of each sheet, hidden things and all. In a picture 1600 points high a metre of the craft is about 90 points from the usual place behind it and 220 from the nearest (6.2 m). From the seat the panel is ten times that, so what has to be sharp there is drawn by the page.
- `pictures.py` packs `orm` half as fine as the rest: leave nothing in it that has to be sharp. An edge between paint and metal belongs into `base` as well.
- The UV map for them is called `sheet`, 0 to 1, no overlap except things that share on purpose, 8 points between islands. A second one called `metres` is optional: place on the surface in metres, for scratches and burns. Displays need it, see 10.
- Pictures: `hull_base.png` (sRGB, no light in it; paint .03 to .50 linear, the light plates .37 to .46 and the dark ones about .09; metal .03 where it is burnt to .80 where it is polished), `hull_orm.png` (red how open within half a metre, green roughness .15 to .95, blue metal 0 or 1), `hull_bump.png` (tangent space, MikkTSpace, green up as Blender has it), and the same for `works`. A sheet may be missing, and so may both: the page then makes the look itself.
- What shines is said by the class of a material, not by a picture. Heat stains of the nozzles belong into `base`. What damage does (soot, bare metal, glow) the page lays on top.
- Mirrored engines: letters on them come out mirrored, so put none there.

## 8. What moves

A hinge is an Empty named `joint <name>` with `type='joint'`, `along=(x,y,z)` its axis, `drive`, and `parent=<name>` if another hinge carries it. `drive` is a list of `what:degrees`, right hand about `along`, as Blender's own rotation shows it.

| drive | what moves it |
|---|---|
| `wings:<degrees from open to shut>` | the wings, shut on the ground, open in the air |
| `pitch: roll: yaw: brake:` | flaps, at full deflection of the stick, the pedals and the brake |
| `hover:` | flaps and the legs of the skids: near the ground and slow. A leg may carry a foot with a hinge of its own |
| `gas:-6 burn:9` | petals, each about its own `hinge`: they close with thrust and open with the burner |
| `spin:1` | fans, with the shaft of their engine |
| `stick:14`, `lever:-38` | the pilot's hands: degrees at full deflection, or 1 for what is usual |

- **On the way from open to shut (11 steps) nothing may touch**: 15 mm of room, more is better.
- Shut, upper and lower engines stay 50 mm apart. The axes of the nozzles are parallel to the nose within 1 degree in both positions, and the exhaust (radius of the mouth, 9 m long) goes through nothing.

## 9. Sockets

Empties with `type` and, where a way counts, `along`. `joint` if they move, `piece` = the piece they are lost with.

| type | how many | what |
|---|---|---|
| `engine` | 4, named `engine 0` .. `engine 3` in the order above | middle of the mouth, `along` the way the exhaust goes, `radius` clear radius, `piece` the core, `ring` the nozzle's ring, `lip` the intake lip |
| `intake` | 4 | middle of the intake, `along` the way it looks, `radius` |
| `seat` | 1 | **the pilot's eyes**. From there the page draws the view from the seat, 7 cm higher and 4 cm further back so that the nose is seen over the hood: 25 cm over this place have to be free |
| `hood` | 5 | along the upper edge of the glare shield as the pilot sees it. The figures on the glass keep clear of them |
| `headlight` | 1 or 2 | |
| `beacon` | 4 | wing tips |
| `lift` | 4 | where the hover jets blow down |
| `flood` | 3 to 7 | small lamps with `rgb`. Those inside the cabin light the cabin, those outside the skin beside them, in space and in the shade. Without one outside the page sets four of its own over the engines and the roots of the wings |
| `tip` | 4 | rearmost points of the wing tips: vapour trails |
| `thruster` | 8 to 12 | small jets at the ends, `along` the way they blow |
| `skid` | 3 or 4 | **what it stands on**, where the feet are with the legs down and the wings shut |
| `touch` | 10 to 14 | points that hit rock: nose, chin, belly, crest, tail, wing tips, engines |
| `hardpoint` | 0 to 4 | optional |

## 10. Cockpit

- Eye to the middle display .70 to .85 m, its middle 28 to 36 degrees below the horizon, the hood below 12 degrees.
- **Nothing within .15 m of the eye**, head rest included. No bar of the canopy within 8 degrees of straight ahead, none wider than 5 degrees within 35.
- Three displays, 4:3, about .24 x .18 m, flat, UV map `metres` 0 to 1 over the glass from the bottom left. Optional a fourth, a row of warning lights, 2:1.
- A stick and a lever, each with its hinge.

## 11. Light must not leak

A slit through which one sees daylight is a bright line on the inside. Behind every gap between plates a flange or a rib, 30 mm wide at least. Rims of neighbours overlap in depth or have a frame behind them. The nozzle is closed in front by the face of the turbine, the intake at its back by the fan and a wall. Faces look outward: a sheet seen from both sides needs two, or class RIB.

## 12. What the check does not see

Light through closed skin, slopes bent by a wrong bake, letters that come out mirrored, ends of rams that miss, and anything about looks. Fly it.
