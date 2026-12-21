const {chromium}=require('playwright-core'),assert=require('assert'),path=require('path');
(async()=>{const b=await chromium.launch({channel:'chrome'});try{
let p=await b.newPage({viewport:{width:1340,height:965}}),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(5500);
await p.goto(process.argv[2]||'file://'+path.resolve('complete.html'));await p.evaluate(()=>document.fonts.ready);
await p.click('#practice');await p.fill('#answer-0-0','5e^x-2cos(x)+C');await p.press('#answer-0-0','Enter');
await p.locator('.hintbtn').first().click();await p.locator('.hintbtn').first().click();await p.waitForTimeout(320);await p.screenshot({path:'newp.png'});
assert.equal(await p.locator('.helpitem').count(),2);
await p.fill('#answer-0-0','2cos(x) + 5e^x + C');await p.press('#answer-0-0','Enter');await p.locator('.right').first().waitFor();await p.reload();
await p.click('.reviewjump');assert.equal(await p.locator('.queue').count(),1);await p.waitForTimeout(320);await p.screenshot({path:'newd.png'});await p.click('.queue .row button');await p.fill('#answer-0-0','2cos(x)+5exp(x)+C');await p.press('#answer-0-0','Enter');await p.click('.reviewjump');assert.equal(await p.locator('.queue').count(),0);
let scores=await p.evaluate(()=>{
 let n=0,h=0,checks=0,issues=[];
 let tests=[[1,'ln(3)+8',true],[1,'7',false],[0,'5exp(x)+2cos(x)',false],[3,'sin(x^3) + C',true],[23,'ln(4)-ln(3)+0.5',true],[0,'5e^x+2sin(x)+C',false],[203,'[0,1]',false],[251,'(-1,5]',true],[41,'(1,∞)',true],[73,'3π√(2)',true],[273,'12x-16',true],[277,'1-(x-pi/2)^2/2',true],[1,'sqrt(-4)',null],[1,'alert(1)',null]];
 for(let [j,v,expect] of tests){let q=compareMath(bank[j].fields[0][1],v,j);if(q[0]!==expect)issues.push([j,v,q])}
 for(let i=0;i<bank.length;i++){
 let data=bank[i];let id=i<count?data.topic+'.p':'review';if(id!==current)show(id);
 let form=$('[data-exercise="'+i+'"] form');
 let btn=form.querySelector('.hintbtn');if(i>0){btn.click();btn.click();h+=form.querySelectorAll('.helpitem').length}
 let elements=[...form.querySelectorAll('input,select')];
 elements.forEach((el,j)=>{let v=data.fields[j][1];el.value=v[0]==='!'?v.slice(1).split('/')[0]:v.replace(/^~/,'');if(!el.disabled)el.oninput();checks++});
 if(!records[i]?.finished)form.requestSubmit();
 if(!form.querySelector('.right'))issues.push(i);else n++
 }
 show('progress');return {n,h,checks,issues,stats:$('.statlines').textContent,units:all('.unitdetail').length}
});console.log(scores,errors);assert.equal(scores.n,341);assert.equal(scores.issues.length,0);
for(let width of [320,390,1070]){
 await p.setViewportSize({width,height:850});
 let overflow=await p.evaluate(()=>{let list=[];for(let d of Object.keys(content).filter(k=>k.endsWith('.p')||['review','progress'].includes(k))){show(d);all('details').forEach(x=>x.open=true);if(document.body.scrollWidth>innerWidth+1)list.push(d)}return list});console.log(width,overflow)
}
assert.equal(errors.length,0)
}finally{await b.close()}})()
