// From Blender into the page, in one go:   node pipeline/craft/make.mjs <model.blend> <folder> [pictures=<folder>] [take] [anyway]
// Checks the model against CONTRACT.md, exports it, finds out what of it can be seen, puts its triangles in order, packs it and makes its sheets
// small, all into <folder>, then tries whether the page can fly it and what a blow does to it.
//   pictures=  where hull_base.png, hull_orm.png, hull_bump.png lie and the same for works. Without it the page makes the look of everything.
//   take       puts it into assets/craft at the end, as take.mjs does
//   anyway     goes on although check.py found mistakes, or a blow does not do what it should
// Runs on the processor alone, some 4 minutes for 390,000 triangles. Blender 4.5 and a Python with Pillow, NumPy and SciPy are found
// in a folder tools beside the project or above it, or through BLENDER and PYTHON.
import fs from 'node:fs';import path from 'node:path';import {spawn} from 'node:child_process';import {fileURLToPath} from 'node:url';
const HERE=path.dirname(fileURLToPath(import.meta.url)),ROOT=path.join(HERE,'../..'),[,,blend,folder,...rest]=process.argv,has=k=>rest.includes(k),pictures=rest.find(r=>r.startsWith('pictures='))?.slice(9);
if(!blend||!folder){console.log(fs.readFileSync(fileURLToPath(import.meta.url),'utf8').split('\n').filter(l=>l.startsWith('//')).map(l=>l.slice(3)).join('\n'));process.exit(1)}
function find(env,...ways){
 if(process.env[env])return process.env[env];
 for(let d=ROOT;;d=path.dirname(d)){
  for(const w of ways){const [dir,...more]=w.split('*'),at=path.join(d,'tools',dir);if(!more.length){if(fs.existsSync(at))return at;continue}
   const up=path.dirname(at+'x'),name=path.basename(at+'x').slice(0,-1);if(fs.existsSync(up))for(const e of fs.readdirSync(up)){const p=path.join(up,e)+more[0];if(e.startsWith(name)&&fs.existsSync(p))return p}}
  if(path.dirname(d)===d)return null;
 }
}
const blender=find('BLENDER','blender/blender-4.5*/blender.exe','blender/blender-4.5*/blender'),python=find('PYTHON','py/Scripts/python.exe','py/bin/python');
const out=path.resolve(folder),model=path.resolve(blend);fs.mkdirSync(out,{recursive:true});
const run=(what,exe,args,env={})=>new Promise(done=>{
 console.log('\n'+what);const t=Date.now(),p=spawn(exe,args,{env:{...process.env,...env}});let tail='';
 const say=b=>{const l=(tail+b).split(/\r?\n/);tail=l.pop();for(const s of l)if(s.trim()&&!/^(Blender 4|Read blend|Read prefs|Blender quit|Info:)/.test(s))console.log('  '+s.slice(0,400))};
 p.stdout.on('data',say);p.stderr.on('data',say);p.on('error',e=>{console.log('  '+e.message);done(1)});p.on('close',code=>{say('\n');console.log('  '+((Date.now()-t)/1000).toFixed(0)+' s'+(code?', ended with '+code:''));done(code)});
});
const stop=t=>{console.log('\n'+t);process.exit(1)},inBlender=(script,...args)=>['-b',model,'--python-exit-code','3','--python',path.join(HERE,script),...(args.length?['--',...args]:[])];
if(!blender)stop('No Blender found. Set BLENDER to it.');if(!python)stop('No Python found. Set PYTHON to one with Pillow, NumPy and SciPy.');
if(await run('Is it what CONTRACT.md asks for?',blender,inBlender('check.py',path.join(out,'check.json')))&&!has('anyway'))stop('Nothing was exported. With "anyway" it goes on in spite of this.');
if(await run('Out of Blender',blender,inBlender('export.py',out,'fighter')))stop('The export failed.');
if(await run('What can be seen of it?',process.execPath,[path.join(HERE,'sight.mjs'),out,'fighter']))stop('That failed.');
if(await run('Neighbours one after the other',process.execPath,[path.join(HERE,'order.mjs'),out,'fighter']))stop('That failed.');
if(await run('Packed',python,['-I',path.join(HERE,'pack.py'),out,'fighter']))stop('Packing failed.');
if(pictures&&await run('Sheets',python,['-I',path.join(HERE,'pictures.py'),path.resolve(pictures),out]))stop('The sheets are not right.');
if(await run('Does it fly?',process.execPath,[path.join(ROOT,'tools/test/node/craft.mjs'),out]))stop('The page cannot fly it.');
if(await run('And does it break as it should?',process.execPath,[path.join(ROOT,'tools/test/node/torn.mjs'),out])&&!has('anyway'))stop('It does not. With "anyway" it goes on in spite of this.');
if(has('take')){if(await run('Into the page',process.execPath,[path.join(HERE,'take.mjs'),out]))process.exit(1)}
else console.log('\nInto the page with:  node pipeline/craft/take.mjs '+out);
