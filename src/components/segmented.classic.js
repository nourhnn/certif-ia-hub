/*
 * Certif-ia Hub · Sélecteurs segmentés façon iOS
 * Transforme chaque groupe d'onglets ou de filtres du Hub (formateur et AMO) en un sélecteur
 * unique : piste grise, pastille blanche qui glisse avec un léger rebond vers l'option active.
 * Le rendu du Hub remplace le DOM à chaque changement : la position précédente est mémorisée
 * par groupe pour que la pastille glisse depuis l'ancien onglet au lieu d'apparaître.
 */
(function(){
 const GROUPS=['.tabs','.ops-tabs','.mission-picker','.av2-main-tabs','.av2-scope','.delivery-chips','.ldx-seg',
  '.monthly-tabs','.linking-tabs','.scope-v3-tabs','.reference-segment','.reference-fiche-tabs','.agenda-desktop.group',
  '.agenda-mobile-views','.seg-group'].join(',');
 const last=new Map();
 const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)');
 const isActive=b=>b.getAttribute('aria-pressed')==='true'||b.getAttribute('aria-selected')==='true'||
  b.classList.contains('selected')||b.classList.contains('active')||b.classList.contains('primary');
 const keyOf=g=>{
  const all=[...document.querySelectorAll(GROUPS)];
  return (window.state?.role||'')+'|'+(window.state?.page||'')+'|'+(g.getAttribute('aria-label')||g.className)+'|'+all.indexOf(g);
 };
 const rectOf=(g,b)=>({x:b.offsetLeft,y:b.offsetTop,w:b.offsetWidth,h:b.offsetHeight});
 function place(thumb,r){thumb.style.transform=`translate(${r.x}px,${r.y}px)`;thumb.style.width=r.w+'px';thumb.style.height=r.h+'px';}
 function sync(g,animateFrom){
  const buttons=[...g.children].filter(el=>el.matches('button,a'));
  if(buttons.length<2)return;
  const active=buttons.find(isActive);
  if(!active){g.classList.remove('ios-seg');g.querySelector(':scope > .ios-seg-thumb')?.remove();return;}
  g.classList.add('ios-seg');
  let thumb=g.querySelector(':scope > .ios-seg-thumb');
  if(!thumb){thumb=document.createElement('span');thumb.className='ios-seg-thumb';thumb.setAttribute('aria-hidden','true');g.prepend(thumb);}
  buttons.forEach(b=>b.classList.toggle('is-on',b===active));
  if(!active.offsetWidth){thumb.style.opacity='0';return;}
  const to=rectOf(g,active),key=keyOf(g),from=animateFrom||last.get(key);
  thumb.style.opacity='1';
  if(from&&!reduce?.matches&&(from.x!==to.x||from.w!==to.w||from.y!==to.y)){
   thumb.classList.remove('is-moving');place(thumb,from);void thumb.offsetWidth;
   thumb.classList.add('is-moving');place(thumb,to);
  }else place(thumb,to);
  last.set(key,to);
  if(active.scrollIntoView&&g.scrollWidth>g.clientWidth+4){
   const l=active.offsetLeft-(g.clientWidth-active.offsetWidth)/2;
   g.scrollTo?.({left:l,behavior:reduce?.matches?'auto':'smooth'});
  }
 }
 let queued=false;
 function enhanceAll(){queued=false;document.querySelectorAll(GROUPS).forEach(g=>sync(g));}
 function queue(){if(!queued){queued=true;requestAnimationFrame(enhanceAll);}}
 // Mémorise l'onglet de départ avant que le clic ne relance le rendu.
 document.addEventListener('pointerdown',e=>{
  const b=e.target.closest?.('button,a');const g=b?.parentElement;
  if(!g||!g.classList.contains('ios-seg'))return;
  const active=[...g.children].find(el=>el.matches('button,a')&&isActive(el));
  if(active)last.set(keyOf(g),rectOf(g,active));
 },true);
 document.addEventListener('click',e=>{
  const b=e.target.closest?.('button,a');const g=b?.parentElement;
  if(!g||!g.classList.contains('ios-seg'))return;
  // Groupes qui ne relancent pas le rendu : on suit l'état au prochain cycle.
  setTimeout(()=>{if(g.isConnected)sync(g);},0);
 });
 new MutationObserver(muts=>{if(muts.some(m=>![...m.addedNodes].every(n=>n.classList?.contains('ios-seg-thumb'))))queue();})
  .observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-pressed','aria-selected']});
 addEventListener('resize',queue);
 if(document.readyState!=='loading')queue();else addEventListener('DOMContentLoaded',queue);
 window.HubSegmented={refresh:queue};
})();
