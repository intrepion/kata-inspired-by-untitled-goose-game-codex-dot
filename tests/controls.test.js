const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),engine=require('../engine');
class E{constructor(){this.events={};this.dataset={};this.classList={toggle(){}};this.textContent='';this.hidden=false}addEventListener(k,f){(this.events[k]??=[]).push(f)}emit(k,e={}){for(const f of this.events[k]||[])f({preventDefault(){},...e})}setPointerCapture(){}}
const ctx=new Proxy({},{get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)}), els={};for(const id of ['#view','#status','#message','#action','#honk','#run','#reset','#win'])els[id]=new E();els['#view'].getContext=()=>ctx;const dirs=['up','left','down','right'].map(d=>{let e=new E();e.dataset.dir=d;return e});for(const d of ['honk','basket','hat','tap'])els[`[data-goal="${d}"]`]=new E();const doc=new E();doc.querySelector=s=>els[s];doc.querySelectorAll=()=>[...dirs,els['#run']];doc.hidden=false;const win=new E();let frame;let updates=[],created;let api={...engine,create:()=>created=engine.create(),update:(s,dt,input)=>{updates.push(input);engine.update(s,dt,input)}};vm.runInNewContext(fs.readFileSync('game.js','utf8'),{document:doc,window:win,Orchard:api,requestAnimationFrame:f=>{frame=f},Math});
frame(100);doc.emit('keydown',{key:'ArrowRight',target:{tagName:'BODY'},repeat:false});frame(150);assert.equal(updates.at(-1).x,1);assert.equal(updates.at(-1).y,-1);doc.emit('keyup',{key:'ArrowRight'});dirs[0].emit('pointerdown',{pointerId:1});frame(200);assert.equal(updates.at(-1).x,-1);assert.equal(updates.at(-1).y,-1);dirs[0].emit('pointerup');els['#run'].emit('pointerdown',{pointerId:2});frame(250);assert.equal(updates.at(-1).run,true);els['#run'].emit('pointercancel');dirs[2].emit('click',{detail:0});assert.equal(updates.at(-1).x,1);els['#honk'].emit('click');frame(300);assert.match(els['#message'].textContent,/HONK/);win.emit('blur');frame(350);assert.equal(updates.at(-1).run,false);console.log('Keyboard, touch hold/release, focus activation, honk and blur controls passed');
// Shift works when pressed while moving, stops on release, and blur clears it.
doc.emit('keydown',{key:'w',target:{tagName:'BODY'},repeat:false});doc.emit('keydown',{key:'Shift',target:{tagName:'BODY'},repeat:false});frame(400);assert.equal(updates.at(-1).run,true);assert.notEqual(updates.at(-1).x,0);doc.emit('keyup',{key:'Shift'});frame(450);assert.equal(updates.at(-1).run,false);doc.emit('keydown',{key:'Shift',target:{tagName:'BODY'},repeat:false});win.emit('blur');frame(500);assert.equal(updates.at(-1).run,false);assert.equal(updates.at(-1).x,0);
console.log('Shift key hold, release and blur passed');
// Space and the action button both operate the tap with an empty beak or another item.
els['#reset'].emit('click');created.goose.x=created.tap.x;created.goose.y=created.tap.y;doc.emit('keydown',{key:' ',target:{tagName:'BODY'},repeat:false});assert.equal(created.tap.on,true);assert.equal(created.farmer.state,'tap');doc.emit('keyup',{key:' '});
created.tap.on=false;created.goose.carrying='pear';created.items.pear.carried=true;doc.emit('keydown',{key:' ',target:{tagName:'BODY'},repeat:false});assert.equal(created.tap.on,true);assert.equal(created.goose.carrying,'pear');doc.emit('keyup',{key:' '});
created.tap.on=false;created.goose.carrying=null;created.items.pear.carried=false;els['#action'].emit('click');assert.equal(created.tap.on,true);assert.equal(created.farmer.state,'tap');
console.log('Space and action button tap priority passed');

// A paused document still redraws a coherent scene without advancing simulation.
const labels=[];
ctx.fillText=(label)=>labels.push(label);
doc.hidden=true;
const updateCount=updates.length;
created.farmer.state='chase';created.farmer.dx=0;created.farmer.dy=0;
created.goose.dx=0;created.goose.dy=0;
created.items.hat.carried=false;created.farmer.wearingHat=false;
created.goose.carrying='ribbon';created.items.ribbon.carried=true;
created.tap.on=true;
frame(550);
assert.equal(updates.length,updateCount);
assert.ok(labels.includes('!'),'chase alert draws above the caretaker');
assert.ok(labels.includes('🎀'),'carried ribbon remains visible');
assert.match(els['#status'].textContent,/chasing/);
labels.length=0;
created.goose.dx=-1;created.goose.dy=0;
created.farmer.state='working';created.farmer.exposure=.5;created.inSight=true;
frame(600);
assert.ok(labels.includes('?'),'carrying an exposed item shows the notice marker');
assert.match(els['#status'].textContent,/In sight.*being noticed/);
labels.length=0;
created.farmer.state='tap';created.farmer.exposure=0;
created.goose.carrying=null;created.items.ribbon.carried=false;created.items.ribbon.tied=true;
frame(650);
assert.ok(labels.includes('♪'),'tap work has its own marker');
labels.length=0;
created.farmer.state='return';
frame(700);
assert.ok(labels.includes('…'),'a returning caretaker displays a neutral marker');
created.farmer.state='investigate';
frame(750);
assert.ok(labels.includes('?'));
doc.hidden=false;
doc.emit('keydown',{key:'ArrowRight',target:{tagName:'BODY'},repeat:true});
doc.emit('keydown',{key:' ',target:{tagName:'BUTTON'},repeat:false});
frame(800);
assert.equal(updates.at(-1).x,0,'repeat alone cannot re-arm a cleared move');
assert.equal(created.tap.on,true,'Space on a button must not operate the tap twice');
