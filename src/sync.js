// Optional Discord sign-in. Progress always lives in this browser first and is copied to the account when signed in.
const cloudKey='mat187-cloud-v1',cloudOn=!!cloudApi&&/^https?:$/.test(location.protocol);
let cloud={},syncing=false,syncAgain=false,syncTimer=0,applying=false,mirroring=false,syncNote='',lastPull=0,awaitingChoice=false;
try{cloud=JSON.parse(localStorage.getItem(cloudKey))||{}}catch{}
const signedIn=()=>cloudOn&&!!cloud.token;
function saveCloud(){try{localStorage.setItem(cloudKey,JSON.stringify(cloud));return true}catch{return false}}
const localProgress=()=>JSON.parse(JSON.stringify({done:[...done].sort((a,b)=>a-b),last,records,saved:[...saved].sort(),notes,studio:studioData}));
const hasProgress=p=>!!(p.done.length||Object.keys(p.records).length||p.saved.length||Object.keys(p.notes).length);
async function cloudCall(method,route,body){
 const reply=await fetch(cloudApi+route,{method,headers:{...(cloud.token?{Authorization:'Bearer '+cloud.token}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
 const data=await reply.json().catch(()=>({}));
 if(!reply.ok&&reply.status!==409)throw Object.assign(Error(data.error||'The server could not be reached.'),{status:reply.status});
 return {status:reply.status,data}
}
function applyProgress(p){
 const before=localProgress();if(sameData(before,p))return;
 applying=true;
 done=new Set(p.done);last=p.last;records=p.records;saved=new Set(p.saved);notes=p.notes;studioData=p.studio;
 saveResults();saveStudio();keep();update();applying=false;
 refreshPage()
}
// Redraw pages that show saved answers, but never while someone is typing.
function refreshPage(){
 const typing=document.activeElement?.closest?.('input,select,textarea'),live=current==='studio'&&studioTab!=='daily'&&studioTab!=='mock';
 if(typing||live||inkBusy()||$('#panel').open)return;
 if($('.solvebox')||$('[data-topic]')||['progress','studio'].includes(current)){const y=scrollY;show(current);window.scrollTo(0,y)}
}
function syncSoon(){if(!signedIn()||applying||awaitingChoice)return;clearTimeout(syncTimer);syncTimer=setTimeout(()=>syncNow(),window.syncDelay??5000)}
async function syncNow(pull=false){
 if(!signedIn()||awaitingChoice)return false;
 if(syncing){syncAgain=true;return false}
 syncing=true;clearTimeout(syncTimer);let good=false;
 try{
  let remote=null;
  if(pull||cloud.version===undefined){remote=(await cloudCall('GET','/progress')).data;lastPull=Date.now()}
  for(let tries=0;tries<6;tries++){
   if(remote){
    if(remote.user)cloud.user=remote.user;
    applyProgress(mergeProgress(cloud.base||{},localProgress(),remote.data));
    cloud.version=remote.version;cloud.base=remote.data
   }
   const mine=localProgress();
   if(sameData(mine,cloud.base||{})){good=true;break}
   const {status,data}=await cloudCall('PUT','/progress',{version:cloud.version,data:mine});
   if(status===409){remote=data;continue}
   cloud.version=data.version;cloud.base=mine;good=true;break
  }
  syncNote=good?'Saved to your account at '+new Date().toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):'Not saved yet. It will retry.'
 }catch(e){
  if(e.status===401){delete cloud.token;syncNote='Your sign-in ended. Sign in again to keep saving to your account.'}
  else syncNote=e.status?e.message:'You are offline. Progress is safe on this device and will sync later.'
 }
 saveCloud();syncing=false;showAccount();
 if(syncAgain){syncAgain=false;syncSoon()}
 return good
}
const randomHex=()=>[...crypto.getRandomValues(new Uint8Array(32))].map(b=>b.toString(16).padStart(2,'0')).join('');
async function signIn(){
 const verifier=randomHex(),hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier));
 cloud.pending={verifier,until:Date.now()+6e5};
 if(!saveCloud()){syncNote='This browser blocks storage, so signing in cannot work here.';showAccount();return}
 location.href=cloudApi+'/login?challenge='+[...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,'0')).join('')
}
async function finishSignIn(){
 const m=/^#login(-error)?=(\w+)$/.exec(location.hash);if(!m)return;
 history.replaceState(null,'',location.pathname+location.search);
 const pending=cloud.pending;delete cloud.pending;saveCloud();
 if(m[1])syncNote=m[2]==='denied'?'Discord sign-in was cancelled.':'Discord sign-in did not finish. Please try again.';
 else if(!pending||pending.until<Date.now())syncNote='This sign-in expired. Please try again.';
 else try{
  const {data}=await cloudCall('POST','/session',{ticket:m[2],verifier:pending.verifier}),other=cloud.owner&&cloud.owner.id!==data.user.id;
  if(cloud.owner?.id!==data.user.id){delete cloud.base;delete cloud.version}
  cloud.token=data.token;cloud.user=data.user;awaitingChoice=!!other&&hasProgress(localProgress());
  if(!awaitingChoice){cloud.owner=data.user;saveCloud();await syncNow(true)}
 }catch(e){syncNote=e.status?e.message:'The server could not be reached. Please try again.'}
 openPanel('account')
}
async function wipeDevice(){
 await forgetInk(()=>true);
 for(const k of [key,'mat187-u1-v1',recordKey,noteKey,studioKey,cloudKey,inkPrefKey])try{localStorage.removeItem(k)}catch{}
 location.reload()
}
async function signOut(clear){
 clearTimeout(syncTimer);
 if(!awaitingChoice){
  const saved=await syncNow();
  if(clear&&!saved){syncNote='Your latest work has not reached your account, so nothing was cleared. Check your connection and try again.';showAccount();return}
 }
 cloudCall('DELETE','/session').catch(()=>{});
 if(clear){wipeDevice();return}
 delete cloud.token;awaitingChoice=false;syncNote='You are signed out. Progress stays on this device.';saveCloud();showAccount()
}
async function deleteAccount(){
 try{await cloudCall('DELETE','/account');cloud={};syncNote='Your account copy is deleted. Progress stays on this device.';saveCloud()}
 catch(e){syncNote=e.status?e.message:'The server could not be reached. Nothing was deleted.'}
 showAccount()
}
function showAccount(){
 const button=$('#account');button.hidden=!cloudOn;if(!cloudOn)return;
 const name=cloud.user?.name||'';
 button.classList.toggle('in',signedIn());button.replaceChildren();
 if(signedIn())button.append([...name][0]?.toUpperCase()||'?');else button.textContent='Sign in';
 button.title=signedIn()?'Account: '+name:'Sign in with Discord';button.setAttribute('aria-label',button.title);
 const box=$('#panel').open&&$('#body .account');if(box)accountPanel(box)
}
function accountPanel(box){
 const add=(cl,text,fn)=>{const b=node('button',cl,'');b.textContent=text;b.onclick=async()=>{b.disabled=true;await fn();if(b.isConnected)b.disabled=false};box.append(b)},say=text=>{const p=node('p','','');p.textContent=text;box.append(p)};
 box.replaceChildren();
 if(!signedIn()){
  say('Sign in to keep your progress, notes and bookmarks on every device. What you have done on this device is added to your account. Handwriting stays on this device.');
  add('discord','Sign in with Discord',signIn);
  say('The textbook stores your Discord ID and display name with your progress. It cannot see your email, messages or servers.')
 }else if(awaitingChoice){
  say('This device has progress from '+cloud.owner.name+'’s account. You are signing in as '+cloud.user.name+'.');
  const start=async mine=>{if(!mine){applyProgress({done:[],last:{},records:{},saved:[],notes:{},studio:{}});await forgetInk(()=>true)}awaitingChoice=false;cloud.owner=cloud.user;await syncNow(true)};
  add('primary','Use only my account’s progress',()=>start(false));
  add('','Add this device’s progress to my account',()=>start(true));
  add('','Cancel',()=>signOut(false))
 }else{
  say('Signed in as '+cloud.user.name+'.');
  add('primary','Sync now',()=>syncNow(true));
  add('','Sign out',()=>signOut(false));
  add('','Sign out and clear this device',()=>signOut(true));
  const more=node('details','','<summary>Delete my account data</summary><p>This removes your progress, notes and sign-in from the server. The copy on this device stays.</p>'),b=node('button','','Delete from server');
  b.onclick=()=>{b.disabled=true;deleteAccount()};more.append(b);box.append(more)
 }
 const status=node('div','status','');status.setAttribute('aria-live','polite');status.textContent=syncNote;box.append(status)
}
// Another tab changed something: take its copy, and redraw without writing anything back.
function readSaved(){
 const get=k=>{try{return JSON.parse(localStorage.getItem(k))||{}}catch{return {}}},c=get(key),n=get(noteKey);
 applying=true;done=new Set(c.done||[]);last=c.last||{};records=get(recordKey);saved=new Set(n.saved||[]);notes=n.notes||{};studioData=get(studioKey);applying=false
}
function startSync(){
 showAccount();if(!cloudOn)return;
 $('#account').onclick=()=>openPanel('account');
 addEventListener('storage',e=>{
  if(e.key===cloudKey){try{cloud=JSON.parse(e.newValue)||{}}catch{cloud={}}showAccount()}
  else if([key,recordKey,noteKey,studioKey].includes(e.key)){readSaved();mirroring=true;try{update();refreshPage()}finally{mirroring=false}}
 });
 addEventListener('online',()=>syncNow(true));
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(syncTimer)syncNow()}else if(Date.now()-lastPull>6e4)syncNow(true)});
 if(/^#login/.test(location.hash))finishSignIn();else syncNow(true)
}
