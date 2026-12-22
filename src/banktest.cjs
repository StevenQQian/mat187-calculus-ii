const fs=require('fs');let html=fs.readFileSync('complete.html','utf8'),bank=JSON.parse(html.split('questions,bank,sparks,cues}=').pop().split('};\n')[0]+'}').bank;eval(fs.readFileSync('grade.js','utf8')+`
let tests=0;bank.forEach((q,i)=>q.fields.forEach(([label,v])=>{let x=v.startsWith('!')?v.slice(1).split('/')[0]:v.replace(/^~/,'');let r=compareMath(v,x,i);if(!r[0])console.log(i,label,v,r);if(compareMath(v,'123456789',i)[0]) console.log('false positive',i);tests++}));console.log(bank.length,tests)
`)
