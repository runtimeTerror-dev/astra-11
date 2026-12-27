// Runs a test script from the time before the modules on this project, unchanged:
//   PROJECT=<this folder> node --import file:///<this folder>/tools/test/old.mjs <script.mjs> ...
// Its lib.mjs and cdp.mjs are the ones of this project then, which build a test page. CUT works on the sources, and the
// names that hole/more.mjs adds are there anyway.
import {registerHooks} from 'node:module';import {fileURLToPath} from 'node:url';
process.env.PROJECT||=fileURLToPath(new URL('../..',import.meta.url)).replaceAll('\\','/').replace(/\/$/,'');
registerHooks({resolve(what,from,next){return /(^|\/)(lib|cdp)\.mjs$/.test(what)&&!from.parentURL?.includes('/tools/test/')?{url:new URL('browser.mjs',import.meta.url).href,shortCircuit:true}:next(what,from)}});
