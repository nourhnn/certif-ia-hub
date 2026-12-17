import { isRealMode } from '../core/runtime-mode';
import { escapeHtml as esc } from '../utils/html';
import { renderKpiReading } from './analytical-kpi';
export { badge } from './status-badge';
export { formatKpi } from './kpi-format';
/** The brand is always written « Certif-ia », even inside an uppercase eyebrow. */
export function brandSafe(text: string): string {return esc(text).replace(/Certif-ia/g,'<span class="brand-name">Certif-ia</span>');}
export function intro(title: string,sub: string,ey='Certif-ia / Espace interne'): string {return `<div class="eyebrow">${brandSafe(ey)}</div><h1 class="headline">${title}</h1><div class="subtitle">${sub}</div>`}
export function cardTitle(title: string,sub=''): string {return `<div class="card-head"><div><h3 class="section-title">${title}</h3>${sub?`<p class="section-caption">${sub}</p>`:''}</div></div>`}
export function metric(name: unknown,val: unknown,sub: unknown,target='',filter='all'): string {return `<${target?'button':'div'} class="card metric ${target?'metric-action':''}" ${target?`onclick="dashboardGo('${target}','${filter}')" aria-label="Ouvrir ${esc(name)}"`:''}><small>${esc(name)}</small>${typeof val==='number'?renderKpiReading({kind:'value',value:val}):val==='—'||val==null?renderKpiReading({kind:'unavailable'}):`<strong>${esc(val)}</strong>`}<span class="trend">${esc(sub||(isRealMode()?'':'Données fictives'))}</span>${target?'<span class="metric-arrow" aria-hidden="true">›</span>':''}</${target?'button':'div'}>`}
export function eventButton(text: string,action: string,cls='secondary',attrs=''): string {return `<button class="${cls}" ${attrs} onclick="${action}">${text}</button>`}
export function progress(value: number,label='Progression'): string {return `<div class="progress-track" role="progressbar" aria-label="${esc(label)}" aria-valuenow="${value}" aria-valuemin="0" aria-valuemax="100"><div style="width:${value}%"></div></div>`}
export function mapsUrl(address: unknown,city: unknown): string {return 'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent([address,city].filter(Boolean).join(', '))}
export function linkSafe(url: string | null | undefined,label: unknown): string {return url&&/^https:\/\//i.test(url)?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" class="text-link">${esc(label)} ↗</a>`:`<span class="item-sub">${esc(label)} : non renseigné</span>`}
/** An unknown amount is never shown as 0 €. */
export function money(n: unknown): string {return typeof n==='number'&&Number.isFinite(n)?n.toLocaleString('fr-FR',{style:'currency',currency:'EUR',maximumFractionDigits:0}):'Non renseigné';}
