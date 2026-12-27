// The page first. Then the flight, which takes the picture over while somebody flies.
import {setFlight} from './page/observatory.js';
import {START} from './fly/state.js';
import {placeCraft} from './fly/sim.js';
import {flight} from './ui/flight.js';
import './fly/machine.js';
import './world/winds.js';
import './render/grains.js';
import './render/aura.js';
import './render/rush.js';
import './craft/scald.js';
import './craft/jets.js';
import './craft/wash.js';
import './craft/puffs.js';
import './craft/ill.js';
import './craft/trails.js';
import './craft/mist.js';
import './world/volcano.js';
import './sea/wash.js';
import './sea/drops.js';
import './sea/shore.js';
import './render/jump.js';
import './sea/slap.js';
import './world/seethe.js';
import './fly/bombs.js';
import './craft/wreck.js';
import './ui/sights.js';
import './touch/touch.js';
import {where} from './ui/where.js';

placeCraft(START,0);
setFlight(flight);
globalThis.astra={where}; // for whoever tries the page: tools/play.mjs writes it into its log
