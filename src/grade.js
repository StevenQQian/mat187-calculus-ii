// Bounded expression interpreter. Inputs are parsed into arithmetic, never executed as JavaScript.
const funcs={sqrt:Math.sqrt,sin:Math.sin,cos:Math.cos,tan:Math.tan,sec:x=>1/Math.cos(x),csc:x=>1/Math.sin(x),cot:x=>1/Math.tan(x),exp:Math.exp,ln:Math.log,log:Math.log,abs:Math.abs,atan:Math.atan,asin:Math.asin,acos:Math.acos,arctan:Math.atan,arcsin:Math.asin,arccos:Math.acos};
const keys=Object.keys(funcs).sort((a,b)=>b.length-a.length);
function mathInput(raw){
 const s=raw.trim().replace(/−|–/g,'-').replace(/[·×⋅]/g,'*').replace(/÷/g,'/').replace(/π/gi,'pi').replace(/√/g,'sqrt').replace(/ξ/g,'xi').replace(/²/g,'^2').replace(/³/g,'^3').replace(/⁴/g,'^4').replace(/\*\*/g,'^').replace(/\|([^|]+)\|/g,'abs($1)').replace(/\s+/g,'').replace(/\[/g,'(').replace(/\]/g,')');
 if(!s||s.length>240)throw Error('Enter a math expression up to 240 characters.');
 let a=[],idx=0,v=new Set();
 while(idx<s.length){
  let rest=s.slice(idx),t=rest.match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/)?.[0]||keys.find(k=>rest.startsWith(k))||rest.match(/^(?:pi|xi|[a-zA-Z+*/^!()-])/)?.[0];
  if(!t)throw Error('Use numbers, parentheses, ^ for powers and function names such as sqrt(x).');
  idx+=t.length;a.push(t)
 }
 let i=0;
 // Each parsed piece also carries its LaTeX form (tex) and binding strength (rank) for the live preview.
 const tag=(f,tex,rank)=>Object.assign(f,{tex,rank}),wrap=(e,low)=>e.rank<=low?'\\left('+e.tex+'\\right)':e.tex;
 function read(min=0){
  let t=a[i++],lhs;
  if(t==='-'||t==='+'){const r=read(3);lhs=tag(o=>(t==='-'?-1:1)*r(o),t+wrap(r,2),2.5)}
  else if(t==='('){const r=read();if(a[i++]!==')')throw Error('Check your parentheses.');lhs=tag(o=>r(o),r.tex,r.rank)}
  else if(t==='e'||t==='pi'||Number.isFinite(+t)){const n=t==='pi'?Math.PI:t==='e'?Math.E:+t;lhs=tag(()=>n,t==='pi'?'\\pi ':t.replace(/[eE]\+?(-?\d+)$/,'\\cdot10^{$1}'),9)}
  else if(keys.includes(t)){
   if(a[i]!=='(')throw Error('Use parentheses around the argument, for example sin(2x).');
   let r=read(6),p='\\left('+r.tex+'\\right)',n=t.replace(/^a(?=sin|cos|tan)/,'arc');
   lhs=tag(o=>funcs[t](r(o)),...(t==='sqrt'?['\\sqrt{'+r.tex+'}',9]:t==='abs'?['\\left\\lvert '+r.tex+'\\right\\rvert ',9]:t==='exp'?['e^{'+r.tex+'}',4]:['\\'+n+p,4]))
  }else if(t&&/^[a-zA-Z]+$/.test(t)){v.add(t);lhs=tag(o=>o[t],t==='xi'?'\\xi ':t,9)}
  else throw Error('An operand is missing. Check your signs and parentheses.');
  while(i<a.length&&a[i]!==')'){
   let op=a[i],implicit=!['+','-','*','/','^','!'].includes(op);
   let strength=op==='!'?5:op==='^'?4:op==='+'||op==='-'?1:2;
   if(strength<min)break;
   let l=lhs;
   if(!implicit)i++;
   if(op==='!'){lhs=tag(o=>{let n=l(o),z=1;if(!Number.isInteger(n)||n<0||n>170)return NaN;for(let j=2;j<=n;j++)z*=j;return z},wrap(l,8)+'!',5);continue}
   if(implicit&&!isNaN(+op)&&!isNaN(+a[i-1]))throw Error('Separate factors with a multiplication sign.');
   const r=read(strength+(op==='^'?0:1));
   const right=(low)=>r.tex.startsWith('-')?'\\left('+r.tex+'\\right)':wrap(r,low);
   const [tex,rank]=op==='+'||op==='-'?[l.tex+op+right(op==='-'?1:0),1]:op==='/'?['\\frac{'+l.tex+'}{'+r.tex+'}',3]:op==='^'?[wrap(l,8)+'^{'+r.tex+'}',4]:[wrap(l,1)+(/^[\d]/.test(right(1))||/^\\frac\{\d+\}/.test(right(1))&&/\d$/.test(l.tex)?'\\cdot ':'')+right(1),2];
   lhs=tag(o=>{let x=l(o),y=r(o);switch(op){case '+':return x+y;case '-':return x-y;case '/':return x/y;case '^':return x**y;default:return x*y}},tex,rank)
  }
  return lhs
 }
 const f=read();if(i!==a.length)throw Error('Check the closing parentheses.');
 return {f,vars:[...v],tex:f.tex};
}
// LaTeX for whatever has been typed so far, or '' while it cannot be read.
function answerTex(raw,key){
 let s=raw.trim();if(!s||key[0]==='!')return '';
 try{
  if(key[0]==='~'){
   const [l,r]=[s[0],s.at(-1)],ends=s.slice(1,-1).split(',');
   if(!'[('.includes(l)||!'])'.includes(r)||ends.length!==2)return '';
   return '\\left'+l+ends.map(x=>/^\s*[+-]?\s*(inf(ty|inity)?|∞)\s*$/i.test(x.replace(/−/g,'-'))?(/[-−]/.test(x)?'-':'')+'\\infty ':mathInput(x).tex).join(',\\,')+'\\right'+r
  }
  const c=/([+-])\s*[Cc]\s*$/.exec(s);
  if(c&&key.endsWith('+C')&&c.index)return mathInput(s.slice(0,c.index)).tex+c[1]+'C';
  return mathInput(s).tex
 }catch{return ''}
}
function sameNumber(x,y){return Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x-y)<=Math.max(1e-10,Math.abs(y)*0.000051)}
function numeric(field){
 const {f,vars}=mathInput(field);
 if(vars.length)throw Error('Enter a number or a constant expression such as pi/3.');
 const x=f({});if(!Number.isFinite(x))throw Error('This expression is undefined. Check the domain and denominator.');return x
}
function interval(s){
 s=s.toLowerCase().replace(/−/g,'-').replace(/(?:infinity|infty|∞)/g,'inf').trim();
 const l=s[0],r=s.at(-1),a=s.slice(1,-1).split(',').map(x=>x.trim());
 if(!['[','('].includes(l)||![']',')'].includes(r)||a.length!==2)throw Error('Use interval notation, for example (0, 2] or (-inf, 1).');
 return [l,...a.map(x=>x==='inf'||x==='+inf'?Infinity:x==='-inf'?-Infinity:numeric(x)),r]
}
function compareMath(answer,input,id){
 let val=input.trim();
 if(!val)return [null,'Complete this field first.'];
 try{
 if(answer.startsWith('!'))return val===answer.slice(1).split('/')[0]?[true,'']:[false,'Recheck this choice against the hypotheses.'];
 if(answer.startsWith('~')){
  let [l,x,y,r]=interval(val),[L,X,Y,R]=interval(answer.slice(1));
  if(x>=y)return [false,'Put the smaller endpoint on the left.'];
  if(x!==X&&!sameNumber(x,X))return [false,'Revisit the left endpoint.'];
  if(y!==Y&&!sameNumber(y,Y))return [false,'Revisit the right endpoint.'];
  if(l!==L||r!==R)return [false,'The endpoint values match. Recheck which endpoints to include.'];
  return [true,'']
 }
 const anti=(id<30||id==='anti')&&answer.endsWith('+C');
 if(anti){
   if(!/[+-]\s*[Cc]\s*$/.test(val))return [false,'Include the arbitrary constant at the end, as + C.'];
   val=val.replace(/[+-]\s*[Cc]\s*$/,'');answer=answer.slice(0,-2)
 }
 const target=mathInput(answer),attempt=mathInput(val);
 if(attempt.vars.some(x=>!target.vars.includes(x)))return [null,target.vars.length?'Use only '+target.vars.join(', ')+' in this field. Check spelling and function names.':'Enter a number or constant expression without variables.'];
 if(!target.vars.length){
  const x=numeric(val),y=target.f({});
  if(sameNumber(x,y))return [true,''];
  if(y!==0&&sameNumber(-x,y))return [false,'Your magnitude matches. Check the sign.'];
  if(y&&sameNumber(x,2*y)||y&&sameNumber(2*x,y))return [false,'Check a factor of two.'];
  if(y&&Math.abs(x-y)<Math.abs(y)*.01)return [false,'Very close. Keep more digits or enter an exact expression.'];
  return [false,'Recheck the setup and arithmetic.']
 }
 let samples=[.13,.38,.71,1.25,1.83,2.37,3.17,-.21,-.62,-1.54,-2.41,-3.61];
 let num=0,delta;
 for(let j=0;j<samples.length;j++){
  let z=samples[j],n=1+j%7;
  if(id===95)z=-Math.abs(z);
  if(id===113||id===119)z=Math.abs(z);
  if(id===332)z=2+z*.7;
  if(id===303)z=Math.abs(z);
  let env={x:z,y:z,t:z,u:z,r:z,n,k:n+2,xi:z*.46,P:3.1+j,Q:8+j,A:.41*j-1,B:2.11-.27*j,C:4.72+j*.17};
  if(id>=255&&id<=268||id===340)env.x=id===257?3+.5*z:z*.23;
  if([255,256,257,258,259,264,265,268].includes(id))env.n=env.k=j%6;
  if(id===263)env.n=2+j%6;
  let y=target.f(env);if(!Number.isFinite(y))continue;
  let x=attempt.f(env);
  if(!Number.isFinite(x))return [false,'Undefined at a valid test point. Check denominators, roots and absolute values.'];
  if(anti){if(delta===undefined)delta=x-y;x-=delta}
  if(Math.abs(x-y)>1e-7*(1+Math.abs(y))){
    let detail=target.vars.filter(v=>!['A','B','C'].includes(v)).map(v=>v+' = '+Number(env[v].toFixed(5))).join(', ');
    return [false,anti?'The variable part differs by more than a constant. Differentiate your answer to check it.':'The expression does not match'+(detail?' at '+detail:'')+'. Check powers and parentheses.'];
  }
  num++
 }
 return num>=4?[true,'']:[null,'This expression could not be checked. Try a simpler equivalent form.']
 }catch(e){return [null,e.message]}
}
