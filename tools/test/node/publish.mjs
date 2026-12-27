// What a publication leaves behind. The script of the page published last stays beside the new one, because a browser may still hold that page, and
// a page whose script does not come says so and offers to load it again. Its head names this page and no other.
import fs from 'node:fs';import path from 'node:path';import {execFileSync} from 'node:child_process';import {build,staying,ROOT} from '../../build.mjs';import {home} from '../../check.mjs';
const is=(what,a,b)=>{const [x,y]=[a,b].map(v=>JSON.stringify(v));if(x!==y){console.log(what+': '+x+', expected '+y);process.exitCode=1}};
const box=path.join(ROOT,'.test/publish'),lie=n=>fs.writeFileSync(path.join(box,'index.html'),'<script src="build/astra-'+n+'.js"></script>'),stay=n=>staying(box,'astra-'+n+'.js').map(f=>f?.slice(6,-3));
fs.rmSync(box,{recursive:true,force:true});fs.mkdirSync(box,{recursive:true});is('an empty folder',stay('aaaaaaaa'),['aaaaaaaa',null]);
lie('aaaaaaaa');is('a folder without git',stay('bbbbbbbb'),['bbbbbbbb','aaaaaaaa']);
for(const a of [['init','-q'],['add','.'],['-c','user.name=test','-c','user.email=test@localhost','commit','-qm','one']])execFileSync('git',a,{cwd:box,stdio:'ignore'});
lie('cccccccc');is('built twice before it is published',stay('dddddddd'),['dddddddd','aaaaaaaa']);
const {html,name,errors}=await build({minify:false,checked:false});is('errors',errors,[]);
const say=/<script src="build\/([^"]+)" onerror="([^"]+)"/.exec(html);is('the script it asks for',say?.[1],name);
let lost='';new Function('document',say[2])({getElementById:id=>({set className(c){if(html.includes('id="'+id+'"'))lost='#'+id+'.'+c+' p{display:flex}'}})});is('the message shows',!!lost&&html.includes(lost),true);
is('addresses in the head',[...new Set(html.split('<!--')[0].split('<style>')[0].match(/https?:\/\/[^\s"']+/g))],[home(ROOT),home(ROOT)+'preview.jpg','http://www.w3.org/2000/svg']);
