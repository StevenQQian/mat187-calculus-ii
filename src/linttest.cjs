// Every formula in the lesson sources must be valid LaTeX with built-up fractions, and prose must not hide math in Unicode.
const fs=require('fs'),katex=require('katex'),{atoms}=require('./layout.cjs');
const files='topics rules sheet refs u2 u3 u4 u5 u6 u7 u8 u9 checks mixed spark openers scenes answers'.split(' ');
let n=0;const bad=[];
for(const file of files)fs.readFileSync(__dirname+'/'+file,'utf8').split('\n').forEach((line,i)=>{
 const at=file+':'+(i+1);if(file==='answers')line=line.slice(line.indexOf('|'));
 const bits=line.split('$');if(bits.length%2===0){bad.push(at+' unbalanced $');return}
 bits.forEach((s,j)=>{
  if(!(j%2)){if(/[²³⁴√∫∑½⅓¼⅛′₀-₉ₙ≤≥≈→≠×÷−∞πθεξ°]|\w\^\w/.test(s))bad.push(at+' math outside $: '+s.slice(0,60));return}
  n++;try{katex.renderToString(s,{strict:'error'})}catch(e){bad.push(at+' '+e.message)}
  const top=atoms(s);top.forEach((a,k)=>{if(a==='/'||a.startsWith('\\left')&&/[^{}\\]\/[^{}]/.test(a.replace(/\{[^{}]*\}/g,'')))bad.push(at+' slash fraction: '+s)});
  if(/(?<!_)\*|(^|[^\\a-z])(sin|cos|tan|ln|log|exp|sqrt)\b/.test(s.replace(/\\(mathrm|text)\{[^}]*\}/g,'')))bad.push(at+' plain function name: '+s)
 })
});
if(bad.length){console.log(bad.slice(0,30).join('\n'),'\n'+bad.length+' problems');process.exit(1)}
console.log('PASS lint: '+n+' formulas in '+files.length+' files');
