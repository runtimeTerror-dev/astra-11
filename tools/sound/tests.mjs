// The acceptance tests that can be measured without an ear: plays what they need and counts.  node tools/sound/tests.mjs [tag=t] [test numbers...]
// Wants a Python with numpy, scipy, soundfile, soxr: PYTHON=path/to/python. The takes stay in .test/sound/<tag>.
import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';import path from 'node:path';
const here=path.dirname(fileURLToPath(import.meta.url)),args=process.argv.slice(2),tag=(args.find(a=>a.startsWith('tag='))||'tag=t').slice(4),N=args.filter(a=>/^\d+$/.test(a)).map(Number),want=n=>!N.length||N.includes(n);
const bus=new Set,plain=new Set;if(want(1)||want(2)){bus.add('ramp')}if(want(2))bus.add('glide');for(const [n,l] of [[3,'hover cruise boost idle orbit storm'],[4,'idle hover cruise full boost canyon seat orbit surf lava disk'],[5,'cruise full boost'],[6,'cold idle hover cruise full boost canyon surf lava column orbit disk storm']])if(want(n))for(const k of l.split(' '))plain.add('held-'+k);
if(want(6))for(const k of ['valley','canyon','burner','events'])plain.add(k);if(want(3)||want(6))for(const k of ['valley','coast','storm','void'])plain.add('still-'+k);if(want(7)){bus.add('stop');for(const k of ['events','ten-hit','ten-land','ten-burner'])plain.add(k)}if(want(9))plain.add('burner');if(want(10)){bus.add('held-full');bus.add('held-burn60')}for(const b of bus)plain.delete(b);
const run=(cmd,a)=>spawnSync(cmd,a,{stdio:'inherit'}).status;
if(!args.includes('again')){if(bus.size)run(process.execPath,[path.join(here,'render.mjs'),...bus,'only=engine','tag='+tag]);if(plain.size)run(process.execPath,[path.join(here,'render.mjs'),...plain,'stems=none','tag='+tag]);
 // The engines' colour and strength drift by themselves. What they do on the whole, three flights tell and not one.
 const more=[want(1)&&'ramp',want(10)&&'held-full',want(10)&&'held-burn60'].filter(Boolean);if(more.length)for(const s of [2,3])run(process.execPath,[path.join(here,'render.mjs'),...more,'only=engine','seed='+s,'tag='+tag+'/seed'+s])}
process.exit(run(process.env.PYTHON||'python',[path.join(here,'analyse/tests.py'),path.join(here,'../../.test/sound',tag),...N.map(String)]));
