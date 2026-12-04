'use strict';
// Transitional classic script; declarations shared until ES module migration.
function preparationTiming(docs,today=parisToday()){return window.HubDomain.preparationTiming(docs,today,documentColumns);}

const preparationTimingLabels={
  onTime:'Déposés dans les temps',late:'Déposés en retard',overdue:'Manquants après échéance',
  pending:'En attente dans les délais',unknown:'Date inconnue'
};

function preparationBreakdown(categories){
  return `<table class="tbl monthly-report-table" aria-label="Délais par type de document">
      <thead><tr><th>Document</th><th>À temps</th><th>Déposé en retard</th><th>Manquant après échéance</th><th>En attente</th><th>Date inconnue</th></tr></thead>
      <tbody>${[...categories].map(([label,row])=>`<tr><th scope="row">${esc(label)}</th><td>${row.onTime}</td><td>${row.late}</td><td>${row.overdue}</td><td>${row.pending}</td><td>${row.unknown}</td></tr>`).join('')}</tbody>
    </table>`;
}

function preparationPanel(timing){
  const {onTime,late,overdue,pending,unknown,measurable,categories}=timing;
  return `<section class="card monthly-preparation">
    ${cardTitle('Délais de préparation des sessions','Premier dépôt comparé à l’échéance de chaque document de préparation des sessions du mois.')}
    <div class="line-item"><span class="grow">Déposés dans les temps</span><strong>${measurable?reportNumber(onTime/measurable*100)+' % · '+onTime+'/'+measurable:'Non mesurable'}</strong></div>
    <div class="line-item"><span class="grow">Déposés en retard</span><strong>${late}</strong></div>
    <div class="line-item"><span class="grow">Manquants après échéance</span><strong>${overdue}</strong></div>
    <div class="line-item"><span class="grow">En attente dans les délais</span><strong>${pending}</strong></div>
    ${unknown?`<div class="line-item"><span class="grow">Date de dépôt ou échéance inconnue</span><strong>${unknown}</strong></div>`:''}
    ${categories.size?`<details><summary>Voir par type de document</summary><div class="table-wrap">${preparationBreakdown(categories)}</div></details>`:''}
    <p class="footnote">Un dépôt le jour de l’échéance compte comme ponctuel. Les documents encore attendus et les dates inconnues sont exclus du taux.</p>
  </section>`;
}

function monthlyReport(){return window.HubExtensions.monthlyReport.run(monthlyReportBase);}
function monthlyReportBase(){
  const month=state.monthlyMonth;
  const sessions=db.sessions.filter(s=>s.date.startsWith(month)&&s.status!=='Annulée');
  const ids=new Set(sessions.map(s=>s.id));
  const assignments=db.assignments.filter(a=>ids.has(a.sessionId)&&['Confirmée','Réalisée'].includes(a.status));
  const proposals=db.proposals.filter(p=>ids.has(p.sessionId));
  const docs=db.deliverables.filter(d=>ids.has(d.sessionId));
  const assessed=window.HubDomain.missionRatingMetrics(assignments.map(a=>ratingForAssignment(a))).recommendation;
  const {punctual,onTime}=window.HubDomain.firstDepositPunctuality(docs);
  const cards=db.internalReviews.filter(r=>isActiveCarton(r)&&r.createdAt?.startsWith(month));
  const bonuses=db.internalReviews.filter(r=>r.kind==='bonus'&&r.createdAt?.startsWith(month));
  const bonusCounts=new Map();
  for(const b of bonuses)bonusCounts.set(b.trainerId,(bonusCounts.get(b.trainerId)||0)+1);
  const bonusByTrainer=[...bonusCounts].map(([id,count])=>({id,name:trainerById(id)?.name||'Formateur',count,points:window.HubDomain.bonusPoints(count)})).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'fr'));
  const trainersByMission=[...new Set(assignments.map(a=>a.trainerId))].map(id=>{
    const list=assignments.filter(a=>a.trainerId===id);
    const scores=window.HubDomain.missionRatingMetrics(list.map(a=>ratingForAssignment(a))).recommendation;
    return {id,name:trainerById(id).name,count:list.length,done:list.filter(isCompletedAssignment).length,nps:scores.value};
  }).sort((a,b)=>b.count-a.count);
  return {month,sessions,assignments,proposals,docs,onTime,punctual,preparation:preparationTiming(docs),cards,bonuses,bonusByTrainer,bonusPoints:window.HubDomain.bonusPoints(bonuses.length),trainersByMission,
    nps:assessed.value,npsCount:assessed.count,
    participants:sessions.reduce((sum,s)=>sum+Number(s.people||0),0),
    staffed:sessions.filter(s=>openCount(s)===0).length,
    deposited:docs.filter(d=>d.versions.length).length};
}

function reportNumber(n){
  return window.HubComponents.formatKpi(n);
}

function monthlyTableRows(r=monthlyReport()){return window.HubExtensions.monthlyTableRows.run(monthlyTableRowsBase,r);}
function monthlyTableRowsBase(r=monthlyReport()){
  if(!r.month)return [];
  const rows=[['Mois','Type de ligne','Client','Formation','Date de session','Formateur','Statut','Indicateur','Valeur']];
  const row=(type,{s,t,status,label,value}={})=>[r.month,type,s?clientOf(formOf(s)).name:'',s?formOf(s).title:'',s?.date||'',t||'',status||'',label||'',value??''];
  rows.push(row('Synthèse',{label:'Sessions',value:r.sessions.length}),row('Synthèse',{label:'Participants prévus',value:r.participants}),row('Synthèse',{label:'Sessions entièrement staffées',value:r.staffed}),row('Synthèse',{label:'Formateurs mobilisés',value:r.trainersByMission.length}),row('Synthèse',{label:'NPS moyen / 10',value:r.nps===null?'Non mesuré':reportNumber(r.nps)}),row('Synthèse',{label:'Ponctualité documentaire',value:r.punctual.length?reportNumber(r.onTime/r.punctual.length*100)+' %':'Non mesurée'}));
  const p=r.preparation;
  rows.push(row('Préparation',{label:'Taux de dépôt dans les temps',value:p.measurable?reportNumber(p.onTime/p.measurable*100)+' %':'Non mesurable'}));
  for(const [key,label] of Object.entries(preparationTimingLabels))rows.push(row('Préparation',{label,value:p[key]}));
  for(const [category,counts] of p.categories)
    for(const [key,label] of Object.entries(preparationTimingLabels))rows.push(row('Préparation',{label:category+' · '+label,value:counts[key]}));
  rows.push(row('Synthèse',{label:'Bonus du mois',value:r.bonuses.length}),row('Synthèse',{label:'Points de bonus attribués',value:r.bonusPoints}));
  r.bonusByTrainer.forEach(t=>rows.push(row('Synthèse formateur',{t:t.name,label:'Bonus du mois',value:t.count}),row('Synthèse formateur',{t:t.name,label:'Points de bonus attribués',value:t.points})));
  r.sessions.forEach(s=>rows.push(row('Session',{s,status:staffingLabel(s),label:'Participants',value:s.people})));
  r.assignments.forEach(a=>rows.push(row('Affectation',{s:sessionById(a.sessionId),t:trainerById(a.trainerId).name,status:a.status,label:'NPS / 10',value:validRating(ratingForAssignment(a)?.nps,10)})));
  r.proposals.forEach(p=>rows.push(row('Proposition',{s:sessionById(p.sessionId),t:trainerById(p.trainerId).name,status:p.status,label:'Conditions',value:p.conditions})));
  r.docs.forEach(d=>rows.push(row('Livrable',{s:sessionById(d.sessionId),t:trainerById(d.trainerId)?.name,status:d.status,label:d.title,value:d.dueDate})));
  r.bonuses.forEach(b=>rows.push(row('Bonus',{t:trainerById(b.trainerId)?.name,status:b.createdAt.slice(0,10),label:'Points attribués',value:trainerBonusValue})));
  r.cards.forEach(c=>rows.push(row('Carton',{t:trainerById(c.trainerId)?.name,status:c.level,label:'Date',value:c.createdAt.slice(0,10)})));
  return rows;
}
function exportMonthly(){
  const rows=monthlyTableRows();
  if(!rows.length)return flash('Choisissez un mois.');
  const quote=value=>{const text=String(value??'');return '"'+(/^[=+\-@\t\r]/.test(text)?"'"+text:text).replaceAll('"','""')+'"'};
  downloadBlob(new Blob(['\ufeff'+rows.map(r=>r.map(quote).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),'Monthly-AMO-'+state.monthlyMonth+'.csv');
}

function monthlyExportStyles(){
  const gradient=getComputedStyle(document.documentElement).getPropertyValue('--pd-session-gradient').trim();
  return `
    :root{color-scheme:light;--page:#f8f8fc;--panel:#fff;--ink:#25233b;--muted:#645f78;--line:#e7e5f0;--subtle:#f1f0f9;--accent:#442ffa;
      --session-gradient:${gradient||'linear-gradient(90deg,#442ffa,#bc3afe,#ba8bfd)'}}
    :root{--brand-indigo:#442ffa;--brand-violet:#bc3afe;--brand-lilac:#ba8bfd}
    *{box-sizing:border-box}
    body{margin:0;background:var(--page);color:var(--ink);font:15px/1.55 system-ui,sans-serif}
    main{max-width:1280px;margin:auto;padding:32px clamp(12px,3vw,28px)}
    header,section,.stats>div{min-width:0;border:1px solid transparent;border-radius:12px;padding:16px;
      background:linear-gradient(var(--panel),var(--panel)) padding-box,var(--session-gradient) border-box}
    header{padding:clamp(16px,4vw,28px);margin-bottom:16px}
    h1{font-size:clamp(24px,4.5vw,42px);line-height:1.2;margin:8px 0 3px}
    h2{font-size:18px;line-height:1.3;margin:0 0 12px}
    p,.report-period,.eyebrow{color:var(--muted)}
    .eyebrow{font-size:11px;letter-spacing:.12em}
    .report-logo{display:block;width:146px;max-width:100%;height:auto;margin-bottom:12px}
    .report-table-scroll{overflow-x:auto;max-width:100%;border-radius:8px}
    .report-table-scroll:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
    table{width:100%;border-collapse:collapse;font-size:13px}
    th,td{padding:9px 10px;text-align:left;border-bottom:1px solid var(--line);overflow-wrap:anywhere}
    thead th{background:var(--subtle)}
    .report-table-scroll th,.report-table-scroll td{min-width:86px}
    tbody tr:nth-child(even){background:var(--page)}
    @media print{main{padding:0}header,section,.stats>div{border-color:var(--line);background:white}.report-table-scroll{overflow:visible}
      .report-table-scroll th,.report-table-scroll td{min-width:0;padding:4px;font-size:9px}}
  `;
}

async function exportMonthlyChart(){
  const r=monthlyReport();
  if(!/^\d{4}-\d{2}$/.test(r.month))return flash('Choisissez un mois.');
  const period=fmtDate(r.month+'-01',{month:'long',year:'numeric'});
  const stats=[['Sessions',r.sessions.length],['Participants prévus',r.participants],['Affectations',r.assignments.length],['Formateurs mobilisés',r.trainersByMission.length],['Livrables déposés',r.deposited+'/'+r.docs.length],['Bonus du mois',r.bonuses.length],['Points de bonus attribués',r.bonusPoints],['NPS moyen',r.nps===null?'—':reportNumber(r.nps)+' / 10'],['Note formation /5',r.formationNote5===null?'Non renseigné':reportNumber(r.formationNote5)+' / 5']];
  const palette=['#a48aff','#52d7b2','#ffc475','#f196b3','#87baff'];
  const statusRows=(items,key)=>Object.entries(items.reduce((acc,item)=>{const label=key(item);acc[label]=(acc[label]||0)+1;return acc},Object.create(null)));
  const bars=(title,rows)=>{const max=Math.max(1,...rows.map(x=>x[1]));return `<section><h2>${title}</h2>${rows.map(([label,n],i)=>`<div class="bar-label"><span>${esc(label)}</span><b>${n}</b></div><div class="rail"><div class="bar" style="--width:${n/max*100}%;--i:${i};--color:${palette[i%palette.length]}"></div></div>`).join('')||'<p>Aucune donnée sur la période.</p>'}</section>`};
  const ring=(title,value,total,detail)=>{const fraction=total?Math.round(value/total*100):0;return `<section><h2>${title}</h2><div class="ring-row"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="49" class="track"/><circle cx="60" cy="60" r="49" pathLength="100" stroke-dasharray="${fraction} 100" class="ring"/></svg><div><strong>${total?reportNumber(value/total*100)+' %':'—'}</strong><p>${esc(detail)}</p></div></div></section>`};
  const daysInMonth=new Date(Number(r.month.slice(0,4)),Number(r.month.slice(5)),0).getDate();
  const weekly=Array(Math.ceil(daysInMonth/7)).fill(0);
  r.sessions.forEach(s=>weekly[Math.floor((Number(s.date.slice(8))-1)/7)]++);
  const maxWeek=Math.max(1,...weekly);
  const trends=`<section><h2>Sessions dans le mois</h2><div class="columns" style="--weeks:${weekly.length}">${weekly.map((n,i)=>`<div><b>${n}</b><div class="column" style="--height:${Math.max(3,n/maxWeek*95)}px;--i:${i}"></div><small>${i*7+1}–${Math.min(i*7+7,daysInMonth)}</small></div>`).join('')}</div></section>`;
  const logo=await reportLogo();
  const html=`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Monthly AMO · ${esc(period)}</title>
  <style>
    ${monthlyExportStyles()}
    .stats,.grid{display:grid;gap:12px}
    .stats{grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:12px}
    .grid{grid-template-columns:repeat(2,minmax(0,1fr))}
    .stats strong,.ring-row strong{display:block;font-size:24px}
    .bar-label{display:flex;justify-content:space-between;gap:10px;margin:9px 0 4px}
    .rail{height:10px;background:var(--subtle);border-radius:8px;overflow:hidden}
    .bar{height:100%;width:var(--width);background:var(--color);border-radius:8px;transform-origin:left;animation:grow .85s both;animation-delay:calc(var(--i)*90ms)}
    .ring-row{display:flex;align-items:center;gap:16px}
    .ring-row svg{width:clamp(64px,17vw,100px);flex:none;transform:rotate(-90deg)}
    circle{fill:none;stroke-width:10}.track{stroke:var(--subtle)}.ring{stroke:var(--accent);stroke-linecap:round;animation:ring 1s both}
    .columns{display:grid;grid-template-columns:repeat(var(--weeks),1fr);gap:8px;align-items:end;text-align:center;height:145px}
    .columns>div{display:grid;justify-items:center;gap:3px}
    .column{width:min(36px,90%);height:var(--height);border-radius:5px;background:var(--session-gradient);transform-origin:bottom;animation:rise .75s both;animation-delay:calc(var(--i)*90ms)}
    .wide{grid-column:1/-1}
    @keyframes grow{from{transform:scaleX(0)}}@keyframes rise{from{transform:scaleY(0)}}@keyframes ring{from{stroke-dashoffset:100}to{stroke-dashoffset:0}}
    @media(max-width:640px){.grid{grid-template-columns:1fr}.stats{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(prefers-reduced-motion:reduce){*{animation:none!important}}
  </style><main><header>${logo}<div class="eyebrow">CERTIF-IA HUB</div><h1>Monthly AMO</h1><div>${esc(period)}</div></header>
  <div class="stats">${stats.map(([name,value])=>`<div><span>${name}</span><strong>${value}</strong></div>`).join('')}</div>
  <div class="grid">${trends}
  ${ring('Couverture du staffing',r.staffed,r.sessions.length,`${r.staffed} session(s) entièrement staffée(s) sur ${r.sessions.length}`)}
  ${bars('Propositions par statut',statusRows(r.proposals,p=>p.status))}
  ${bars('Livrables par statut',statusRows(r.docs,d=>d.status))}
  ${ring('Préparation dans les temps',r.preparation.onTime,r.preparation.measurable,`${r.preparation.onTime} / ${r.preparation.measurable} documents déposés dans les temps`)}
  ${bars('Délais de préparation',Object.entries(preparationTimingLabels).map(([key,label])=>[label,r.preparation[key]]))}
  ${r.preparation.categories.size?`<section class="wide"><h2>Délais par type de document</h2><div class="report-table-scroll" tabindex="0" role="region" aria-label="Délais par type de document">${preparationBreakdown(r.preparation.categories)}</div></section>`:''}
  ${ring('Ponctualité documentaire',r.onTime,r.punctual.length,`${r.onTime} dépôt(s) à temps sur ${r.punctual.length} daté(s)`)}
  ${bars('Suivi interne sur la période',[['Bonus',r.bonuses.length],['Cartons jaunes',r.cards.filter(c=>c.level==='jaune').length],['Cartons rouges',r.cards.filter(c=>c.level==='rouge').length]])}
  ${bars('Bonus par formateur',r.bonusByTrainer.map(t=>[t.name,t.count]))}
  ${bars('Affectations par formateur',r.trainersByMission.map(t=>[t.name,t.count]))}
  <section><h2>Évaluations des missions</h2><p>${r.npsCount} mission(s) évaluée(s) sur ${r.assignments.length} affectation(s).</p><table><thead><tr><th>Formateur</th><th>Terminées</th><th>NPS / 10</th></tr></thead><tbody>${r.trainersByMission.map(t=>`<tr><td>${esc(t.name)}</td><td>${t.done}</td><td>${t.nps===null?'—':reportNumber(t.nps)}</td></tr>`).join('')||'<tr><td colspan="3">Aucune mission</td></tr>'}</tbody></table></section>
  </div><p>Données de démonstration · Rapport autonome</p></main></html>`;
  downloadBlob(new Blob([html],{type:'text/html;charset=utf-8'}),'Monthly-AMO-'+r.month+'.html');
}


function monthlyOverview(report){
  const completed=report.sessions.filter(session=>session.status==='Réalisée');
  const byWeek=new Map();
  for(const session of completed){
    const week=toISO(weekStart(session.date));
    byWeek.set(week,(byWeek.get(week)||0)+1);
  }
  const maximum=Math.max(1,...byWeek.values());
  const bars=[...byWeek].sort(([first],[second])=>first.localeCompare(second));
  const punctuality=report.punctual?Math.round(report.onTime/report.punctual*100)+' %':'Non renseigné';
  return `<div class="monthly-overview">
    ${metric('Sessions réalisées',completed.length,'Dans la période')}
    ${metric('NPS moyen',window.HubComponents.formatKpi(report.nps,10),'Sur 10')}
    ${metric('Note de formation',window.HubComponents.formatKpi(report.formationNote5,5),'Sur 5')}
    ${metric('Livrables à l’heure',punctuality,'Premiers dépôts datés')}
  </div>
  <section class="card monthly-weekly">${cardTitle('Sessions par semaine')}
    ${bars.length?`<ul class="monthly-week-bars" aria-label="Sessions réalisées par semaine">
      ${bars.map(([week,count])=>`<li><strong>${count}</strong><span aria-hidden="true" style="--monthly-bar:${count/maximum*100}%"></span>
        <small>Semaine du ${fmtDate(week,{day:'numeric',month:'short'})}</small></li>`).join('')}
    </ul>`:'<p class="empty">Aucune session réalisée sur cette période.</p>'}
  </section>`;
}

function reportingPage(){let report=monthlyReport(),month=state.monthlyMonth,within=s=>s.date?.startsWith(month),ss=db.sessions.filter(within),aa=db.assignments.filter(a=>ss.some(s=>s.id===a.sessionId)&&['Confirmée','Réalisée'].includes(a.status)),d=db.deliverables.filter(x=>ss.some(s=>s.id===x.sessionId)),delivered=d.filter(x=>x.versions.length>0),onTime=window.HubDomain.lastDepositPunctuality(delivered);let perTrainer=trainers.map(t=>{let assignments=aa.filter(a=>a.trainerId===t.id),rate=reliabilityScore(t);return {t,assignments,rate}}).filter(x=>x.assignments.length>0);return `${intro('Monthly <em>AMO.</em>','Activité des formations et suivi qualité par mois.')}<div class="toolbar monthly-toolbar"><div class="group"><label for="report-month">Période</label><input id="report-month" class="field" type="month" value="${esc(month)}" onchange="state.monthlyMonth=this.value;render()"><button class="primary tiny" onclick="exportMonthlyChart()">Télécharger le rapport animé</button><button class="secondary tiny" onclick="exportMonthlyTable()">Télécharger le tableau</button><button class="secondary tiny" onclick="exportMonthly()">Exporter le CSV</button><button class="secondary tiny" onclick="dashboardGo('documents','completed')">Historique des livrables</button></div></div>${ss.length?'':'<p class="empty" role="status">Aucune session sur cette période. Choisissez un autre mois pour consulter son activité.</p>'}${monthlyOverview(report)}<div class="cards monthly-operations-summary">${metric('Sessions',ss.length,'Dans la période')}${metric('Affectations',aa.length,'Confirmées / réalisées')}${metric('Formateurs mobilisés',perTrainer.length,'Profils distincts')}${metric('Livrables déposés',delivered.length+'/'+d.length,'Sur la période')}${metric('Bonus du mois',report.bonuses.length,report.bonusPoints+' points attribués')}</div>${monthlyBonusPanel(report)}${preparationPanel(report.preparation)}<div class="two-col"><div class="card">${cardTitle('Activité des formateurs','Missions et clients couverts sur la période')}<div class="table-wrap"><table class="tbl monthly-report-table"><thead><tr><th>Formateur</th><th>Missions</th><th>Clients</th><th>NPS indicatif</th></tr></thead><tbody>${perTrainer.map(x=>`<tr><td>${trainerName(x.t)}</td><td>${x.assignments.length}</td><td>${[...new Set(x.assignments.map(a=>clientOf(formOf(sessionById(a.sessionId))).name))].map(esc).join(', ')}</td><td>${(()=>{const n=report.trainersByMission.find(t=>t.id===x.t.id)?.nps;return window.HubComponents.formatKpi(n,10)})()}</td></tr>`).join('')||'<tr><td colspan="4">Aucune affectation dans la période</td></tr>'}</tbody></table></div></div><div class="card">${cardTitle('Ponctualité et fiabilité','Échantillon fictif, ne sert pas à évaluer des personnes réelles')}<div class="line-item"><div class="grow">Livrables déposés avant échéance (données disponibles)</div><strong>${delivered.length?Math.round(onTime/delivered.length*100)+'%':'Non mesurable'}</strong></div><div class="line-item"><div class="grow">Pool Numéro 10 (référentiel fictif)</div><strong>${trainers.filter(t=>t.rating.includes('Numéro 10')).length}</strong></div><div class="line-item"><div class="grow">Cartons rouges</div><strong>${trainers.filter(t=>trainerProfileField(t.id).redCard).length}</strong></div><p class="footnote">Le score de fiabilité avec bonus/malus est une grille proposée, non validée ni appliquée. Les évaluations par mission et causes des retards restent nécessaires pour des résultats fiables.</p></div></div><div class="card" style="margin-top:18px">${cardTitle('Grille proposée de fiabilité','À valider métier avant tout score calculé ou décision')}<div class="table-wrap"><table class="tbl monthly-report-table"><thead><tr><th>Critère</th><th>Poids proposé</th><th>Base de calcul attendue</th></tr></thead><tbody><tr><td>Ponctualité des livrables</td><td>30 %</td><td>Versions déposées avant échéance et responsabilités identifiées</td></tr><tr><td>NPS et satisfaction</td><td>40 %</td><td>Évaluations contextualisées par session</td></tr><tr><td>Retours de mission</td><td>10 %</td><td>Débriefs et incidents vérifiés</td></tr><tr><td>Incidents vérifiés</td><td>20 %</td><td>Justifications, sources et possibilité de rectification</td></tr></tbody></table></div><p class="footnote">Aucun bonus ou malus réel calculé ou appliqué. Les critères peuvent être modifiés après concertation.</p></div>`}
async function reportLogo(){
  try{
    const response=await fetch('assets/certifia-logo.png');
    if(!response.ok)throw new Error('Logo indisponible');
    const file=await response.blob();
    const data=await new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(reader.result);
      reader.onerror=()=>reject(reader.error);
      reader.readAsDataURL(file);
    });
    return `<img class="report-logo" src="${esc(data)}" alt="Certif-IA">`;
  }catch(e){
    return '<strong class="report-brand">Certif-IA</strong>';
  }
}

async function exportMonthlyTable(){
  const rows=monthlyTableRows();
  const month=state.monthlyMonth;
  if(!rows.length)return flash('Choisissez un mois.');
  const [columns,...data]=rows;
  const logo=await reportLogo();
  const period=fmtDate(month+'-01',{month:'long',year:'numeric'});
  const html=`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Monthly AMO · Tableau</title>
    <style>${monthlyExportStyles()}
      .report-detail{padding:0;overflow:hidden}
      .preparation-row td:nth-child(2),.preparation-row td:last-child{color:var(--accent);font-weight:650}
    </style>
    <main><header>${logo}<h1>Monthly AMO · Tableau détaillé</h1><div>${esc(period)}</div></header><section class="report-detail"><div class="report-table-scroll" tabindex="0" role="region" aria-label="Tableau détaillé du Monthly AMO"><table><thead><tr>${columns.map(label=>`<th scope="col">${esc(label)}</th>`).join('')}</tr></thead><tbody>${data.map(row=>`<tr${row[1]==='Préparation'?' class="preparation-row"':''}>${row.map(value=>`<td>${esc(value)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section></main></html>`;
  downloadBlob(new Blob([html],{type:'text/html;charset=utf-8'}),'Monthly-AMO-'+month+'-tableau.html');
}

function monthlyBonusPanel(report){
  return `<section class="card monthly-bonus-panel">${cardTitle('Bonus attribués sur la période',trainerBonusValue+' points par bonus. Le score individuel reste plafonné à 100.')}
    ${report.bonusByTrainer.length?report.bonusByTrainer.map(t=>`<div class="line-item"><div class="grow"><strong>${trainerName(trainerById(t.id))}</strong><div class="item-sub">${t.count} bonus</div></div><span class="badge green">+${t.points} points attribués</span></div>`).join(''):'<p class="empty">Aucun bonus attribué ce mois-ci.</p>'}</section>`;
}

