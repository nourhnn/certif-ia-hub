'use strict';
// Transitional classic script; declarations shared until ES module migration.
function badge(label){let l=String(label??'Inconnu'),cls=/confirm|complet|validé|acceptée|réalisée|disponible|synchronisé/i.test(l)?'green':/attente|staff|prépar|vérification|à fournir|à qualifier|prête|envoyée|partiel|inconnu|non connecté/i.test(l)?'amber':/refus|occupé|expir|retir|erreur|échec|correction|annul|bloqu/i.test(l)?'red':'purple';return `<span class="badge ${cls}">${esc(l)}</span>`}
function intro(title,sub,ey='CERTIF-IA / ESPACE INTERNE'){return `<div class="eyebrow">${esc(ey)}</div><h1 class="headline">${title}</h1><div class="subtitle">${sub}</div>`}
function cardTitle(title,sub=''){return `<div class="card-head"><div><h3 class="section-title">${title}</h3>${sub?`<p class="section-caption">${sub}</p>`:''}</div></div>`}
function metric(name,val,sub,target='',filter='all'){return `<${target?'button':'div'} class="card metric ${target?'metric-action':''}" ${target?`onclick="dashboardGo('${target}','${filter}')" aria-label="Ouvrir ${esc(name)}"`:''}><small>${esc(name)}</small><strong>${esc(val)}</strong><span class="trend">${esc(sub||'Données fictives')}</span>${target?'<span class="metric-arrow" aria-hidden="true">›</span>':''}</${target?'button':'div'}>`}
function dashboardGo(page,filter){state.filter=filter;state.search='';state.page=page;if(page==='staffing')state.staffTab='todo';if(page==='trainer-missions')state.missionTab=['upcoming','finished'].includes(filter)?filter:'proposals';if(page==='trainer-docs')state.trainerDocsFilter='open';navigateHash();render()}
function trainerAvatar(t,size=54){return `<span class="trainer-photo" style="width:${size}px;height:${size}px;background:${t.color};color:${t.accent}">${photoContent(t)}</span>`}
function availabilityBadge(t){
  const label=t.available==='yes'?'Disponible déclaré':t.available==='no'?'Occupé déclaré':'Disponibilité inconnue';
  return state.role==='amo'&&t.available!=='unknown'?`<button type="button" class="availability-link" onclick="openTrainerPlanning(${t.id})" aria-label="${label} · Planning et staffing">${badge(label)}<span aria-hidden="true">›</span></button>`:badge(label);
}
function eventButton(text,action,cls='secondary',attrs=''){return `<button class="${cls}" ${attrs} onclick="${action}">${text}</button>`}
