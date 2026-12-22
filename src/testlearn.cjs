// Browser checks for typesetting, lesson extras and the practice studio. Run one group with: node testlearn.cjs pages
const {chromium}=require('playwright-core'),assert=require('assert'),path=require('path');
const url='file://'+path.resolve(__dirname,'complete.html');
const groups={
// Every page: formulas render, nothing overflows, no raw or calculator-style math leaks into the text.
async pages(p){
 for(const width of [320,390,1340]){
  await p.setViewportSize({width,height:850});
  const bad=await p.evaluate(()=>{
   const out=[];
   for(const id of Object.keys(content)){
    show(id);all('details').forEach(d=>d.open=true);all('.showall').forEach(b=>b.click());all('.reveal').forEach(b=>b.click());typeset();
    const a=$('article');
    if(a.querySelector('.katex-error'))out.push(id+' katex error');
    if(a.querySelector('.eq:not(.set)'))out.push(id+' not typeset');
    const text=a.cloneNode(true);text.querySelectorAll('.katex,code,svg,input').forEach(n=>n.remove());
    const leak=/\$|\\[a-z]+|[²³⁴√∫∑½⅓¼⅛′₀-₉≤≥π]/.exec(text.textContent);if(leak)out.push(id+' raw math '+text.textContent.slice(Math.max(0,leak.index-20),leak.index+25));
    if(document.body.scrollWidth>innerWidth+1)out.push(id+' overflows')
   }
   return out
  });
  assert.deepEqual(bad,[],'width '+width)
 }
 return 'all pages at 3 widths'
},
async lessons(p){
 const r=await p.evaluate(()=>{
  const bad=[];let n=0;
  for(const [id,x] of Object.entries(sparks)){
   show(id);$('.think .reveal').click();if(!$('.think .feedback').textContent)bad.push(id);
   const lines=all('.slip .answers button');lines[x.bad%lines.length].click();if(!$('.slip .no'))bad.push(id+' wrong line');
   lines[x.bad-1].click();if(!lines[x.bad-1].classList.contains('yes')||!lines.every(b=>b.disabled))bad.push(id+' slip');
   n++
  }
  show('3.2');const inputs=all('#live input,#lab input');
  return {n,bad,labs:inputs.length}
 });
 assert.deepEqual(r.bad,[]);assert.equal(r.n,107);
 const labs=await p.evaluate(()=>{const bad=[];let n=0;for(const id of Object.keys(content)){if(!/^\d\.\d+$/.test(id))continue;show(id);const el=$('#live input,#time');if(!el)continue;n++;for(const v of [el.min,el.max]){el.value=v;el.oninput();typeset();if($('article .katex-error')||/NaN|undefined/.test($('#live,#lab').textContent))bad.push(id+' '+v)}all('.guidebar .stop').forEach(b=>{b.click();typeset();if($('.caption .katex-error'))bad.push(id+' caption')})}return {n,bad}});
 assert.deepEqual(labs.bad,[]);assert.equal(labs.n,25);
 await p.click('#old');const f=p.frameLocator('iframe');await f.locator('.katex').first().waitFor();
 for(let i=0;i<8;i++){await f.locator('nav button').nth(i).evaluate(b=>b.click());await f.locator('.math .katex').waitFor();await f.locator('.tabs button').nth(1).evaluate(b=>b.click());await f.locator('.choice').first().waitFor();assert.equal(await f.locator('.katex-error').count(),0);assert.ok(!/\$|√|²/.test(await f.locator('main').innerText()))}
 return '107 lessons, 25 graphs, 8 preview lessons'
},
async typed(p){
 const cases={'1/(2x)':'\\frac{1}{2x}','2x^2-3':'2x^{2}-3','-(x+1)^2':'-\\left(x+1\\right)^{2}','(-2)^3':'\\left(-2\\right)^{3}','sqrt(3)/2':'\\frac{\\sqrt{3}}{2}','2*3':'2\\cdot 3','a-(b-c)':'a-\\left(b-c\\right)','a-(b+c)*d':'a-\\left(b+c\\right)d','exp(-2t)':'e^{-2t}','atan(x)':'\\arctan\\left(x\\right)','ln(abs(x))':'\\ln\\left(\\left\\lvert x\\right\\rvert \\right)','n!':'n!','(x/2)^n':'\\left(\\frac{x}{2}\\right)^{n}','3pi/4':'\\frac{3\\pi }{4}','x(':''};
 const got=await p.evaluate(list=>list.map(s=>answerTex(s,'1')),Object.keys(cases));
 assert.deepEqual(got,Object.values(cases));
 const more=await p.evaluate(()=>{
  const bad=[];bank.forEach((q,i)=>q.fields.forEach(([l,k])=>{
   if(k[0]!=='!'){const t=answerTex(k.replace(/^~/,''),k);if(!t)bad.push(i+' '+k);else try{katex.renderToString(t,{strict:'error'})}catch(e){bad.push(i+' '+e.message)}}
   try{const d=document.createElement('div');d.innerHTML=labelTex(l);typeset(d);if(d.querySelector('.katex-error'))bad.push(l)}catch(e){bad.push(l+e.message)}
  }));return bad});
 assert.deepEqual(more,[]);return 'previews for every answer key'
},
async studio(p){
 const r=await p.evaluate(()=>{
  const log=[],put=(q,v)=>{q.value=v.replace(/^~/,'').replace(/^!([^/]*).*/,'$1');q.oninput()};
  // Drills: every generator accepts its own key and rejects nonsense.
  for(const d of drills){
   const make=d.make;let made;d.make=()=>made=make();openStudio('drill',d.topic);
   if(made.fields.some(([,k])=>k[0]!=='~')){all('.drill input').forEach(q=>put(q,'123456'));$('.drill form').requestSubmit();if($('.drill .right'))log.push(d.topic+' accepts nonsense')}
   $('.dnext').click();all('.drill input').forEach((q,j)=>put(q,made.fields[j][1]));$('.drill form').requestSubmit();
   if(!$('.drill .right'))log.push(d.topic+' rejects its key');if($('.drill .katex-error'))log.push(d.topic+' tex');d.make=make
  }
  // Daily five.
  openStudio('daily');$('.studiobody .primary').click();const list=[...studioData.daily.list];
  for(const i of list){const box=$('[data-exercise="'+i+'"]');box.querySelectorAll('input,select').forEach((q,j)=>put(q,bank[i].fields[j][1]));box.querySelector('form').requestSubmit()}
  if(list.length!==5||new Set(list).size!==5||studioData.daily.solved.length!==5||studioData.streak!==1)log.push('daily '+JSON.stringify(studioData));
  const yes=studioData.daily;studioData.daily={...yes,day:dayOf(-1)};studioData.lastFull=dayOf(-1);studio();$('.studiobody .primary').click();
  for(const i of studioData.daily.list)solvedToday(i);if(studioData.streak!==2)log.push('streak');
  studioData.lastFull=dayOf(-3);if(streak()!==0)log.push('stale streak');
  // Mock test: one right, one wrong, the rest blank.
  openStudio('mock','2');$('.studiobody .primary').click();const [a,b]=studioData.mock.items;
  bank[a].fields.forEach(([,k],j)=>put($('#mock-'+a+'-'+j),k));bank[b].fields.forEach(([,k],j)=>{const q=$('#mock-'+b+'-'+j);if(k[0]==='!'){q.selectedIndex=[...q.options].findIndex(o=>o.value&&o.value!==k.slice(1).split('/')[0]);q.oninput()}else put(q,k[0]==='~'?'(501,502)':'987654')});
  show('1.1');openStudio('mock');if($('#mock-'+a+'-0').value==='')log.push('mock lost answers');
  $('.finish').click();if(studioData.mock.result)log.push('no blank warning');$('.finish').click();
  if(studioData.mock.result.join()!==['right','wrong',...Array(studioData.mock.items.length-2).fill('blank')].join())log.push('mock '+studioData.mock.result);
  if(!records[a].secure||!needsReview(records[b]))log.push('mock records');
  if(studioData.mock.items.some(i=>!bank[i].topic.startsWith('2.')))log.push('mock scope');
  $('.studiobody>.primary').click();$('.studiobody .primary').click();studioData.mock.ends=Date.now()-1;show('studio');if(!studioData.mock.result)log.push('mock timeout');
  // Sprint: options are distinct and include the answer.
  for(let u=1;u<=9;u++){const mine=cues.filter(c=>c.unit===u);if(new Set(mine.map(c=>c.move)).size<4)log.push('unit '+u+' has too few moves')}
  return log
 });
 assert.deepEqual(r,[]);
 await p.evaluate(()=>{reduce=true;openStudio('sprint','5')});await p.click('.studiobody .primary');
 const total=await p.evaluate(()=>Math.min(10,cues.filter(c=>c.unit===5).length));
 for(let n=1;n<=total;n++){
  await p.locator('.checkup label',{hasText:'Cue '+n+' of'}).waitFor();
  await p.evaluate(n=>{const plain=h=>{const d=document.createElement('div');d.innerHTML=h;typeset(d);return d.textContent},cue=$('.checkup h3').textContent,c=cues.find(c=>c.unit===5&&plain(c.cue)===cue),bs=all('.answers button'),k=bs.findIndex(b=>b.querySelector('div').textContent===plain(c.move));bs[n===2?(k+1)%bs.length:k].click();if(n===2)$('.retry').click()},n)
 }
 await p.locator('.result').waitFor();assert.match(await p.locator('.result h3').innerText(),new RegExp('^'+(total-1)+' of '+total));
 await p.reload();assert.ok(await p.evaluate(()=>studioData.sprint['5']&&studioData.mock.result));
 return '27 drills, daily five, sprint, mock test'
}};
(async()=>{
 const want=process.argv[2]?[process.argv[2]]:Object.keys(groups),b=await chromium.launch({channel:'chrome'});
 try{await Promise.all(want.map(async g=>{
  const context=await b.newContext({viewport:{width:1340,height:900}}),p=await context.newPage(),errors=[];p.setDefaultTimeout(8000);
  p.on('pageerror',e=>errors.push(e.message));await p.goto(url);await p.evaluate(()=>document.fonts.ready);
  const note=await groups[g](p);assert.deepEqual(errors,[]);console.log('PASS '+g+': '+note)
 }))}finally{await b.close()}
})().catch(e=>{console.error(e.message);process.exit(1)});
