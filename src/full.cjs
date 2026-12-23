const fs=require('fs'),k=require('katex'),{layout,toHTML}=require('./layout.cjs'),read=p=>fs.readFileSync(p,'utf8');
const katexCss=read('../node_modules/katex/dist/katex.min.css').replace(/url\(fonts\/([^)]+\.woff2)\)[^}]+/g,(_,f)=>'url(data:font/woff2;base64,'+fs.readFileSync('../node_modules/katex/dist/fonts/'+f).toString('base64')+') format("woff2")');
let css='';
// Every formula is checked by KaTeX here in strict mode, then shipped as LaTeX source and typeset in the browser.
const checked=(s,opts)=>{for(const x of layout(s,!!opts?.block))if(x.kind!=='text')k.renderToString(x.s,{throwOnError:true,strict:'error',displayMode:x.kind==='display'});return toHTML(s,opts)};
const math=s=>checked(s),block=s=>checked(s,{block:true}),head=s=>checked(s,{big:true});
const paras=a=>a.map(x=>'<p>'+block(x)+'</p>').join('');
const list=a=>'<ol>'+a.map(x=>'<li>'+block(x)+'</li>').join('')+'</ol>';
let nav='',pages='',problems='',names=[];
const tables=i=>({
3:[['Sign','Differentiate','Integrate'],['$+$','$x^2$','$\\frac{e^{2x}}{2}$'],['$-$','$2x$','$\\frac{e^{2x}}{4}$'],['$+$','$2$','$\\frac{e^{2x}}{8}$'],['Stop','$0$','—']],
6:[['Radical','Set $x$ to','Replace $dx$ by'],['$\\sqrt{a^2-x^2}$','$a\\sin t$','$a\\cos t\\,dt$'],['$\\sqrt{a^2+x^2}$','$a\\tan t$','$a\\sec^2 t\\,dt$'],['$\\sqrt{x^2-a^2}$','$\\pm a\\sec t$','$\\pm a\\sec t\\tan t\\,dt$']],
9:[['First matching cue','First move'],...read('rules').trim().split('\n').map(x=>x.split('|').slice(0,2))]})[i];
const tableTitles={3:'Table for Example 1',6:'Substitution reference',9:'Method decision table'};
function table(i){
const rows=tables(i);if(!rows)return '';
return '<h2>'+tableTitles[i]+'</h2><table>'+rows.map((row,j)=>'<tr>'+row.map(c=>j?'<td>'+math(c)+'</td>':'<th>'+math(c)+'</th>').join('')+'</tr>').join('')+'</table>';
}
const parts=s=>s.split(/\|(?=(?:[^$]*\$[^$]*\$)*[^$]*$)/);
const units=[{title:'Techniques of integration',topics:read('topics').trim().split('\n#\n').map(t=>t.split('\n')),rules:read('rules').trim().split('\n').map(x=>{let [a,b,c,d]=parts(x);return [a,b,c,+d+1]})}];
for(let [u,src] of read('refs').trim().split('\n#\n').entries()){
 let [title,...ref]=src.split('\n'),rules=ref.map(x=>x.split(';')),lines=read('u'+(u+2)).trim().split('\n'),topics=[];
 while(lines.length){
 let [name,idea,rule,cue,recipe,trap,link]=lines.shift().split(';');
 let [e1,e2,p1,p2,p3]=lines.splice(0,5);
 topics.push([name,idea,rule,'',cue,recipe,e1,e2,trap,p1,p2,p3,link])
 }
 units.push({title,rules,topics});
}
const content={},toc=[],sheets=[],review=read('mixed').trim().split('\n').map(parts);
let count=0;
const button=(go,title,cl='')=>'<button data-go="'+go+'" class="'+cl+'">'+title+'</button>';
const mark=id=>'<div class="solvebox" data-exercise="'+id+'"></div>';
const print='<button class="primary" data-print>Print / Save PDF</button>';
const labs={'1.1':'signed','1.2':'sub','1.7':'tri','2.1':'cut','2.4':'power','3.1':'area','3.3':'disk','3.4':'washer','3.5':'shell','4.4':'slope','4.5':'euler','4.10':'logistic','4.11':'cool','4.15':'spring','5.1':'ellipse','5.8':'rose','5.11':'polar','6.8':'seq','7.1':'sum','7.7':'tail','7.11':'alt','8.3':'radius','9.2':'taylor','9.6':'sine','9.12':'err'};
for(let [idx,{title,rules,topics}] of units.entries()){
 const u=idx+1;
 toc.push({title,items:topics.map(t=>t[0]),offset:count});
 for(let [i,[name,idea,r1,r2,cue,recipe,e1,e2,trap,p1,p2,p3,link]] of topics.entries()){
 const id=u+'.'+(i+1),next=i+1<topics.length?u+'.'+(i+2):u+'.guide';
 function example(s,j){let [prompt,...lines]=parts(s);if(lines.length<2)throw Error(id);return '<section class="example"><label>Example '+(j+1)+' · '+(j?'Exam level':'Foundations')+'</label><h3>'+head(prompt)+'</h3>'+list(lines)+'</section>'}
 let lab=labs[id]==='signed'?read('lab').replace('NETMATH',()=>head(String.raw`$\int_0^T (2t-2)\,dt$`)):labs[id]?'<section id="live" data-kind="'+labs[id]+'"></section>':'';
 content[id]='<label>Unit '+u+'　/　Topic '+id+'</label><h1>'+name+'</h1><div class="lead">'+math(idea)+'</div>'+lab+'<section class="rule"><label>Key results & conditions</label>'+paras([r1,r2].filter(Boolean))+'</section><h2>When to use it</h2>'+paras([cue])+'<h2>Method</h2>'+list(parts(recipe))+(u===1?table(i):'')+[e1,e2].map(example).join('')+'<section class="trap"><label>Exam traps</label>'+paras([trap])+'</section><h2>Connections</h2>'+paras([link])+'<div class="row">'+button(id+'.p','Practice '+id+' →','primary')+button(next,i+1<topics.length?'Next topic →':'Review unit →')+'</div>';
 content[id+'.p']='<label>Topic '+id+'　/　Practice</label><h1>'+name+'</h1><p>Enter your answers and press Enter or Check answer. Reveal one hint at a time if you get stuck.</p>'+[p1,p2,p3].map((s,j)=>{
 let a=parts(s);if(a.length!==3)throw Error(id+' '+s);let [prompt,hint,sol]=a;
 return '<section class="problem"><label>'+id+' · '+['Warm-up','Standard','Challenge'][j]+'</label><h3>'+head(prompt)+'</h3>'+mark(count++)+'<details class="solution"><summary>Worked solution</summary>'+paras([sol])+'</details></section>'}).join('')+'<div class="row">'+button(id,'← Lesson')+button(next,i+1<topics.length?'Next topic →':'Method selector →','primary')+'</div>';
 }
 const g=u+'.guide',sh=u+'.sheet';
 let entries=rules.map(([a,b,c,d],j)=>{if(!topics[d-1])throw Error(title+' '+d);return '<tr><td><button data-rule="'+j+'">'+math(a)+'</button></td><td>'+math(b)+'</td><td>'+button(u+'.'+d,u+'.'+d+' ↗')+'</td></tr><tr class="guidance" hidden><td colspan="3">'+block(c)+'</td></tr>'}).join('');
 content[g]='<label>Unit '+u+'　/　Decision table</label><h1>Which method fits?</h1><p>Select a cue to reveal the rule. Open the topic for worked examples.</p><table class="guide"><tr><th>Problem cue</th><th>First move</th><th>Topic</th></tr>'+entries+'</table>'+button(sh,'Unit cheat sheet →','primary');
 const sheetBody=u===1?read('sheet').trim().split('\n#\n').map(s=>{let [h,...t]=s.split('\n');return '<section><h3>'+h+'</h3>'+paras(t)+'</section>'}).join(''):rules.map(([a,b,c,d],j)=>'<section><h3>'+math(b)+'</h3>'+paras([c])+'</section>').join('');
 let page='<div class="reference"><label>MAT187　/　Unit '+u+'</label><h1>'+title+'</h1><div class="columns">'+sheetBody+'</div></div>';
 sheets.push(page);content[sh]=page+'<div class="row">'+print+button(u===9?'review':(u+1)+'.1',u===9?'Mixed review →':'Unit '+(u+1)+' →')+'</div>';
}
content.formulas='<div class="noprint"><label>Course reference</label><h1>Formula sheets</h1><p>Print the complete set or choose a unit to print one page.</p>'+print+'<div class="jump">'+toc.map((x,j)=>button((j+1)+'.sheet',(j+1)+' · '+x.title)).join('')+'</div></div>'+sheets.join('');
content.review='<label>Course review　/　20 problems</label><h1>Mixed practice</h1><p>Try each question before opening its hints. Full solutions follow problem 20. Each question contributes to its main topic in Practice insights.</p><div class="row">'+button('answers','Go to solutions')+print+'</div>'+review.map(([p],j)=>((({0:'Foundations',5:'Intermediate',13:'Advanced',18:'Cumulative challenges'})[j])?'<h2>'+({0:'Foundations',5:'Intermediate',13:'Advanced',18:'Cumulative challenges'})[j]+'</h2>':'')+'<section id="q'+j+'"><label>Problem '+(j+1)+'</label><p>'+head(p)+'</p>'+mark(count+j)+button('ans'+j,'Check solution ↓')+'</section>').join('')+'<div id="answers"><h1>Worked solutions</h1>'+review.map(([p,...lines],j)=>'<section id="ans'+j+'"><label>Solution '+(j+1)+'</label>'+list(lines)+button('q'+j,'↑ Problem '+(j+1))+'</section>').join('')+'</div>';
content.plans=read('plans');
content.index='<label>MAT187　/　Study guide</label><h1>Calculus II</h1><p class="lead">Choose a unit, learn each technique, then try its three practice problems. The final set mixes topics without giving away the method.</p><p>This is an independent study sequence based on your outline. Check it against your term syllabus for coverage and order.</p><div class="callouts"><button data-studio="daily"><b>Daily five</b><span>Five problems picked from what you have studied and missed</span></button><button data-studio="drill"><b>Endless drills</b><span>27 generators with fresh numbers every time</span></button><button data-studio="mock"><b>Mock test</b><span>Timed, no hints, graded at the end</span></button><a href="https://stevenqqian.github.io/mat187-calculus-ii/mat187-calculus-ii.pdf" target="_blank" rel="noopener"><b>Book as PDF</b><span>The full text typeset in LaTeX for print</span></a></div>'+toc.map((x,i)=>'<section><label>Unit '+(i+1)+' · '+x.items.length+' topics</label><h2>'+x.title+'</h2><div class="jump">'+x.items.map((v,j)=>button((i+1)+'.'+(j+1),(i+1)+'.'+(j+1)+'　'+v)).join('')+'</div>'+button((i+1)+'.sheet','Unit reference →')+'</section>').join('')+button('review','Mixed review →','primary');
content.explore='<label>MAT187　/　Visual examples</label><h1>Interactive examples</h1><p>Choose a graph to open its lesson. Move the slider to test how the quantities change.</p>'+toc.map((unit,i)=>'<h2>'+(i+1)+' · '+unit.title+'</h2><div class="jump">'+unit.items.map((v,j)=>{let id=(i+1)+'.'+(j+1);return labs[id]?button(id,id+'　'+v):''}).join('')+'</div>').join('');
const icons={};
for(const name of 'book-open panel-left chevrons-up-down bookmark notebook-pen search x pencil-line play pause rotate-ccw chart-no-axes-combined route file-text library chart-spline sigma clipboard-list calendar-days external-link lightbulb triangle-alert arrow-right arrow-left check chevron-right chevron-down circle-help layers list list-checks pen-line book-marked arrow-up-right circle-check printer circle-dot maximize-2 minimize-2 wand-sparkles eraser undo-2 redo-2 trash-2 hand plus'.split(' ')){
 icons[name]=read('../node_modules/lucide-static/icons/'+name+'.svg').replace(/<!--[\s\S]*?-->/,'').replace('<svg','<svg aria-hidden="true"')
}
const scenes=Object.fromEntries(read('scenes').trim().split('\n').map(x=>{let [a,...b]=x.split('|');return [a,b]}));
let licenses='';
for(const slug of ['dm-sans','source-serif-4']){
 let dir='../node_modules/@fontsource-variable/'+slug;
 let src=fs.readFileSync(dir+'/files/'+slug+'-latin-standard-normal.woff2').toString('base64');
 css+='@font-face{font-family:"'+(slug==='dm-sans'?'DM Sans':'Source Serif 4')+'";src:url(data:font/woff2;base64,'+src+') format("woff2");font-weight:100 900;font-display:swap}';
 licenses+=read(dir+'/LICENSE')
}
licenses+=read('../node_modules/lucide-static/LICENSE')
const questions={};
read('checks').trim().split('\n').filter(Boolean).forEach(row=>{
let [id,...v]=parts(row);if(!content[id]||v.length!==5)throw Error(row);questions[id]=[head(v[0]),...v.slice(1,4).map(head),block(v[4])]
});
const mapReview=['3.9','3.13','4.11','5.4','7.2','7.6','3.6','4.8','4.12','5.13','6.8','8.3','9.13','2.7','4.15','5.12','7.12','9.15','4.13','8.8'];
const bank=read('answers').trim().split('\n').map((s,i)=>{
 const [entry,...hints]=parts(s),idx=entry.indexOf(' ');if(+entry.slice(0,idx)!==i||hints.length!==(i<321?1:2))throw Error(s)
 const fields=entry.slice(idx+1).split(';').map(a=>{let j=a.indexOf(':'),val=a.slice(j+1);return [j<0?(val.startsWith('!')?'Choose the result':i<30&&val.endsWith('+C')?'Antiderivative in x, including + C':/[xt]/.test(val.replace(/exp/g,''))?'Expression':'Your answer'):a.slice(0,j),val]});
 let u=toc.findLastIndex(x=>x.offset<=i),j=Math.floor((i-toc[u].offset)/3),topic=i<count?(u+1)+'.'+(j+1):mapReview[i-count];
 if(i<count)hints.unshift(parts(units[u].topics[j][9+i%3])[1]);
 return {fields,topic,hints:hints.map(block)}
});
if(bank.length!==341)throw Error('bank length');
// Unit openers: hook, goals, a puzzle to return to, and a study path.
const openers=read('openers').trim().split('\n').map(parts);
if(openers.length!==units.length)throw Error('openers');
for(let [i,[hook,goals,puzzle,answer]] of openers.entries()){
 const u=i+1,{title,items}=toc[i];
 content[u+'.start']='<label>Unit '+u+'　/　Overview</label><h1>'+title+'</h1><div class="lead">'+block(hook)+'</div><section class="puzzle"><label>Opening puzzle</label><h3>'+head(puzzle)+'</h3><p>Write down a guess now. Come back to it when you finish the unit.</p><details class="solution"><summary>See the answer</summary><p>'+block(answer)+'</p></details></section><section class="rule"><label>By the end of this unit you can</label><ul>'+goals.split('~').map(g=>'<li>'+math(g)+'</li>').join('')+'</ul></section><h2>Study path</h2><ol><li><b>Learn.</b> Work through the lessons in order. Try each example before you reveal its steps.<div class="topicgrid">'+items.map((name,j)=>button(u+'.'+(j+1),'<small>'+u+'.'+(j+1)+'</small><span>'+name+'</span><em data-topic="'+u+'.'+(j+1)+'"></em>')).join('')+'</div></li><li><b>Recognize.</b> Match problem cues to first moves until the choice feels automatic.<div class="row start"><button data-studio="sprint:'+u+'">Method sprint</button>'+button(u+'.guide','Decision table')+'</div></li><li><b>Practise.</b> Build speed with drills that never run out.<div class="row start"><button data-studio="drill:'+u+'">Endless drills</button></div></li><li><b>Test yourself.</b> Work without hints against the clock.<div class="row start"><button data-studio="mock:'+u+'">Mock test</button>'+button(u+'.sheet','Unit cheat sheet')+'</div></li></ol>'+button(u+'.1','Start with '+items[0]+' →','primary');
}
content.studio='<label>MAT187　/　Practice</label><h1>Practice studio</h1><div id="studio"></div>';
// "Think first" questions and "Spot the slip" exercises, one of each per lesson.
const sparks={};
for(const row of read('spark').trim().split('\n')){
 const [id,ask,reveal,lines,bad,fix]=parts(row),steps=lines.split('~');
 if(!content[id]||sparks[id]||!steps[bad-1]||!fix)throw Error(row);
 sparks[id]={ask:head(ask),reveal:block(reveal),steps:steps.map(head),bad:+bad,fix:block(fix)}
}
if(Object.keys(sparks).length!==count/3)throw Error('spark count');
const cues=units.flatMap(({rules},i)=>rules.map(([a,b,c,d])=>({unit:i+1,topic:(i+1)+'.'+d,cue:math(a),move:math(b),why:block(c)})));
content.progress='<label>Learning record</label><h1>Practice insights</h1><div id="insights"></div>';


const json=JSON.stringify({toc,content,count,icons,scenes,questions,bank,sparks,cues}).replaceAll('<','\\u003c');
const html=read('book').replace('STYLEHERE',()=>css+read('style')+read('extra')+read('edition')+read('practice.css')+read('learn.css')+read('ink.css')).replace('JSHERE',()=> 'const {layout,toHTML}=(()=>{'+read('layout.cjs').replace(/module\.exports = .*/,'return {layout,toHTML}')+'})();\nconst {toc,content,count,icons,scenes,questions,bank,sparks,cues}='+json+';\n'+read('typeset.js')+read('signed')+read('labs')+read('tools')+read('grade.js')+read('practice.js')+read('ink.js')+read('drills.js')+read('learn.js')+read('studio.js')+read('merge.js')+'const cloudApi='+JSON.stringify((process.env.CLOUD_API??JSON.parse(read('cloud.json')).api).replace(/\/+$/,''))+';\n'+read('sync.js')+read('app')).replace('KATEXHERE',()=>read('../node_modules/katex/dist/katex.min.js')).replace('KATEXCSS',()=>katexCss).replace('OLDHERE',()=>read('base.html').replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;'));
console.log(count,review.length,html.length);
fs.writeFileSync('complete.html',html+'<!-- '+licenses.replaceAll('--','—')+' -->'+'<!-- KaTeX\n'+read('../node_modules/katex/LICENSE')+' -->');


// The LaTeX edition is generated from the same parsed content.
module.exports={units,openers,review,parts,read,tables,tableTitles};
