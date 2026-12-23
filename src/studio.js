// Practice studio: daily five, endless drills, method sprint and timed mock tests.
const studioKey='mat187-studio-v1',studioTabs={daily:'Daily five',drill:'Endless drills',sprint:'Method sprint',mock:'Mock test'};
let studioTab='daily',studioArg='',studioData={};
try{studioData=JSON.parse(localStorage.getItem(studioKey))||{}}catch{}
function saveStudio(){try{localStorage.setItem(studioKey,JSON.stringify(studioData));syncSoon()}catch{}}
function openStudio(tab='daily',arg=''){studioTab=tab;studioArg=arg||'';show('studio')}
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){let j=drillInt(0,i);[a[i],a[j]]=[a[j],a[i]]}return a};
const dayOf=(shift=0)=>{let d=new Date();d.setDate(d.getDate()+shift);return [d.getFullYear(),d.getMonth()+1,d.getDate()].join('-')};
const exerciseName=i=>i<count?bank[i].topic+' · '+['Warm-up','Standard','Challenge'][i%3]:'Mixed review '+(i-count+1);
function studio(){
 const root=$('#studio');if(inkFull)inkFullscreen(null);
 root.innerHTML='<div class="studiotabs" role="tablist">'+Object.entries(studioTabs).map(([id,name])=>'<button role="tab" data-studio="'+id+'" aria-selected="'+(id===studioTab)+'">'+name+'</button>').join('')+'</div><div class="studiobody"></div>';
 ({daily:dailyFive,drill:drillRoom,sprint:sprint,mock:mockTest})[studioTab](root.lastChild)
}
// The prompt and worked solution of any bank problem, lifted from its own page.
function problemCard(i,withSolution=true){
 const page=document.createElement('template');page.innerHTML=content[i<count?bank[i].topic+'.p':'review'];
 const card=page.content.querySelector('[data-exercise="'+i+'"]').parentElement;
 card.className='problem';card.removeAttribute('id');card.querySelector('label').textContent=exerciseName(i);
 card.querySelectorAll(':scope>button').forEach(b=>b.remove());
 if(i>=count){
  let answer=page.content.querySelector('#ans'+(i-count)+' ol');
  card.append(node('details','solution','<summary>Worked solution</summary>'));card.lastChild.append(answer)
 }
 if(!withSolution)card.querySelector('.solution').remove();
 return card
}
const unitOptions=(all,chosen)=>'<option value="">'+all+'</option>'+toc.map((u,i)=>'<option value="'+(i+1)+'"'+(String(i+1)===String(chosen)?' selected':'')+'>Unit '+(i+1)+' · '+u.title+'</option>').join('');

// ---- Daily five
function dailyPick(){
 const ids=bank.map((_,i)=>i),week=Date.now()-6048e5,time=i=>records[i]?.time||0,oldest=(a,b)=>time(a)-time(b);
 const due=ids.filter(i=>needsReview(records[i])).sort(oldest);
 const old=ids.filter(i=>records[i]?.finished&&records[i].secure&&time(i)<week).sort(oldest);
 const begun=new Set(ids.filter(i=>done.has(i)||records[i]?.checks).map(i=>+bank[i].topic.split('.')[0]));
 if(!begun.size)begun.add(1);
 const unsolved=ids.filter(i=>!done.has(i)&&!needsReview(records[i]));
 const fresh=unsolved.filter(i=>i<count&&begun.has(+bank[i].topic.split('.')[0]));
 return [...new Set([...due.slice(0,2),...old.slice(0,1),...fresh.slice(0,2),...due,...old,...fresh,...unsolved,...shuffle(ids)])].slice(0,5)
}
const streak=()=>{const d=studioData;return d.lastFull===dayOf()||d.lastFull===dayOf(-1)?d.streak||0:0};
function dailyHead(){
 const {list,solved}=studioData.daily,n=solved.length;
 return '<div class="dots" aria-label="'+n+' of 5 solved">'+list.map(i=>'<i class="'+(solved.includes(i)?'on':'')+'"></i>').join('')+'</div><strong>'+(n===5?'All five done. Come back tomorrow for a new set.':n+' of 5 solved today')+'</strong>'+(streak()?'<span class="streak">'+streak()+'-day streak</span>':'')
}
function dailyFive(box){
 const d=studioData.daily;
 if(d?.day!==dayOf()){
  box.innerHTML='<p class="lead">Five problems a day. Missed problems come back first, then older work you should still remember, then new problems from the units you have started.</p>'+(streak()?'<p><span class="streak">'+streak()+'-day streak</span> Solve today’s set to extend it.</p>':'')+'<button class="primary">Start today’s five</button>';
  box.lastChild.onclick=()=>{
   const list=dailyPick();
   for(const i of list)if(records[i])Object.assign(records[i],{answer:[],wrong:0,hints:0,seen:false,finished:false,lastTried:null,draft:false});
   list.forEach(i=>freshInk('q'+i));saveResults();studioData.daily={day:dayOf(),list,solved:[]};saveStudio();studio()
  };return
 }
 box.innerHTML='<div class="dailyhead">'+dailyHead()+'</div>';
 for(const i of d.list){const card=problemCard(i);box.append(card);renderExercise(card.querySelector('.solvebox'))}
}
function solvedToday(i){
 const d=studioData.daily;if(d?.day!==dayOf()||!d.list.includes(i)||d.solved.includes(i))return;
 d.solved.push(i);
 if(d.solved.length===5&&studioData.lastFull!==dayOf()){studioData.streak=streak()+1;studioData.lastFull=dayOf()}
 saveStudio();if($('.dailyhead'))$('.dailyhead').innerHTML=dailyHead()
}

// ---- Endless drills
function drillRoom(box){
 const unitOf=t=>t.split('.')[0];
 box.innerHTML='<p>Fresh numbers every time. Nothing here affects your practice record, so go for speed.</p><div class="studiopick"><label for="drillpick">Drill</label><select id="drillpick"><option value="">Everything, shuffled</option>'+toc.map((u,i)=>'<optgroup label="Unit '+(i+1)+' · '+u.title+'"><option value="'+(i+1)+'">All of Unit '+(i+1)+'</option>'+drills.filter(d=>unitOf(d.topic)===String(i+1)).map(d=>'<option value="'+d.topic+'">'+d.topic+' · '+d.name+'</option>').join('')+'</optgroup>').join('')+'</select></div><div class="tally" aria-live="polite"></div><section class="problem drill"></section>';
 const pick=box.querySelector('select'),tally=box.querySelector('.tally'),card=box.lastChild;let right=0,tried=0,run=0,last;
 pick.value=studioArg;if(pick.selectedIndex<0)pick.value='';
 const score=()=>{tally.innerHTML='<b>'+right+'</b> of <b>'+tried+'</b> on the first try'+(run>1?' · <b>'+run+'</b> in a row':'')};
 function next(){
  const v=pick.value;let pool=drills.filter(d=>!v||d.topic===v||unitOf(d.topic)===v);
  if(pool.length>1)pool=pool.filter(d=>d!==last);
  const kind=last=drillPick(pool),x=kind.make();let counted=false;
  const settle=ok=>{if(counted)return;counted=true;tried++;if(ok){right++;run++}else run=0;score()};
  card.innerHTML='<label>'+kind.topic+' · '+kind.name+'</label><h3>'+toHTML(x.q)+'</h3><form class="tester"><div class="answergrid'+(x.fields.length===1?' single':'')+'">'+x.fields.map(([l,k],j)=>'<div class="afield"><label for="drill-'+j+'">'+labelTex(l)+'</label><input id="drill-'+j+'" type="text" maxlength="240" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="'+(k[0]==='~'?'Interval, e.g. (0, 2]':x.anti?'Expression + C':'Exact value or expression')+'"><small class="explanation"></small><div class="typed"></div></div>').join('')+'</div><div class="actions"><button class="primary" type="submit">'+icon('check')+' Check</button><button type="button" class="dhint">'+icon('lightbulb')+'Hint</button><button type="button" class="dsol">Solution</button><button type="button" class="dnext">Next drill '+icon('arrow-right')+'</button></div><div class="response" aria-live="polite"></div><div class="hintlist"></div></form>';
  mountInk(card.querySelector('form'),null);
  const inputs=[...card.querySelectorAll('input')],msg=card.querySelector('.response'),extra=card.querySelector('.hintlist');
  inputs.forEach((q,j)=>q.oninput=()=>{previewAnswer(q,x.fields[j][1]);q.className='';q.nextElementSibling.textContent=''});
  const show=(title,body)=>{extra.insertAdjacentHTML('beforeend','<div class="helpitem"><label>'+title+'</label>'+toHTML(body,{block:true})+'</div>')};
  card.querySelector('.dhint').onclick=e=>{e.currentTarget.disabled=true;settle(false);show('Hint',x.hint)};
  const solution=card.querySelector('.dsol');solution.onclick=()=>{solution.disabled=true;settle(false);show('Solution',x.sol)};
  card.querySelector('.dnext').onclick=()=>{next();if(!touchFirst)card.querySelector('input').focus({preventScroll:true})};
  card.querySelector('form').onsubmit=e=>{
   e.preventDefault();if(inputs[0].disabled){card.querySelector('.dnext').click();return}
   const got=inputs.map((q,j)=>compareMath(x.fields[j][1],q.value.trim(),x.anti?'anti':1000));
   got.forEach(([ok,why],j)=>{inputs[j].className=ok?'valid':'invalid';inputs[j].nextElementSibling.textContent=ok?'':why});
   if(got.some(g=>g[0]===null))return;
   const ok=got.every(g=>g[0]);settle(ok);msg.className='response '+(ok?'right':'rethink');
   msg.innerHTML='<strong>'+(ok?icon('circle-check')+' Correct':'Not yet. Try again or open the hint.')+'</strong>';
   if(ok){inputs.forEach(q=>q.disabled=true);if(!solution.disabled){solution.disabled=true;show('Solution',x.sol)}card.querySelector('.dnext').focus({preventScroll:true})}
  }
 }
 pick.onchange=()=>{studioArg=pick.value;next()};score();next()
}

// ---- Method sprint
function sprint(box){
 const best=studioData.sprint??={};
 function intro(){
  box.innerHTML='<p>Read the cue and choose the first move. No computing. Ten cues, and the clock runs until the last one.</p><div class="studiopick"><label for="sprintpick">Cues from</label><select id="sprintpick">'+unitOptions('All units',studioArg)+'</select></div><p class="best"></p><button class="primary">Start sprint</button>';
  const pick=box.querySelector('select'),line=box.querySelector('.best');
  pick.onchange=()=>{studioArg=pick.value;const b=best[studioArg||'all'];line.textContent=b?'Best so far: '+b.right+' of '+b.of+' in '+b.time+' s':''};pick.onchange();
  box.lastChild.onclick=()=>play(shuffle(cues.filter(c=>!studioArg||c.unit===+studioArg)).slice(0,10))
 }
 function play(list){
  const begun=performance.now(),missed=[];let at=0;
  (function ask(){
   if(at===list.length){finish();return}
   const c=list[at],others=[...new Map(shuffle(cues.filter(x=>x.unit===c.unit&&x.move!==c.move)).map(x=>[x.move,x])).values()].slice(0,3),options=shuffle([c,...others]);
   box.innerHTML='<div class="sprintbar"><i style="width:'+100*at/list.length+'%"></i></div><section class="checkup"><label>Cue '+(at+1)+' of '+list.length+'</label><h3>'+c.cue+'</h3><div class="answers">'+options.map((o,i)=>'<button><span>'+'ABCD'[i]+'</span><div>'+o.move+'</div></button>').join('')+'</div><div class="feedback" aria-live="polite"></div></section>';
   const buttons=[...box.querySelectorAll('.answers button')],out=box.querySelector('.feedback');
   buttons.forEach((b,i)=>b.onclick=()=>{
    const ok=options[i]===c;buttons.forEach(x=>x.disabled=true);buttons[options.indexOf(c)].classList.add('yes');
    at++;if(ok){setTimeout(()=>{if(box.isConnected)ask()},reduce?0:450);return}
    b.classList.add('no');missed.push(c);out.innerHTML='<p>'+c.why+'</p>';
    const go=node('button','retry','Next cue');go.onclick=ask;out.append(go);go.focus({preventScroll:true})
   })
  })();
  function finish(){
   const time=Math.round((performance.now()-begun)/1000),right=list.length-missed.length,k=studioArg||'all',b=best[k];
   const record=!b||right/list.length>b.right/b.of||right/list.length===b.right/b.of&&time<b.time;
   if(record){best[k]={right,of:list.length,time};saveStudio()}
   box.innerHTML='<section class="rule result"><label>'+(record?'New best':'Sprint finished')+'</label><h3>'+right+' of '+list.length+' in '+time+' seconds</h3>'+(missed.length?'<p>Read these again before the next round.</p>':'<p>Every first move was right. Now try the same unit in a mock test.</p>')+'</section>'+missed.map(c=>'<section class="missedcue"><h3>'+c.cue+'</h3><p><b>'+c.move+'</b></p><p>'+c.why+'</p><button data-go="'+c.topic+'">'+pageName(c.topic)+icon('arrow-up-right')+'</button></section>').join('')+'<div class="row start"><button class="primary again">Sprint again</button></div>';
   box.querySelector('.again').onclick=intro
  }
 }
 intro()
}

// ---- Mock test
const mockScopes={'1-3':'Units 1 to 3','4-6':'Units 4 to 6','7-9':'Units 7 to 9','1-9':'Whole course'};
const clock=s=>Math.floor(s/60)+':'+String(Math.max(0,s)%60).padStart(2,'0');
function mockTest(box){
 const live=studioData.mock;
 if(!live){
  box.innerHTML='<p>Standard and challenge problems with no hints and no solutions until you finish. Work in the space under each question or on paper, then enter your answers. Every answered problem counts in Practice insights.</p><div class="studiopick"><label for="mockscope">Coverage</label><select id="mockscope">'+Object.entries(mockScopes).map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join('')+toc.map((u,i)=>'<option value="'+(i+1)+'-'+(i+1)+'">Unit '+(i+1)+' · '+u.title+'</option>').join('')+'</select><label for="mocksize">Length</label><select id="mocksize"><option value="4">4 problems · 30 min</option><option value="6" selected>6 problems · 45 min</option><option value="10">10 problems · 75 min</option></select></div><button class="primary">Start the clock</button>';
  const scope=box.querySelector('#mockscope'),size=box.querySelector('#mocksize');if(studioArg)scope.value=studioArg+'-'+studioArg;
  box.lastChild.onclick=()=>{
   const [lo,hi]=scope.value.split('-').map(Number),n=+size.value,inside=i=>{let u=+bank[i].topic.split('.')[0];return u>=lo&&u<=hi};
   // At most one problem per topic while enough topics remain.
   const all=shuffle(bank.map((_,i)=>i).filter(i=>inside(i)&&(i>=count||i%3))),seen=new Set();
   const spread=all.filter(i=>!seen.has(bank[i].topic)&&seen.add(bank[i].topic)),items=[...new Set([...spread,...all])].slice(0,n).sort((a,b)=>a-b);
   studioData.mock={items,answers:{},ends:Date.now()+n*7.5*6e4,scope:scope.selectedOptions[0].textContent};saveStudio();studio()
  };return
 }
 if(live.result){mockResult(box,live);return}
 box.innerHTML='<div class="mockbar"><strong>'+live.scope+'</strong><span role="timer"></span><button class="finish">Finish and grade</button></div>';
 for(const [n,i] of live.items.entries()){
  const card=problemCard(i,false),{fields}=bank[i];card.querySelector('label').textContent='Question '+(n+1);
  card.querySelector('.solvebox').innerHTML='<div class="answergrid'+(fields.length===1?' single':'')+'">'+fields.map(([l,k],j)=>'<div class="afield"><label for="mock-'+i+'-'+j+'">'+labelTex(l)+'</label>'+(k[0]==='!'?'<select id="mock-'+i+'-'+j+'"><option value="">Select an answer…</option>'+k.slice(1).split('/').sort().map(o=>'<option>'+o+'</option>').join('')+'</select>':'<input id="mock-'+i+'-'+j+'" type="text" maxlength="240" autocomplete="off" autocapitalize="off" spellcheck="false">')+'<small class="explanation"></small><div class="typed"></div></div>').join('')+'</div>';
  card.querySelectorAll('input,select').forEach((q,j)=>{
   const key=fields[j][1],keep=live.answers[i]||[];q.value=keep[j]||'';previewAnswer(q,key);
   q.oninput=()=>{(live.answers[i]??=[])[j]=q.value;previewAnswer(q,key);q.className='';q.nextElementSibling.textContent='';saveStudio()}
  });
  box.append(card);mountInk(card.querySelector('.solvebox'),'mock-'+i)
 }
 const note=node('p','warn','');note.setAttribute('aria-live','polite');box.append(note,node('button','primary finish','Finish and grade'));
 const timer=box.querySelector('[role=timer]');let warned=false;
 function grade(){
  clearInterval(tick);
  live.result=live.items.map(i=>{
   const {fields}=bank[i],values=fields.map((_,j)=>(live.answers[i]?.[j]||'').trim());
   if(!values.some(Boolean))return 'blank';
   const ok=fields.every(([,k],j)=>compareMath(k,values[j],i)[0]===true);
   // A mock answer is a fresh, unaided attempt.
   if(records[i])Object.assign(records[i],{wrong:0,hints:0,seen:false,finished:false});
   recordAttempt(i,values,ok);return ok?'right':'wrong'
  });
  saveStudio();studio();window.scrollTo(0,0)
 }
 box.querySelectorAll('.finish').forEach(b=>b.onclick=()=>{
  let blank=0,unread=0;
  live.items.forEach(i=>bank[i].fields.forEach(([,k],j)=>{
   const v=(live.answers[i]?.[j]||'').trim(),q=$('#mock-'+i+'-'+j);if(!v){blank++;return}
   const [ok,why]=compareMath(k,v,i);if(ok===null){unread++;q.className='invalid';q.nextElementSibling.textContent=why}
  }));
  if((blank||unread)&&!warned){warned=true;note.textContent=[blank?blank+' blank field'+(blank>1?'s':''):'',unread?unread+' answer'+(unread>1?'s':'')+' the checker cannot read':''].filter(Boolean).join(' and ')+'. Fix them, or press Finish again to grade as is.';note.scrollIntoView({block:'center'});return}
  grade()
 });
 const beat=()=>{const s=Math.ceil((live.ends-Date.now())/1000);if(s<=0){grade();return}timer.textContent=clock(s);timer.classList.toggle('low',s<300)};
 const tick=setInterval(beat,1000);cleanup.push(()=>clearInterval(tick));beat()
}
function mockResult(box,live){
 const right=live.result.filter(r=>r==='right').length,n=live.items.length,pct=right/n;
 const weak=[...new Set(live.items.filter((_,j)=>live.result[j]!=='right').map(i=>bank[i].topic))];
 box.innerHTML='<section class="rule result"><label>'+live.scope+'</label><h3>'+right+' of '+n+' correct</h3><p>'+(pct===1?'A clean paper. Try a wider coverage next.':pct>=.6?'A solid base. Repair the topics below, then sit another paper.':'Go back to the lessons below before the next paper. Start with their examples.')+'</p>'+(weak.length?'<div class="lessonback">'+weak.map(t=>'<button data-go="'+t+'">'+pageName(t)+icon('arrow-up-right')+'</button>').join('')+'</div>':'')+'</section>';
 live.items.forEach((i,j)=>{
  const card=problemCard(i),r=live.result[j],given=(live.answers[i]||[]).map(v=>(v||'').trim());card.classList.add(r);
  card.querySelector('label').textContent='Question '+(j+1)+' · '+{right:'Correct',wrong:'Not correct',blank:'Left blank'}[r]+' · '+bank[i].topic;
  const out=card.querySelector('.solvebox');out.replaceChildren(...(r==='blank'?[]:bank[i].fields.map(([l,k],m)=>{
   const row=node('div','given',labelTex(l)+': '),tex=answerTex(given[m]||'',k),v=node('span',compareMath(k,given[m]||'',i)[0]?'yes':'no',tex?'<span class="eq"></span>':'');
   if(tex)v.firstChild.textContent=tex;else v.textContent=given[m]||'blank';row.append(v);return row})));
  box.append(card);mountInk(out,'mock-'+i,{quiet:true})
 });
 const again=node('button','primary','New mock test');again.onclick=()=>{forgetInk(k=>k.startsWith('mock-'));delete studioData.mock;saveStudio();studio();window.scrollTo(0,0)};box.append(again)
}
