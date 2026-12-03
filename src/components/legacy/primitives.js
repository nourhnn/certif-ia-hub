'use strict';
// Transitional classic script; declarations shared until ES module migration.
function badge(...args){return window.HubComponents.badge(...args)}
function intro(...args){return window.HubComponents.intro(...args)}
function cardTitle(...args){return window.HubComponents.cardTitle(...args)}
function metric(...args){return window.HubComponents.metric(...args)}
function dashboardGo(page,filter){state.filter=filter;state.search='';state.page=page;if(page==='staffing')state.staffTab='todo';if(page==='trainer-missions')state.missionTab=['upcoming','finished'].includes(filter)?filter:'proposals';if(page==='trainer-docs')state.trainerDocsFilter='open';navigateHash();render()}
function trainerAvatar(t,size=54){return `<span class="trainer-photo" style="width:${size}px;height:${size}px;background:${t.color};color:${t.accent}">${photoContent(t)}</span>`}
function availabilityBadge(t){
  const label=t.available==='yes'?'Disponible déclaré':t.available==='no'?'Occupé déclaré':'Disponibilité inconnue';
  return state.role==='amo'&&t.available!=='unknown'?`<button type="button" class="availability-link" onclick="openTrainerPlanning(${t.id})" aria-label="${label} · Planning et staffing">${badge(label)}<span aria-hidden="true">›</span></button>`:badge(label);
}
function eventButton(...args){return window.HubComponents.eventButton(...args)}
