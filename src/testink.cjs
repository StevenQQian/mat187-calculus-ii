// Working space and iPad checks: emulated iPad sizes in Chrome, with synthetic pencil, finger and mouse input.
const {chromium}=require('playwright-core'),assert=require('assert'),http=require('http'),fs=require('fs'),path=require('path');
const html=fs.readFileSync(path.join(__dirname,'complete.html'));
(async()=>{
 const server=http.createServer((q,r)=>{r.setHeader('Content-Type','text/html');r.end(html)});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port+'/',b=await chromium.launch({channel:'chrome'}),errors=[];
 const open=async(width,height,touch=true)=>{
  const c=await b.newContext({viewport:{width,height},screen:{width,height},hasTouch:touch,deviceScaleFactor:touch?2:1}),p=await c.newPage();p.setDefaultTimeout(8000);
  p.on('pageerror',e=>errors.push(e.message));await p.goto(url);await p.evaluate(()=>document.fonts.ready);p.cdp=await c.newCDPSession(p);return p
 };
 const at=(p,sel,n=0)=>p.locator(sel+' canvas').nth(n).evaluate(c=>{c.scrollIntoView({block:'center'});const r=c.getBoundingClientRect();return [r.left,r.top,r.width,r.height]});
 const pen=async(p,pts,force=.5)=>{const send=(type,[x,y],buttons)=>p.cdp.send('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons,pointerType:'pen',force,clickCount:1});await send('mousePressed',pts[0],1);for(const q of pts.slice(1))await send('mouseMoved',q,1);await send('mouseReleased',pts.at(-1),0)};
 const finger=async(p,pts)=>{const send=(type,q)=>p.cdp.send('Input.dispatchTouchEvent',{type,touchPoints:q?[{x:q[0],y:q[1]}]:[]});await send('touchStart',pts[0]);for(const q of pts.slice(1))await send('touchMove',q);await send('touchEnd')};
 const tap=async l=>{await l.tap();await new Promise(r=>setTimeout(r,60))};
 const count=(p,key)=>p.evaluate(k=>inkPage(k).then(x=>x.strokes.length),key);
 const inked=(p,n=0)=>p.locator('.ink canvas').nth(n).evaluate(c=>c.width?c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v):false);
 try{
  const p=await open(820,1180);
  await p.evaluate(()=>show('1.2.p'));await p.locator('.ink.open .inktip:visible').first().waitFor();
  assert.equal(await p.locator('.ink').count(),3);
  // Pencil draws, with width from pressure. A finger does not, until it is allowed.
  let [x,y,w]=await at(p,'.ink');const line=(dy,len=300)=>[0,1,2,3,4,5,6].map(i=>[x+40+len*i/6,y+dy+(i%2)*12]);
  await pen(p,line(60),.9);await pen(p,line(120),.1);assert.equal(await count(p,'q3'),2);assert.ok(await inked(p));
  const widths=await p.evaluate(()=>inkPage('q3').then(x=>x.strokes.map(s=>s.p.at(-1))));assert.ok(widths[0]>widths[1]+1,'pressure '+widths);
  await finger(p,line(180));assert.equal(await count(p,'q3'),2);
  await p.waitForTimeout(600);await tap(p.locator('.inkfinger').first());[x,y,w]=await at(p,'.ink');await finger(p,line(180));assert.equal(await count(p,'q3'),3);
  await pen(p,line(220));assert.equal(await p.evaluate(()=>inkPref.finger),false,'the pencil turns finger drawing off');
  // Undo, redo, erase, clear.
  await tap(p.locator('.inkundo').first());assert.equal(await count(p,'q3'),3);await tap(p.locator('.inkredo').first());assert.equal(await count(p,'q3'),4);
  await tap(p.locator('.inkerase').first());[x,y]=await at(p,'.ink');await pen(p,[[x+190,y+100],[x+190,y+150]]);assert.equal(await count(p,'q3'),3);
  await tap(p.locator('.inkclear').first());assert.equal(await count(p,'q3'),0);await tap(p.locator('.inkundo').first());assert.equal(await count(p,'q3'),3);
  // Writing near the bottom adds room.
  await tap(p.locator('.inkpen').nth(1));let h;[x,y,w,h]=await at(p,'.ink');await pen(p,line(h-20));const taller=(await at(p,'.ink'))[3];assert.ok(taller>h+100,'grows');assert.equal(await count(p,'q3'),4,'in memory');await p.waitForTimeout(100);
  // Saved across a reload and rotation, at the same relative place.
  await p.reload();await p.evaluate(()=>show('1.2.p'));await p.waitForFunction(()=>$('.ink.has'));assert.equal(await count(p,'q3'),4);
  await p.setViewportSize({width:1180,height:820});await p.waitForTimeout(150);await at(p,'.ink');await p.waitForTimeout(150);assert.ok(await inked(p));
  // A retry gets a clean sheet and keeps the old one.
  await p.evaluate(()=>{records[3]={answer:[],checks:1,missed:1,wrong:1,hints:0,help:0};gotoExercise(3,true)});await p.locator('.inkold:visible').first().waitFor();
  assert.equal(await p.evaluate(()=>!!$('.ink.has')),false);await tap(p.locator('.inkold').first());assert.equal(await p.evaluate(()=>!!$('.ink.has')),true);
  console.log('PASS writing: pencil, pressure, finger, undo, erase, growth, reload, retry');

  // Full screen in both orientations: question, page and answer are all reachable.
  for(const [vw,vh] of [[1180,820],[820,1180],[1366,1024],[744,1133]]){
   await p.setViewportSize({width:vw,height:vh});await tap(p.locator('.inkmax').first());await p.waitForTimeout(150);
   const r=await p.evaluate(()=>{const s=$('.inkfull'),hit=e=>{e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return e.contains(t)||t?.contains(e)&&s.contains(t)},c=$('.inkfull canvas').getBoundingClientRect(),wr=$('.inkfull .inkwrap').getBoundingClientRect();return {ok:[$('.inkfull h3'),$('.inkfull .check'),$('.inkfull .inkmax')].every(hit),area:wr.width*wr.height/(innerWidth*innerHeight),wide:s.scrollWidth<=innerWidth}});
   assert.ok(r.ok&&r.wide&&r.area>.45,vw+' '+JSON.stringify(r));
   await tap(p.locator('.inkfull .inkmax'));assert.equal(await p.locator('.inkfull').count(),0)
  }
  await tap(p.locator('.inkmax').first());await p.evaluate(()=>show('1.3.p'));assert.equal(await p.evaluate(()=>document.body.className.includes('inklock')),false);
  console.log('PASS full screen: 4 iPad layouts');

  // Math keys type into the box without losing focus.
  await p.evaluate(()=>show('1.2.p'));await tap(p.locator('#answer-3-0'));await p.keyboard.type('sin(x');await tap(p.locator('[data-key="^"]'));await p.keyboard.type('3)');await tap(p.locator('[data-key=" + C"]'));
  assert.equal(await p.inputValue('#answer-3-0'),'sin(x^3) + C');await tap(p.locator('.check').first());await p.locator('.response.right').first().waitFor();
  await tap(p.locator('#answer-4-0'));await tap(p.locator('[data-key="ln()"]'));await p.keyboard.type('5');assert.equal(await p.inputValue('#answer-4-0'),'ln(5)');assert.equal(await p.locator('.mathkeys').count(),1);
  // Mock tests, drills and daily problems have space too. A new mock test starts empty.
  await p.evaluate(()=>{openStudio('mock','2');$('.studiobody .primary').click()});assert.equal(await p.locator('.ink').count(),6);
  await p.waitForTimeout(150);[x,y,w]=await at(p,'.ink');await pen(p,line(60));const first=await p.evaluate(()=>'mock-'+studioData.mock.items[0]);assert.equal(await count(p,first),1);
  await p.evaluate(()=>{$('.finish').click();$('.finish').click()});await p.locator('.ink.has').first().waitFor();assert.equal(await p.locator('.ink:visible').count(),1);
  await p.evaluate(()=>$('.studiobody>.primary').click());assert.equal(await count(p,first),0);
  await p.evaluate(()=>openStudio('drill'));assert.equal(await p.locator('.drill .ink').count(),1);await p.waitForTimeout(100);[x,y,w]=await at(p,'.ink');await pen(p,line(60));assert.equal(await p.evaluate(()=>!!$('.ink.has')),true);
  await tap(p.locator('.dnext'));assert.equal(await p.evaluate(()=>!!$('.ink.has')),false);
  await p.evaluate(()=>{openStudio('daily');$('.studiobody .primary').click()});assert.equal(await p.locator('.ink').count(),5);
  assert.equal(await p.evaluate(()=>inkBusy()),true);await p.evaluate(()=>forgetInk(()=>true));assert.equal(await count(p,'q3'),0);
  console.log('PASS answers: math keys, mock test, drills, daily five');

  // Every page fits iPad widths, including Split View, with 44px targets.
  await Promise.all([[375,1024],[507,1180],[744,1133],[1024,768],[1366,1024]].map(async([vw,vh])=>{
   const q=await open(vw,vh);const bad=await q.evaluate(()=>{
    const out=[];for(const id of Object.keys(content)){show(id);if(document.body.scrollWidth>innerWidth+1)out.push(id+' overflows');for(const e of all('button,select,summary,.afield input'))if(e.getClientRects().length&&e.getBoundingClientRect().height<43.5)out.push(id+' small '+(e.className||e.id||e.textContent))}
    return [...new Set(out)].slice(0,12)});assert.deepEqual(bad,[],'width '+vw+' '+bad.join(', '));await q.context().close()}));
  // Without touch the space starts closed and a mouse can draw.
  const d=await open(1340,900,false);await d.evaluate(()=>show('1.2.p'));assert.equal(await d.locator('.ink.open').count(),0);await d.locator('.inktoggle').first().click();
  await d.waitForTimeout(100);[x,y,w]=await at(d,'.ink');await d.mouse.move(x+50,y+50);await d.mouse.down();await d.mouse.move(x+200,y+90,{steps:8});await d.mouse.up();assert.equal(await count(d,'q3'),1);assert.equal(await d.locator('.mathkeys').count(),0);
  assert.deepEqual(errors,[]);console.log('PASS layout: every page at 5 iPad widths, and mouse drawing')
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e.message.slice(0,1500),e.stack.split('\n').filter(l=>l.includes('testink')).slice(0,2).join('\n'));process.exit(1)});
