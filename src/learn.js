// Lesson extras: a prediction before the theory, and a flawed solution to repair after the traps.
function thinkFirst(id){
 const {ask,reveal}=sparks[id];
 const card=node('section','think','<label>'+icon('lightbulb')+' Think first</label><h3>'+ask+'</h3><button class="reveal">I have a guess. Show me</button><div class="feedback" aria-live="polite"></div>');
 $('article .lead').after(card);
 const open=card.querySelector('.reveal'),out=card.lastChild;
 open.onclick=()=>{open.hidden=true;out.innerHTML=reveal}
}
function spotSlip(id){
 const {steps,bad,fix}=sparks[id];
 const card=node('section','slip','<label>'+icon('pen-line')+' Spot the slip</label><h3>One line of this solution is wrong. Which one?</h3><div class="answers">'+steps.map((s,i)=>'<button><span>'+(i+1)+'</span><div>'+s+'</div></button>').join('')+'</div><div class="feedback" aria-live="polite"></div>');
 $('.trap').after(card);
 const lines=[...card.querySelectorAll('.answers button')],out=card.lastChild;
 lines.forEach((b,i)=>b.onclick=()=>{
  const ok=i+1===bad;b.classList.add(ok?'yes':'no');
  if(ok)lines.forEach(x=>x.disabled=true);
  out.innerHTML=ok?'<b>Found it. </b>'+fix:'<b>Not that line. </b>'+(i+1>bad?'The mistake happens before this line.':'This line holds up. Keep reading.')
 })
}
// Per-topic completion marks on a unit overview page.
function unitProgress(){
 all('[data-topic]').forEach(em=>{
  const [u,t]=em.dataset.topic.split('.'),n=[0,1,2].filter(j=>done.has(toc[u-1].offset+3*(t-1)+j)).length;
  em.textContent=n===3?'✓':n+'/3';em.classList.toggle('full',n===3)
 })
}
