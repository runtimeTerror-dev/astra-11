// A controller that is not there: put before the page's own scripts (early of launch and fly) it answers for navigator.getGamepads.
//   window.__pad.axis(0,-1)  .button(7,.6)  .tap(4,70)  .stick('left',x,y)  .plug(false)  .noise=.02  .sent  [ms, kind, orders] of the motors
// It keeps to what Chrome does with an Xbox controller: one effect at a time, the next one ends the one before it, a stamp that only moves with a change.
export const simPad=({id='Xbox 360 Controller (XInput STANDARD GAMEPAD)',effects=['dual-rumble','trigger-rumble'],plugged=true,noise=0}={})=>`(()=>{
 const p={axes:[0,0,0,0],value:Array(17).fill(0),on:${plugged},noise:${noise},stamp:0,sent:[],felt:[0,0,0,0]};let cut=null;const real=()=>performance.now(); // the clock of the test, if it drives one
 const motor=${effects.length?`{type:'dual-rumble',effects:${JSON.stringify(effects)},playEffect(kind,o){
  if(!${JSON.stringify(effects)}.includes(kind))return Promise.reject(new TypeError('no such effect: '+kind));if(o.duration+(o.startDelay||0)>5000)return Promise.resolve('invalid-parameter');
  p.sent.push([Math.round(real()),kind,{...o}]);cut?.('preempted');return new Promise(r=>{let over=false;const f=x=>{if(!over){over=true;r(x)}};cut=f;setTimeout(()=>f('complete'),o.duration)})},
  reset(){p.sent.push([Math.round(real()),'reset',{}]);cut?.('preempted');return Promise.resolve('complete')}}`:'null'};
 const give=()=>p.on?{id:${JSON.stringify(id)},index:0,connected:true,mapping:'standard',timestamp:p.stamp,axes:p.axes.map(a=>Math.max(-1,Math.min(1,a+(Math.random()-.5)*2*p.noise))),buttons:p.value.map(v=>({pressed:v>.1,touched:v>0,value:v})),vibrationActuator:motor}:null;
 navigator.getGamepads=()=>[give(),null,null,null];const now=()=>{p.stamp=real()};
 window.__pad=Object.assign(p,{axis(i,v){p.axes[i]=v;now()},stick(s,x,y){const o=s==='left'?0:2;p.axes[o]=x;p.axes[o+1]=y;now()},button(i,v=1){p.value[i]=v;now()},tap(i,ms=70){p.button(i,1);setTimeout(()=>p.button(i,0),ms)},
  rest(){p.axes.fill(0);p.value.fill(0);now()},plug(on=true){p.on=on;const e=new Event(on?'gamepadconnected':'gamepaddisconnected');e.gamepad=give();dispatchEvent(e)}});
 addEventListener('load',()=>{if(p.on)setTimeout(()=>p.plug(true),50)});
})()`;
