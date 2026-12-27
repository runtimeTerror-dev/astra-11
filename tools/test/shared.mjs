// Where the tests keep what they share. Several copies of the project on one machine use one graphics card, so they look
// for the folder above them that takes the turns (hole/turn.mjs, slots). Without one each project has its own, .test.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
export const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'../..');
export const SHARED=(()=>{for(let d=ROOT;;){const up=path.dirname(d);if(up===d)break;d=up;if(fs.existsSync(path.join(d,'hole/turn.mjs')))return d}
 const own=path.join(ROOT,'.test');fs.mkdirSync(own,{recursive:true});return own})();
