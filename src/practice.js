const recordKey='mat187-practice-v1';
let records={},temporary=false;
try{records=JSON.parse(localStorage.getItem(recordKey))||{}}catch{temporary=true}
function saveResults(){
 try{localStorage.setItem(recordKey,JSON.stringify(records));syncSoon()}catch{temporary=true}
 if(temporary&&$('.insight'))$('.insight').title='Storage unavailable. Results are temporary.'
}
function needsReview(r){return !!(r&&(r.missed||r.help)&&!r.secure)}
function accuracy(n,d){return d?Math.round(n*100/d)+'%':'—'}
function gotoExercise(i,fresh=false){
 const item=bank[i];
 if(fresh&&records[i]){let r=records[i];r.answer=[];r.wrong=0;r.hints=0;r.seen=false;r.finished=false;r.lastTried=null;r.draft=false;saveResults();freshInk('q'+i)}
 show(i<count?item.topic+'.p':'review');
 let box=$('[data-exercise="'+i+'"]');box.parentElement.scrollIntoView({block:'start'});if(!touchFirst)box.querySelector('input,select')?.focus({preventScroll:true})
}
function trouble(i){
 let r=records[i]||{};
 return [i>=count?'Mixed '+(i-count+1):['Warm-up','Standard','Challenge'][i%3],r.missed?r.missed+' missed check'+(r.missed===1?'':'s'):'',r.help?'Used support':''].filter(Boolean).join(' · ')
}
function dashboard(){
 let root=$('#insights'),allRows=bank.map((x,i)=>({...x,i,r:records[i]}));
 const tried=allRows.filter(a=>a.r?.checks),reviewRows=allRows.filter(a=>needsReview(a.r)).sort((a,b)=>b.r.missed-a.r.missed||b.r.help-a.r.help||b.r.time-a.r.time);
 const first=tried.filter(a=>a.r.first).length;
 root.innerHTML='<div class="lead">See where you needed help, then retry those questions without hints.</div><div class="statlines"><div><b>'+tried.length+' / 341</b>Attempted</div><div><b>'+accuracy(first,tried.length)+'</b>First try, unaided</div><div><b>'+reviewRows.length+'</b>To revisit</div></div><div id="priorities"></div><h2>Across all units</h2><p class="subtext">Open a unit for topic scores. Each mixed question counts toward one main topic. Bars show first-try solves in green, other attempts in orange and untried problems in grey.</p><div id="unitbreak"></div><details class="explain"><summary>How the tracker works</summary><p>First-try accuracy counts distinct attempted problems answered correctly on the first valid check without help. Invalid formatting does not count. An incorrect submission, hint or opened solution puts an item in review. A fresh retry answered correctly without help clears it. Historical accuracy stays unchanged. Previously self-marked work counts toward course completion only.</p><p>'+(cloudOn?'Your record is kept in this browser. If you sign in, a copy is stored with your account and follows you to other devices.':'Answers and analytics stay in this browser on this device. A local file and the live site use separate storage. Clearing site data clears this history.')+'</p></details>';
 let top=$('#priorities');
 if(!reviewRows.length)top.innerHTML='<section class="rule"><label>'+(tried.length?'No pending retries':'Start your learning record')+'</label><p>'+(tried.length?'You have no missed or assisted problems waiting for review.':'Complete a practice problem to start measuring accuracy. Unattempted topics stay ungraded.')+'</p><button class="primary" id="begin">Continue practice →</button></section>';
 else{
  let groups={};for(let row of reviewRows)(groups[row.topic]??=[]).push(row);
  let priority=Object.values(groups).sort((a,b)=>b.length-a.length||b[0].r.missed-a[0].r.missed);
  top.innerHTML='<h2>Review queue</h2><p class="subtext">Ranked by number of problems still to revisit, then by missed checks. A clean retry clears a problem.</p>';
  for(let group of priority){
   let d=node('details','queue','<summary>'+pageName(group[0].topic)+' <strong>'+group.length+'</strong></summary>');
   d.open=group===priority[0];
   for(let {i} of group){let row=node('div','row','<span>'+trouble(i)+'</span><button>Retry '+icon('arrow-right')+'</button>');row.querySelector('button').onclick=()=>gotoExercise(i,true);d.append(row)}
   d.append(node('button','unitjump','Review lesson'));d.lastChild.dataset.go=group[0].topic;top.append(d)
  }
 }
 if($('#begin'))$('#begin').onclick=()=>gotoExercise(allRows.find(a=>!a.r?.finished&&!done.has(a.i))?.i??0,true);
 for(let [j,u] of toc.entries()){
  const unit=allRows.filter(a=>a.topic.split('.')[0]===String(j+1)),attempted=unit.filter(a=>a.r?.checks),clean=attempted.filter(a=>a.r.first),pending=unit.filter(a=>needsReview(a.r));
  let details=node('details','unitdetail','<summary><span>'+(j+1)+'　'+u.title+'</span><span>'+accuracy(clean.length,attempted.length)+'</span><small>'+attempted.length+' of '+unit.length+' tried · '+pending.length+' to revisit</small><div class="fill"><i style="width:'+100*clean.length/unit.length+'%"></i><i style="width:'+100*(attempted.length-clean.length)/unit.length+'%"></i></div></summary>');
  details.append(node('div','subtext','Topic · first-try answers / problems tried'));
  for(let [k,name] of u.items.entries()){
   let id=(j+1)+'.'+(k+1),subset=unit.filter(a=>a.topic===id),tries=subset.filter(a=>a.r?.checks),first=tries.filter(a=>a.r.first),pending=subset.filter(a=>needsReview(a.r));
   let btn=node('button','topicdetail','<span>'+id+'　'+name+'</span><small>'+(tries.length?first.length+' / '+tries.length:'Untried')+(pending.length?'　· '+pending.length+' to revisit':'')+'</small>');btn.dataset.go=id+'.p';details.append(btn);
  }
  $('#unitbreak').append(details)
 }
 if(temporary)root.prepend(node('p','warn','Storage is unavailable. This session’s changes may not persist.'))
}
// Set the math inside a plain answer label, such as "Mass M(t)" or "Interval of x".
const labelMath=/\[[\d, π]+[\])]|a\(n\+1\) \/ a\(n\)|2 − a\(n\)|S − S₇|a\(n\+1\)|a\(n\)|M=1|\+ C\b|\b[A-Z]′|[−+]\d+|\b[b-zB-Z]\((?:\w)\)|\b(?:[b-zB-HJ-Z]|A(?= for)|xi)\b(?!['’])|\ba$|^A$|ξ|y[₁₂]|\bpi\/3/g;
function labelTex(label){
 // These checks stand in for lookbehind, which Safari before 16.4 cannot parse.
 const skip=(m,at)=>{const prev=label[at-1]||'';return /^[a-z]\(\w\)$/i.test(m)&&m!=='a(n)'?/[(°/]/.test(prev):/^(?:[b-zB-HJ-Z]|A|xi)$/.test(m)&&label!=='A'?/[(°/.]/.test(prev):m==='a'&&!label.slice(0,at).endsWith('of ')};
 return toHTML(label.replace(labelMath,(m,at)=>skip(m,at)?m:'$'+m.replace('a(n+1) / a(n)','\\frac{a_{n+1}}{a_n}').replace('a(n+1)','a_{n+1}').replace('a(n)','a_n').replace('π','\\pi').replace('S₇','S_7').replace('y₁','y_1').replace('y₂','y_2').replace(/xi|ξ/,'\\xi').replace('′',"'").replace('−','-').replace('pi/3','\\frac{\\pi}{3}')+'$'))
}
function previewAnswer(input,key){
 let box=input.parentElement.querySelector('.typed'),tex=answerTex(input.value,key);if(!box)return;
 box.innerHTML=tex?'<span class="eq"></span>':'';if(tex){box.firstChild.textContent='\\displaystyle '+tex;typeset(box)}
}
// Count one checked answer. Shared by the exercises and the mock test.
function recordAttempt(i,values,ok){
 let r=records[i]??={answer:[],checks:0,missed:0,wrong:0,hints:0,help:0};
 if(!r.checks)r.first=ok&&!r.help;
 r.lastTried=JSON.stringify(values);r.answer=values;r.checks++;r.draft=false;r.time=Date.now();
 if(ok){r.finished=true;r.secure=!r.hints&&!r.wrong&&!r.seen;done.add(i);update()}
 else{r.missed++;r.wrong++;r.secure=false}
 saveResults();return r
}
function renderExercise(box){
 let i=+box.dataset.exercise,{fields,hints,topic}=bank[i],section=box.parentElement;
 let r=records[i]??{answer:[],checks:0,missed:0,wrong:0,hints:0,help:0},solution=section.querySelector('.solution'),mix=i>=count;
 const write=()=>{records[i]=r;saveResults()};
 const help=()=>{if(!r.finished){r.help++;r.secure=false;r.time=Date.now()}write()};
 const old=done.has(i)&&!r.checks;
 let form=node('form','tester','<div class="answergrid"></div><div class="actions"><button class="primary check" type="submit">'+icon('check')+' Check answer</button><button class="hintbtn" type="button"></button></div><div class="response" aria-live="polite"></div><div class="hintlist"></div><div class="history"></div>');
 box.replaceChildren(form);mountInk(box,'q'+i);
 let grid=form.querySelector('.answergrid'),message=form.querySelector('.response'),actions=form.querySelector('.actions'),hint=actions.lastChild,submit=actions.firstChild,history=form.lastChild,helpList=form.querySelector('.hintlist');
 const inputs=fields.map(([label,key],j)=>{
  let el=node('div','afield','');let l=node('label','','');l.innerHTML=labelTex(label);l.htmlFor='answer-'+i+'-'+j;el.append(l);
  let input=document.createElement(key[0]==='!'?'select':'input');input.id=l.htmlFor;
  if(key[0]==='!'){
    input.add(new Option('Select an answer…',''));let opts=key.slice(1).split('/'),rotate=(17*i+7*j+1)%opts.length;
    for(let v of [...opts.slice(rotate),...opts.slice(0,rotate)])input.add(new Option(v,v))
  }else{
    input.type='text';input.maxLength=240;input.spellcheck=false;input.autocomplete='off';input.setAttribute('autocapitalize','off');
    input.placeholder=key[0]==='~'?'Interval, e.g. (0, 2]':i<30&&key.endsWith('+C')?'Expression + C':'Type an exact value or expression';
  }
  input.value=r.answer[j]||'';el.append(input,node('small','explanation',''),node('div','typed',''));grid.append(el);previewAnswer(input,key);
  input.oninput=()=>{previewAnswer(input,key);r.answer[j]=input.value;r.draft=true;write();input.removeAttribute('aria-invalid');input.className='';input.nextElementSibling.textContent='';message.replaceChildren();message.className='response'};
  return input
 });
 if(fields.length===1)grid.classList.add('single');
 function drawHints(){
   hint.innerHTML=icon('lightbulb')+(r.hints>=2?'Hints shown':r.hints?'Next hint · 2/2':'Hint · 1/2');hint.disabled=r.hints>=2;
   helpList.innerHTML=hints.slice(0,r.hints).map((v,n)=>'<div class="helpitem"><label>Hint '+(n+1)+'</label>'+v+'</div>').join('')
 }
 function info(){
  history.innerHTML=(r.checks?r.checks+' check'+(r.checks===1?'':'s')+' · '+(r.first?'Correct on first try':'First try needed work'):old?'Previously self-marked':mix?'Mixed review · '+topic:'')+(needsReview(r)?' <span>In review queue</span>':'');
  if(temporary)history.textContent+=' · Session only'
 }
 function feedback(good,headline,reason){
  message.className='response '+(good?'right':'rethink');message.replaceChildren(node('strong','',good?icon('circle-check')+' '+headline:headline));
  let msg=document.createElement('div');msg.textContent=reason;message.append(msg)
 }
 function success(){
   let clean=!r.wrong&&!r.hints&&!r.seen;
   inputs.forEach(a=>{a.disabled=true;a.className='valid';a.nextElementSibling.textContent=''});actions.hidden=true;
   feedback(true,clean?'Correct · independent solve':'Correct · with support',clean?'Saved to your progress. Compare your reasoning with the worked solution.':'Try it again later without hints to clear it from the review queue.');
   const retry=node('button','retry','Retry from scratch');retry.type='button';retry.onclick=()=>gotoExercise(i,true);message.append(retry);
   if(needsReview(r)){const nav=node('button','retry','Review queue');nav.type='button';nav.dataset.go='progress';message.append(nav)}
 }
 hint.onclick=()=>{if(r.hints<2){r.hints++;help();drawHints();if(message.classList.contains('rethink'))message.lastChild.textContent=r.hints===1?'Try the suggested step. Another hint is available if you need it.':'Use both hints to retry the problem, or compare your steps with the solution.';info()}};
 function reveal(){if(!r.seen&&!r.finished){r.seen=true;help();info()}}
 if(solution){solution.ontoggle=()=>{if(solution.open)reveal()}}
 if(mix){let go=section.querySelector('[data-go^="ans"]');if(go)go.onclick=reveal}
 function grade(replay=false){
  let values=inputs.map(q=>q.value.trim()),scores=values.map((v,j)=>compareMath(fields[j][1],v,i)),incomplete=scores.some(x=>x[0]===null),ok=scores.every(x=>x[0]),total=scores.filter(x=>x[0]).length;
  scores.forEach(([pass,reason],j)=>{let q=inputs[j];q.className=pass?'valid':'invalid';q.setAttribute('aria-invalid',String(!pass));q.nextElementSibling.textContent=pass&&inputs.length>1?'Correct':reason});
  if(incomplete){feedback(false,'Check the input format','No attempt counted. Complete all fields using the input guide.');return}
  if(!replay)r.answer=values;if(!replay&&(!r.lastTried||JSON.stringify(values)!==r.lastTried)){
    records[i]=r;recordAttempt(i,values,ok);if(ok)solvedToday(i)
  }
  if(ok)success();
  else feedback(false,fields.length>1?total+' of '+fields.length+' parts correct':'Not quite yet',r.hints===0?'Try the first hint for a starting point.':r.hints===1?'Open the second hint for the next step.':'Compare your setup with the worked solution, then try again.');
  info()
 }
 form.onsubmit=e=>{e.preventDefault();if(!r.finished)grade()};
 drawHints();info();if(r.finished)success();else if(!r.draft&&r.lastTried)grade(true)
}
function setupPractice(){
 if(current==='progress'){dashboard();return}
 if(!$('.solvebox'))return;
 let tips=node('details','formathelp','<summary>'+icon('circle-help')+' How to enter answers</summary><p>Use <code>2x</code>, <code>x^2</code>, <code>sqrt(3)</code>, <code>ln(abs(x))</code>, <code>exp(t)</code>, <code>sin(x)</code>, <code>atan(x)</code>, <code>pi</code> and parentheses. Write <code>1/(2x)</code> to divide by the entire product. Enter only the right-hand side in the stated units.</p><p>Use <code>[-1, 2)</code> for intervals and <code>inf</code> for infinity. For variables, match the case shown. For Unit 1 indefinite integrals include <code>+ C</code>. Use exact values or at least five significant digits. The typeset preview under the box shows how your entry was read.</p><p>Expressions are compared at sampled points. For proofs, models and series, the fields check specific results. Compare domain restrictions and written reasoning with the full solution. Hints and individual solution reveals add unfinished questions to your review queue.</p>');
 const drill=drills.find(d=>d.topic===current.replace('.p',''));
 let row=node('div','practicebar','');let link=node('button','reviewjump',icon('chart-no-axes-combined')+' Practice insights');link.dataset.go='progress';row.append(link);if(drill){let b=node('button','reviewjump',icon('wand-sparkles')+' Endless drill');b.dataset.studio='drill:'+drill.topic;row.append(b)}row.append(tips);
 $('article>p').after(row);
 all('.solvebox').forEach(renderExercise)
}
