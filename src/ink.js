// Working space: handwriting for every problem, for Apple Pencil, other pens, a finger or a mouse.
// Coordinates are stored on a page 800 units wide, so work looks the same at any size or rotation.
const inkPrefKey='mat187-ink-v1',PAGE=800,MAXH=3200,inkColors=['#242824','#1f5fbf','#c0392b'],touchFirst=matchMedia('(any-pointer:coarse)').matches;
let inkPref={},inkUsed=0,inkFull=null,inkDrawing=false,inkUnsaved=false;
try{inkPref=JSON.parse(localStorage.getItem(inkPrefKey))||{}}catch{}
const inkOpen=()=>inkPref.open??(touchFirst&&Math.min(screen.width,screen.height)>=700);
function saveInkPref(){try{localStorage.setItem(inkPrefKey,JSON.stringify(inkPref))}catch{}}
// Never redraw the page under someone who is writing.
const inkBusy=()=>inkDrawing||!!inkFull||Date.now()-inkUsed<6e4;

// ---- Storage: one IndexedDB record per problem
let inkDB;const inkPages=new Map();
function inkStore(mode,run){
 inkDB??=new Promise((ok,no)=>{const q=indexedDB.open('mat187-ink',1);q.onupgradeneeded=()=>q.result.createObjectStore('pages');q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});
 return inkDB.then(db=>new Promise((ok,no)=>{const t=db.transaction('pages',mode),q=run(t.objectStore('pages'));t.oncomplete=()=>ok(q.result);t.onerror=t.onabort=()=>no(t.error)}))
}
const blankPage=()=>({strokes:[],old:null,h:0});
function inkPage(key){
 if(!key)return Promise.resolve(blankPage());
 if(!inkPages.has(key))inkPages.set(key,Promise.resolve().then(()=>inkStore('readonly',s=>s.get(key))).then(p=>p||blankPage(),()=>blankPage()));
 return inkPages.get(key)
}
function saveInk(key,page){
 if(!key)return Promise.resolve();
 return Promise.resolve().then(()=>inkStore('readwrite',s=>page.strokes.length||page.old?s.put(page,key):s.delete(key))).then(()=>{inkUnsaved=false;if(!inkPref.kept){inkPref.kept=true;saveInkPref();navigator.storage?.persist?.().catch(()=>{})}},()=>{inkUnsaved=true;all('.inkwarn').forEach(n=>n.hidden=false)})
}
// A retry starts on a clean sheet. The last sheet stays available behind "Last attempt".
function freshInk(key){
 return inkPage(key).then(p=>{if(p.strokes.length){p.old=p.strokes;p.strokes=[];p.h=0;return saveInk(key,p)}})
}
function forgetInk(match){
 for(const k of [...inkPages.keys()])if(match(k))inkPages.delete(k);
 return Promise.resolve().then(()=>inkStore('readwrite',s=>{const q=s.openCursor();q.onsuccess=()=>{const c=q.result;if(c){if(match(c.key))c.delete();c.continue()}};return q})).catch(()=>{})
}

// ---- Drawing. A stroke is {c: colour, p: [x, y, width, x, y, width, ...]}.
function paintStroke(g,s,from=1,tail=true){
 const p=s.p,n=p.length/3;g.strokeStyle=g.fillStyle=inkColors[s.c]||inkColors[0];
 if(n===1){g.beginPath();g.arc(p[0],p[1],p[2]*.6,0,7);g.fill();return}
 const mid=(k,o)=>(p[3*k-3+o]+p[3*k+o])/2;
 for(let k=from;k<n;k++){
  g.beginPath();g.lineWidth=p[3*k-1];
  if(k===1)g.moveTo(p[0],p[1]);else g.moveTo(mid(k-1,0),mid(k-1,1));
  if(k===1)g.lineTo(mid(1,0),mid(1,1));else g.quadraticCurveTo(p[3*k-3],p[3*k-2],mid(k,0),mid(k,1));
  g.stroke()
 }
 if(tail){g.beginPath();g.lineWidth=p[3*n-1];g.moveTo(mid(n-1,0),mid(n-1,1));g.lineTo(p[3*n-3],p[3*n-2]);g.stroke()}
}
function strokeHit(s,x,y,r){
 const p=s.p;
 for(let i=0;i<p.length;i+=3){
  const j=Math.min(i+3,p.length-3),ax=p[i],ay=p[i+1],dx=p[j]-ax,dy=p[j+1]-ay,l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/l)):0;
  if(Math.hypot(ax+t*dx-x,ay+t*dy-y)<r)return true
 }
 return false
}
// Canvases far from the screen are emptied, because Safari limits total canvas memory.
const inkSeen='IntersectionObserver'in window?new IntersectionObserver(list=>list.forEach(e=>e.target.inkSee?.(e.isIntersecting)),{rootMargin:'300px'}):null;
const inkSized='ResizeObserver'in window?new ResizeObserver(list=>list.forEach(e=>e.target.inkResize?.())):null;

function mountInk(before,key,{quiet=false}={}){
 const section=before.parentElement,root=node('div','ink',''),tool=(cl,name,glyph)=>'<button type="button" class="'+cl+'" aria-label="'+name+'" title="'+name+'">'+icon(glyph)+'</button>';
 root.innerHTML='<div class="inkbar"><button type="button" class="inktoggle">'+icon('pen-line')+'<span>Working space</span><i hidden aria-label="has writing"></i></button><div class="inktools" role="toolbar" aria-label="Writing tools">'+inkColors.map((c,i)=>'<button type="button" class="inkpen" data-c="'+i+'" aria-label="'+['Black','Blue','Red'][i]+' pen" title="'+['Black','Blue','Red'][i]+' pen"><b style="background:'+c+'"></b></button>').join('')+tool('inkerase','Eraser','eraser')+tool('inkundo','Undo','undo-2')+tool('inkredo','Redo','redo-2')+tool('inkfinger','Draw with finger','hand')+tool('inkclear','Clear page','trash-2')+'<button type="button" class="inkold" hidden>Last attempt</button>'+tool('inkmax','Full screen','maximize-2')+'</div></div><div class="inkwrap"><div class="inksheet"><canvas role="img" aria-label="Handwriting area"></canvas><p class="inktip"></p></div><button type="button" class="inkmore">'+icon('plus')+'More space</button><p class="inkwarn"'+(inkUnsaved?'':' hidden')+'>This browser cannot save handwriting. It will be lost when you leave.</p></div>';
 before.before(root);
 const q=s=>root.querySelector(s),canvas=q('canvas'),g=canvas.getContext('2d'),wrap=q('.inkwrap'),sheet=q('.inksheet'),tip=q('.inktip');
 let page=blankPage(),undo=[],redo=[],color=inkPref.color||0,erasing=false,open=false,visible=!inkSeen,scale=1,ready=false;
 let live=null,liveId=null,box=null,before0=null,rub=false,spot=null;
 const bottom=()=>page.strokes.reduce((m,s)=>{for(let i=1;i<s.p.length;i+=3)if(s.p[i]>m)m=s.p[i];return m},0);
 function height(){return Math.min(MAXH,Math.max(inkFull===section?(wrap.clientHeight-64)/scale:380,page.h||0,page.strokes.length?bottom()+70:0))}
 function redraw(){
  if(!open||live)return;
  const w=sheet.clientWidth;if(!w)return;
  scale=w/PAGE;const h=height()*scale;sheet.style.height=h+'px';
  if(!visible){canvas.width=canvas.height=0;return}
  const dpr=Math.min(devicePixelRatio||1,Math.sqrt(12e6/(w*h)));
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  g.setTransform(scale*dpr,0,0,scale*dpr,0,0);g.lineCap=g.lineJoin='round';
  page.strokes.forEach(s=>paintStroke(g,s))
 }
 function sync(){
  const has=page.strokes.length>0;
  root.classList.toggle('open',open);q('.inktools').hidden=wrap.hidden=!open;q('.inktoggle').setAttribute('aria-expanded',open);q('.inktoggle i').hidden=!has;
  root.classList.toggle('has',has);root.hidden=quiet&&!has&&!page.old;
  all('.inkpen').forEach(b=>b.closest('.ink')===root&&b.setAttribute('aria-pressed',!erasing&&+b.dataset.c===color));
  q('.inkerase').setAttribute('aria-pressed',erasing);q('.inkfinger').setAttribute('aria-pressed',!!inkPref.finger);sheet.classList.toggle('finger',!!inkPref.finger);
  q('.inkundo').disabled=!undo.length;q('.inkredo').disabled=!redo.length;q('.inkclear').disabled=!has;
  q('.inkold').hidden=!page.old;q('.inkmore').disabled=height()>=MAXH;
  tip.hidden=has||!ready;tip.textContent=!touchFirst?'Write here with a mouse or pen.':inkPref.finger?'Write here with your finger or Apple Pencil.':'Write here with Apple Pencil. To use a finger, tap the hand.'
 }
 function commit(next,step=true){
  if(step){undo.push(page.strokes);if(undo.length>100)undo.shift();redo=[]}
  page.strokes=next;saveInk(key,page)
 }
 const refresh=()=>{redraw();sync()};
 function setOpen(v){open=v;sync();if(v){inkSeen?.observe(root);inkSized?.observe(sheet)}redraw()}
 root.inkSee=v=>{if(v!==visible){visible=v;redraw()}};
 let lastWidth=0;sheet.inkResize=()=>{if(sheet.clientWidth!==lastWidth){lastWidth=sheet.clientWidth;redraw()}};
 root.inkRefresh=refresh;root.inkSync=sync;

 // Pen strokes always draw. A finger scrolls the page unless finger drawing is on.
 const point=e=>[(e.clientX-box.left)/scale,(e.clientY-box.top)/scale];
 function add(e){
  const [x,y]=point(e),p=live.p,n=p.length,press=e.pointerType==='pen'&&e.pressure?e.pressure:.4;
  if(n&&Math.hypot(x-p[n-3],y-p[n-2])<.7)return;
  let w=1.3+2.9*press;if(n)w=p[n-1]*.6+w*.4;
  p.push(+x.toFixed(1),+y.toFixed(1),+w.toFixed(1))
 }
 function wipe(e){
  const [x,y]=point(e),[a,b]=spot||[x,y],steps=Math.ceil(Math.hypot(x-a,y-b)/6)||1;let left=page.strokes;
  for(let i=1;i<=steps;i++)left=left.filter(s=>!strokeHit(s,a+(x-a)*i/steps,b+(y-b)*i/steps,9));
  spot=[x,y];if(left.length!==page.strokes.length){page.strokes=left;g.clearRect(0,0,PAGE,MAXH);left.forEach(s=>paintStroke(g,s))}
 }
 function finish(keepIt){
  if(liveId===null)return;const s=live;live=null;liveId=null;inkDrawing=false;inkUsed=Date.now();
  if(rub){const now=page.strokes;if(now!==before0){page.strokes=before0;if(keepIt)commit(now)}}
  else if(keepIt&&s.p.length){
   commit([...page.strokes,s]);
   if(bottom()>height()-90)page.h=Math.min(MAXH,Math.max(page.h||0,height())+220);
   if(height()*scale>sheet.clientHeight+1){saveInk(key,page);refresh();return}
   if(s.p.length>3)paintStroke(g,s,s.p.length/3);else paintStroke(g,s);
   sync();return
  }
  refresh()
 }
 canvas.addEventListener('pointerdown',e=>{
  if(!ready||e.pointerType==='touch'&&!inkPref.finger||e.pointerType==='mouse'&&e.button)return;
  if(liveId!==null){
   // The pencil wins over a resting palm. Any second finger ends finger drawing.
   if(e.pointerType==='pen'&&live.touch)finish(false);else{if(live.touch)finish(false);return}
  }
  if(e.pointerType==='pen'&&inkPref.finger){inkPref.finger=false;saveInkPref();all('.ink').forEach(n=>n.inkSync?.())}
  e.preventDefault();document.activeElement?.closest?.('input,textarea,select')?.blur();
  try{canvas.setPointerCapture(e.pointerId)}catch{}
  box=canvas.getBoundingClientRect();liveId=e.pointerId;live={c:color,p:[]};Object.defineProperty(live,'touch',{value:e.pointerType==='touch'});
  rub=erasing||!!(e.buttons&32);before0=page.strokes;spot=null;inkDrawing=true;tip.hidden=true;
  if(rub)wipe(e);else{add(e);paintStroke(g,live)}
 });
 canvas.addEventListener('pointermove',e=>{
  if(e.pointerId!==liveId)return;
  const more=e.getCoalescedEvents?.(),events=more?.length?more:[e];
  if(rub){events.forEach(wipe);return}
  const from=Math.max(1,live.p.length/3);events.forEach(add);
  if(live.p.length/3>from||from===1&&live.p.length>3)paintStroke(g,live,from,false)
 });
 canvas.addEventListener('pointerup',e=>{if(e.pointerId===liveId)finish(true)});
 canvas.addEventListener('pointercancel',e=>{if(e.pointerId===liveId)finish(!live.touch)});
 // Safari reports the pencil as a stylus touch. Stopping those touches prevents scrolling, Scribble and the magnifier.
 const stop=e=>{if(e.cancelable&&(inkPref.finger||liveId!==null||[...e.changedTouches].some(t=>t.touchType==='stylus')))e.preventDefault()};
 canvas.addEventListener('touchstart',stop,{passive:false});canvas.addEventListener('touchmove',stop,{passive:false});
 canvas.addEventListener('contextmenu',e=>e.preventDefault());

 q('.inktoggle').onclick=()=>{if(inkFull===section)inkFullscreen(null);else{inkPref.open=!open;saveInkPref();setOpen(!open)}};
 root.querySelectorAll('.inkpen').forEach(b=>b.onclick=()=>{color=inkPref.color=+b.dataset.c;erasing=false;saveInkPref();sync()});
 q('.inkerase').onclick=()=>{erasing=!erasing;sync()};
 q('.inkundo').onclick=()=>{if(undo.length){redo.push(page.strokes);commit(undo.pop(),false);refresh()}};
 q('.inkredo').onclick=()=>{if(redo.length){undo.push(page.strokes);commit(redo.pop(),false);refresh()}};
 q('.inkfinger').onclick=()=>{inkPref.finger=!inkPref.finger;saveInkPref();all('.ink').forEach(n=>n.inkSync?.())};
 q('.inkclear').onclick=()=>{page.h=0;commit([]);refresh()};
 q('.inkold').onclick=e=>{const now=page.strokes;page.strokes=page.old;page.old=now;page.h=0;undo=[];redo=[];saveInk(key,page);e.currentTarget.textContent=e.currentTarget.textContent==='Last attempt'?'This attempt':'Last attempt';refresh()};
 q('.inkmore').onclick=()=>{page.h=Math.min(MAXH,height()+300);saveInk(key,page);refresh()};
 q('.inkmax').onclick=()=>inkFullscreen(inkFull===section?null:section);
 if(inkFull===section)markFull(section,true);
 inkPage(key).then(p=>{page=p;ready=true;if(inkFull===section)setOpen(true);else refresh()});
 setOpen(!quiet&&inkOpen())
}
// Full screen puts the question, the page and the answer box together.
let inkScroll=0;
function markFull(section,on){
 const b=section.querySelector('.inkmax');if(!b)return;
 b.innerHTML=icon(on?'minimize-2':'maximize-2');b.title=on?'Exit full screen':'Full screen';b.setAttribute('aria-label',b.title)
}
function inkFullscreen(section){
 const from=inkFull;inkFull=section;
 if(from){from.classList.remove('inkfull');markFull(from,false)}
 document.body.classList.toggle('inklock',!!section);
 if(section){
  inkScroll=scrollY;section.classList.add('inkfull');markFull(section,true);section.scrollTop=0
 }else if(from?.isConnected)window.scrollTo(0,inkScroll);
 (section||from)?.querySelector('.ink')?.inkRefresh?.()
}
addEventListener('keydown',e=>{if(e.key==='Escape'&&inkFull)inkFullscreen(null)});
addEventListener('resize',()=>{if(inkFull)inkFull.querySelector('.ink')?.inkRefresh()});

// ---- Math keys for touch screens, where ^ and similar keys are hard to reach
const mathKeys=[['x²','^2'],['xⁿ','^'],['( )','()'],['a/b','/'],['√','sqrt()'],['π','pi'],['eˣ','e^()'],['ln','ln()'],['sin','sin()'],['cos','cos()'],['|x|','abs()'],['∞','inf'],['+ C',' + C']];
function typeMath(input,text){
 const a=input.selectionStart??input.value.length,b=input.selectionEnd??a,picked=input.value.slice(a,b),wrap=text.endsWith('()');
 const put=wrap?text.slice(0,-1)+picked+')':text;if(input.value.length+put.length>input.maxLength&&input.maxLength>0)return;
 input.value=input.value.slice(0,a)+put+input.value.slice(b);const at=a+put.length-(wrap&&!picked?1:0);
 input.focus({preventScroll:true});input.setSelectionRange(at,at);input.dispatchEvent(new Event('input',{bubbles:true}))
}
if(touchFirst)document.addEventListener('focusin',e=>{
 const input=e.target;if(!input.matches?.('.afield input'))return;
 const field=input.parentElement;if(field.querySelector('.mathkeys'))return;
 // The keys stay until another box is used, so buttons below never move under a tap.
 all('.mathkeys').forEach(n=>n.remove());
 const bar=node('div','mathkeys',mathKeys.map(([label,text])=>'<button type="button" tabindex="-1" data-key="'+text+'">'+label+'</button>').join(''));bar.setAttribute('aria-label','Math keys');
 bar.addEventListener('pointerdown',e=>e.preventDefault());bar.onclick=e=>{const b=e.target.closest('[data-key]');if(b&&!input.disabled)typeMath(input,b.dataset.key)};
 field.append(bar)
});
