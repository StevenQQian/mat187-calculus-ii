// Checks every drill generator against an independent numerical computation.
const fs=require('fs'),k=require('katex');
const src=fs.readFileSync(__dirname+'/grade.js','utf8')+fs.readFileSync(__dirname+'/drills.js','utf8');
const {drills,compareMath,mathInput}=new Function(src+';return {drills,compareMath,mathInput}')();
const val=s=>mathInput(s).f({}),close=(a,b,m)=>{if(!(Math.abs(a-b)<=1e-3*Math.max(1e-2,Math.abs(b))))throw Error(m+' '+a+' vs '+b)};
const quad=(f,a,b,n=4000)=>{let h=(b-a)/n,s=f(a)+f(b);for(let i=1;i<n;i++)s+=f(a+i*h)*(i%2?4:2);return s*h/3};
let total=0,checked={};
for(const d of drills)for(let i=0;i<150;i++){
 const x=d.make(),K=x.fields.map(f=>f[1]),mark=n=>checked[d.topic]=n;total++;
 try{
 for(const s of [x.q,x.hint,x.sol]){const p=s.split('$');if(!(p.length%2))throw Error('unbalanced $');p.forEach((v,j)=>{if(j%2)k.renderToString(v,{throwOnError:true,strict:'error'});if(/undefined|NaN/.test(v))throw Error('bad text '+s);if(j%2&&/(^|[^\d.^{])1[a-zA-Z\\]|\+-|--/.test(v.replace(/\\frac\{1\}|\\cdot\d|1\\right|1\\\,|1\\to|1\\le/g,'')))console.log('style',d.topic,v)})}
 K.forEach(key=>{const a=key[0]==='!'?key.slice(1).split('/')[0]:key.replace(/^~/,'');if(!compareMath(key,a,x.anti?'anti':1000)[0])throw Error('key rejected '+key)});
 if(x.num){mark('quadrature');close(val(K[0]),quad(x.num.f,x.num.a,x.num.b),'integral')}
 if(x.exact!==undefined){mark('power rule');close(val(K[0]),x.exact,'tail')}
 if(x.anti){mark('derivative');const F=mathInput(K[0].replace('+C','')).f,q=x.q.match(/int (\d*)x(.*?)\\,dx/),h=1e-5;
  const g=mathInput((q[1]||1)+'*x*'+q[2].replace(/[{}]/g,m=>m==='{'?'(':')')).f;
  for(const t of [.3,.7,1.1])close((F({x:t+h})-F({x:t-h}))/(2*h),g({x:t}),'derivative')}
 if(x.chk){mark('recombine');const c=x.chk;for(const t of [.37,7.3])close(c.A/(t-c.r)+c.B/(t-c.s),(c.p*t+c.c)/((t-c.r)*(t-c.s)),'fractions')}
 if(x.chk2){mark('exponents');const {b,c}=x.chk2,[l,r]=K[0].slice(2,-1).split(',').map(Number);close(l+c,-1,'left');close(r+c-b,-1,'right');if(l>=r)throw Error('empty')}
 if(x.ode){mark('ODE residual');const y=mathInput(K[0]).f,h=1e-5,o=x.ode;close(y({t:0}),o.y0,'y0');for(const t of [.2,.9])close((y({t:t+h})-y({t:t-h}))/(2*h)+o.a*y({t}),o.b,'ode')}
 if(d.topic==='4.5'){mark('direct Euler');const m=x.q.match(/y' = (\d*)t([+-])(\d*)y\$, \$y\(0\) = (\d+)\$.*h = ([\d.]+)/),p=+(m[1]||1),q=(m[2]==='-'?-1:1)*(m[3]||1),h=+m[5];let y=+m[4],t=0;for(let s=0;s<2;s++){y+=h*(p*t+q*y);t+=h;close(val(K[s]),y,'euler')}}
 if(x.roots){mark('quadratic');for(const r of [val(K[0]),val(K[1])])close(r*r+x.roots.b*r+x.roots.c+1,1,'root');if(val(K[0])>=val(K[1]))throw Error('order')}
 if(x.par){mark('difference quotient');const h=1e-5,p=x.par;close(val(K[0]),(p.y(p.t+h)-p.y(p.t-h))/(p.x(p.t+h)-p.x(p.t-h)),'slope')}
 if(x.pol){mark('trig');const a=val(x.pol.k);close(1+val(K[0]),1+x.pol.r*Math.cos(a),'x');close(1+val(K[1]),1+x.pol.r*Math.sin(a),'y')}
 if(d.topic==='6.1'){mark('iteration');const m=x.q.match(/a_1 = (-?\d+)\$ and \$a_\{n\+1\} = (-?\d+)a_n\$, find \$a_\{(\d+)/);let v=+m[1];for(let s=1;s<+m[3];s++)v*=+m[2];close(val(K[0]),v,'term')}
 if(x.seq){mark('large n');close(val(K[0]),x.seq(1e7),'limit')}
 if(x.iter){mark('iteration');let v=x.iter.a0;for(let s=0;s<80;s++)v=x.iter.F(v);close(val(K[0]),v,'limit')}
 if(x.ser){mark('partial sums');let v=0;for(let s=0;s<400;s++)v+=x.ser(s);close(1+val(K[0]),1+v,'sum')}
 if(x.ratio){mark('large n');close(val(K[0]),x.ratio(1e7),'ratio');if((x.ratio(1e7)<1)!==K[1].startsWith('!Conv'))throw Error('verdict')}
 if(x.alt){mark('minimality');const {p,e,N}=x.alt;if(!(1/(N+1)**p<1/e&&1/N**p>=1/e))throw Error('N')}
 if(x.rad){mark('ratio');close(val(K[0])*x.rad.c/x.rad.b,1,'radius')}
 if(x.ivl){mark('endpoints');const {a,b,t}=x.ivl;if(K[0]!=='~'+['(','[','['][t]+(a-b)+','+(a+b)+[')',')',']'][t])throw Error('interval')}
 if(x.coef){mark('factorial');const {a,m}=x.coef;let f=1;for(let s=1;s<=m;s++)f*=a/s;close(val(K[0]),f,'coef')}
 if(x.lim){mark('small x');close(val(K[0]),x.lim(1e-4),'limit')}
 if(d.topic==='9.12'){mark('actual error');const m=x.q.match(/R_\{(\d)\}\(([\d.]+)\).*(sin|cos)/),n=+m[1],t=+m[2],P=m[3]==='sin'?[0,t,t,t-t**3/6][n]:[1,1,1-t*t/2,1-t*t/2][n];if(!(Math.abs(Math[m[3]](t)-P)<=val(K[0])+1e-12))throw Error('bound')}
 }catch(e){console.log(d.topic,d.name,x.q,K,e.message);process.exitCode=1;break}
}
const missing=drills.filter(d=>!checked[d.topic]);if(missing.length){console.log('no check for',missing.map(d=>d.topic));process.exitCode=1}
console.log(drills.length,'generators,',total,'problems verified');
