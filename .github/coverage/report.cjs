'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process'),{createRequire}=require('node:module'),http=require('node:http');
const ts=require('typescript'),{createInstrumenter}=require('istanbul-lib-instrument'),{createCoverageMap}=require('istanbul-lib-coverage');
const root=path.resolve(__dirname,'../..'), names=['engine.ts','game.ts','scene3d.ts'];
const map=createCoverageMap({}), baselines={}, assets=new Map();
const read=name=>fs.readFileSync(path.join(root,name));
for(const name of names){
 const tool=createInstrumenter({esModules:true,parserPlugins:['typescript']});
 const js=tool.instrumentSync(read(name).toString('utf8'),name);
 const empty=JSON.parse(JSON.stringify(tool.lastFileCoverage()));
 baselines[name]=empty;map.addFileCoverage(empty);
 assets.set('/'+name.replace(/\.ts$/,'.js'),['text/javascript',ts.transpileModule(js,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText]);
}
function merge(proof){
 for(const [name,item] of Object.entries(proof)){
  assert.ok(baselines[name],name);
  // Playwright preserves undefined location fields; JSON snapshots omit them.
  const normalized=JSON.parse(JSON.stringify(item));
  for(const key of ['statementMap','fnMap','branchMap'])assert.deepEqual(normalized[key],baselines[name][key],name+': '+key);
  proof[name]=normalized;
 }
 map.merge(proof);
}
for(const [name,type] of [['index.html','text/html'],['style.css','text/css'],['vendor/three/three.module.min.js','text/javascript'],['vendor/three/three.core.min.js','text/javascript']]){
 const value=[type,read(name)];assets.set('/'+name,value);
 if(name==='index.html')assets.set('/',value);
}
async function run(){
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'puddle-coverage-'));
 const server=http.createServer((req,res)=>{
  const asset=assets.get(new URL(req.url,'http://127.0.0.1').pathname);
  if(req.method!=='GET'||!asset){res.writeHead(404).end();return;}
  res.writeHead(200,{'content-type':asset[0],'cache-control':'no-store'}).end(asset[1]);
 });
 let browser;
 try{
  fs.mkdirSync(path.join(temp,'tests'));
  for(const f of ['game.test.js','controls.test.js'])fs.writeFileSync(path.join(temp,'tests',f),read('tests/'+f));
  for(const f of ['engine.js','game.js'])fs.writeFileSync(path.join(temp,f),assets.get('/'+f)[1]);
  fs.writeFileSync(path.join(temp,'collect.cjs'),`
const vm=require('node:vm'),fs=require('node:fs'),run=vm.runInNewContext;
let observed;
vm.runInNewContext=(code,context,...rest)=>{const result=run(code,context,...rest); if(context.__coverage__)observed=context.__coverage__;return result;};
require('./tests/game.test.js');require('./tests/controls.test.js');
fs.writeFileSync('coverage.json',JSON.stringify({...globalThis.__coverage__,...observed}));`);
  process.stdout.write(execFileSync(process.execPath,['collect.cjs'],{cwd:temp,encoding:'utf8',timeout:15000}));
  const node=JSON.parse(fs.readFileSync(path.join(temp,'coverage.json'),'utf8'));
  assert.deepEqual(Object.keys(node).sort(),['engine.ts','game.ts']);merge(node);
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const {chromium}=createRequire(path.join(root,'package.json'))('playwright');
  browser=await chromium.launch({headless:true,chromiumSandbox:process.env.PUDDLE_CHROMIUM_SANDBOX==='1',executablePath:process.env.CHROMIUM_EXECUTABLE || undefined,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1280,height:1000}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  await page.goto(origin+'/?view=three',{waitUntil:'domcontentloaded'});
  const rotate=page.getByRole('button',{name:'Rotate camera left'});
  await rotate.waitFor({state:'visible',timeout:15000});
  await rotate.click();await page.keyboard.press('e');await page.keyboard.press('q');
  await page.keyboard.press('h');
  await page.waitForFunction(()=>/HONK/i.test(document.querySelector('#message').textContent));
  assert.deepEqual(errors,[]);
  // Render a real staged tap-and-carry state with the same local WebGL module.
  const appearance=await page.evaluate(async()=>{
    const {createScene}=await import('/scene3d.js');
    const canvas=document.createElement('canvas');
    canvas.width=480;canvas.height=320;
    const scene=createScene(canvas),state=globalThis.Orchard.create();
    scene.draw(state);
    const idle=canvas.toDataURL();
    Object.assign(state.goose,{x:state.items.ribbon.x,y:state.items.ribbon.y});
    globalThis.Orchard.interact(state);
    Object.assign(state.goose,{x:state.tap.x,y:state.tap.y});
    globalThis.Orchard.interact(state);
    Object.assign(state.goose,{x:state.items.basket.x,y:state.items.basket.y});
    globalThis.Orchard.interact(state);
    globalThis.Orchard.update(state,.05,{x:1,y:0,run:true});
    scene.draw(state);
    return {changed:idle!==canvas.toDataURL(),tied:state.items.ribbon.tied,carrying:state.goose.carrying,running:state.goose.running,tap:state.farmer.state==='tap'};
  });
  assert.deepEqual(appearance,{changed:true,tied:true,carrying:'basket',running:true,tap:true});
  assert.deepEqual(errors,[]);
  const live=await page.evaluate(()=>globalThis.__coverage__);
  assert.deepEqual(Object.keys(live).sort(),names);assert.ok(Object.values(live['scene3d.ts'].s).some(n=>n>0));merge(live);
  const fallback=await browser.newPage({viewport:{width:1280,height:1000}});
  fallback.setDefaultTimeout(9000);
  const warnings=[], fallbackErrors=[];
  fallback.on('console',message=>{if(message.type()==='warning') warnings.push(message.text());});
  fallback.on('pageerror',error=>fallbackErrors.push(error.message));
  await fallback.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin || url.pathname==='/scene3d.js') return route.abort();
    return route.continue();
  });
  await fallback.goto(origin+'/?view=three',{waitUntil:'domcontentloaded'});
  await fallback.waitForFunction(()=>Boolean(document.querySelector('#status').textContent.includes('facing')));
  assert.ok(await fallback.locator('#view').isVisible(),'the 2D canvas remains visible');
  assert.equal(await fallback.getByRole('button',{name:'Rotate camera left'}).isVisible(),false);
  await fallback.locator('#honk').click();
  await fallback.waitForFunction(()=>/HONK/i.test(document.querySelector('#message').textContent));
  const runButton=fallback.locator('#run');
  await runButton.scrollIntoViewIfNeeded();
  const runBox=await runButton.boundingBox();
  assert.ok(runBox);
  await fallback.mouse.move(runBox.x+runBox.width/2,runBox.y+runBox.height/2);
  await fallback.mouse.down();
  await fallback.keyboard.down('ArrowRight');
  await fallback.waitForFunction(()=>document.querySelector('#status').textContent.includes('RUNNING'));
  await fallback.evaluate(()=>window.dispatchEvent(new Event('blur')));
  await fallback.waitForFunction(()=>!document.querySelector('#status').textContent.includes('RUNNING'));
  await fallback.mouse.up();
  await fallback.keyboard.up('ArrowRight');
  await fallback.locator('#reset').click();
  await fallback.waitForFunction(()=>!/HONK/i.test(document.querySelector('#message').textContent));
  assert.ok(warnings.some(text=>text.includes('3D unavailable')));
  assert.deepEqual(fallbackErrors,[]);
  merge(await fallback.evaluate(()=>globalThis.__coverage__));
  const select=summary=>({lines:summary.lines,branches:summary.branches});
  if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(map.toJSON()),{flag:'wx'});
  console.log(JSON.stringify({scope:names,...select(map.getCoverageSummary()),byFile:Object.fromEntries(names.map(n=>[n,select(map.fileCoverageFor(n).toSummary())]))}));
 } finally{
  if(browser)await browser.close();
  if(server.listening)await new Promise(resolve=>server.close(resolve));
  fs.rmSync(temp,{recursive:true,force:true});
 }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
