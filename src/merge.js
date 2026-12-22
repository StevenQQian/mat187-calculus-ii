// Combine this device's progress with the account copy. `base` is the last copy both sides agreed on.
const stable=v=>JSON.stringify(v,(k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.entries(x).sort(([a],[b])=>a<b?-1:1)):x);
const sameData=(a,b)=>stable(a)===stable(b);
function mergeMap(base={},mine={},theirs={},settle=a=>a,keep=false){
 const out={};
 for(const k of new Set([...Object.keys(mine),...Object.keys(theirs)])){
  const b=base[k],m=mine[k],t=theirs[k];
  let v=sameData(m,b)?t:sameData(t,b)?m:m===undefined?t:t===undefined?m:settle(m,t,b);
  if(v===undefined&&keep)v=m??t;
  if(v!==undefined)out[k]=v
 }
 return out
}
const mergeSet=(base=[],mine=[],theirs=[])=>{const map=a=>Object.fromEntries(a.map(x=>['k'+x,x]));return Object.values(mergeMap(map(base),map(mine),map(theirs)))};
const laterRecord=(m,t)=>(t.time||0)>(m.time||0)||(t.time||0)===(m.time||0)&&(t.checks||0)>(m.checks||0)?t:m;
const betterSprint=(m,t)=>t.right/t.of>m.right/m.of||t.right/t.of===m.right/m.of&&t.time<m.time?t:m;
const dayValue=d=>{const [y,m,x]=String(d||'0-0-0').split('-').map(Number);return y*400+m*32+x};
function mergeStudio(base={},mine={},theirs={}){
 const out=mergeMap(base,mine,theirs);
 out.sprint=mergeMap(base.sprint,mine.sprint,theirs.sprint,betterSprint,true);
 const [a,b]=[mine.daily,theirs.daily];
 if(a&&b)out.daily=a.day!==b.day?(dayValue(a.day)>dayValue(b.day)?a:b):sameData(a.list,b.list)?{...a,solved:[...new Set([...a.solved,...b.solved])]}:a.solved.length>=b.solved.length?a:b;
 else if(a||b)out.daily=a||b;
 const [x,y]=[dayValue(mine.lastFull),dayValue(theirs.lastFull)],top=x>y||x===y&&(mine.streak||0)>=(theirs.streak||0)?mine:theirs;
 if(top.lastFull){out.lastFull=top.lastFull;out.streak=top.streak}
 return out
}
function mergeProgress(base,mine,theirs){
 return {
  done:[...new Set([...(mine.done||[]),...(theirs.done||[])])].sort((a,b)=>a-b),
  last:mergeMap(base.last,mine.last,theirs.last),
  records:mergeMap(base.records,mine.records,theirs.records,laterRecord,true),
  saved:mergeSet(base.saved,mine.saved,theirs.saved).sort(),
  // Both devices changed the same note: keep both texts unless one contains the other.
  notes:mergeMap(base.notes,mine.notes,theirs.notes,(m,t)=>m.includes(t)?m:t.includes(m)?t:m+'\n\n'+t),
  studio:mergeStudio(base.studio,mine.studio,theirs.studio)
 }
}
if(typeof module!=='undefined')module.exports={mergeProgress,sameData};
