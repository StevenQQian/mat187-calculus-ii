// Typeset every formula that is still LaTeX source. Pages call this directly and an observer catches later additions.
function typeset(root=document){
 const fresh=[...root.querySelectorAll('.eq:not(.set)')];
 fresh.forEach(el=>{
  const tex=el.textContent;el.classList.add('set');
  katex.render(tex,el,{displayMode:el.classList.contains('disp'),throwOnError:false})
 });
 fitMath(fresh)
}
// Inline formulas break between lines at relations. Any single piece wider than its column scrolls instead.
function fitMath(list){
 const wide=list.filter(el=>{
  if(el.classList.contains('disp')||!el.offsetParent)return false;
  const box=el.closest('p,li,h3,td,div,label');
  return box&&[...el.querySelectorAll('.base')].some(b=>b.offsetWidth>box.clientWidth)
 });
 wide.forEach(el=>el.classList.add('wide'))
}
addEventListener('resize',()=>fitMath([...document.querySelectorAll('.eq.set:not(.wide)')]));
new MutationObserver(()=>typeset()).observe(document.body,{childList:true,subtree:true});
// A formula placed on top of an SVG at the given drawing coordinates. The y value is a text baseline.
function overlay(x,y,source,anchor,w,h){
 return '<span class="figtex" data-anchor="'+anchor+'" style="left:'+100*x/w+'%;top:'+100*y/h+'%">'+toHTML(source)+'</span>'
}
