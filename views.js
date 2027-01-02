/* Calendrier, budgets, objectifs, statistiques, comptes, paramètres. */
/* ---------- calendrier ---------- */
ui.cal='month';ui.day=null;
function dayData(from,to){
  const map={};
  [...allTx().filter(t=>t.date>=from&&t.date<=to),...pending(from,to)].forEach(t=>(map[t.date]??=[]).push(t));
  return map;
}
function cell(d,list,avg){
  const paid=list.filter(t=>statusOf(t)==='paye'),rev=sum(paid.filter(t=>t.type==='revenu')),dep=sum(paid.filter(t=>t.type==='depense')),plan=list.filter(t=>statusOf(t)==='prevu'),off=list.filter(t=>statusOf(t)==='annule');
  const heavy=dep>0&&dep>=Math.max(5000,avg*2),short=c=>Math.round(c/100).toLocaleString('fr-FR')+'€';
  return `<button class="day ${ui.day===d?'sel':''} ${heavy?'heavy':''}" data-act="day" data-v="${d}" aria-label="${fdate(d)}"><b>${+d.slice(8)}${heavy?' 🔥':''}</b>${rev?`<em class="chip r">+${short(rev)}</em>`:''}${dep?`<em class="chip d">−${short(dep)}</em>`:''}${plan.length?`<em class="chip p">${short(sum(plan))}</em>`:''}${off.length?`<em class="chip x">${off.length} ann.</em>`:''}</button>`;
}
VIEWS.calendrier=()=>{
  const ym=ui.ym,y=ym.slice(0,4);
  if(!ui.day||(ui.cal!=='week'&&!ui.day.startsWith(ym)))ui.day=today().startsWith(ym)?today():ym+'-01';
  const tabs=`<div class="row" style="margin-bottom:12px">${[['week','Semaine'],['month','Mois'],['year','Année']].map(([k,l])=>`<button class="${ui.cal===k?'on':''}" data-act="cal" data-v="${k}">${l}</button>`).join('')}</div>`;
  const dow=`<div class="cal muted">${['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'].map(x=>`<div>${x}</div>`).join('')}</div>`;
  const offset=m=>(toDate(m+'-01').getDay()+6)%7;
  let body,extra=monthNav();
  if(ui.cal==='year'){
    const map=dayData(y+'-01-01',y+'-12-31'),dep=l=>sum((l||[]).filter(t=>t.type==='depense'&&statusOf(t)==='paye')),max=Math.max(1,...Object.values(map).map(dep));
    body=`<div class="year">${MOIS.map((name,i)=>{const m=y+'-'+pad(i+1);return `<section><button class="mini" data-act="openMonth" data-v="${m}">${name}</button><div class="cal" style="margin-top:6px">${'<span class="out"></span>'.repeat(offset(m))}${Array.from({length:daysIn(m)},(_,j)=>{const d=m+'-'+pad(j+1),v=dep(map[d]),rev=(map[d]||[]).some(t=>t.type==='revenu'&&statusOf(t)==='paye'),pl=(map[d]||[]).some(t=>statusOf(t)==='prevu');return `<span title="${fdate(d)} : ${eur(v)}" style="${v?`background:color-mix(in srgb,var(--accent) ${25+Math.round(v/max*75)}%,var(--creme))`:rev?'background:var(--ok)':pl?'background:var(--near)':''}"></span>`}).join('')}</div></section>`}).join('')}</div><p class="muted">Rose : dépenses (plus foncé = plus élevées) · vert : revenu · ocre : échéance prévue.</p>`;
  }else{
    let days,from,to;
    if(ui.cal==='week'){from=addDays(ui.day,-((toDate(ui.day).getDay()+6)%7));days=Array.from({length:7},(_,i)=>addDays(from,i));to=days[6];
      extra=`<div class="row"><button data-act="week" data-v="-7">‹</button><b>${fdate(from)} – ${fdate(to)}</b><button data-act="week" data-v="7">›</button></div>`}
    else{days=Array.from({length:daysIn(ym)},(_,j)=>ym+'-'+pad(j+1));from=days[0];to=days.at(-1)}
    const map=dayData(from,to),spent=days.map(d=>sum((map[d]||[]).filter(t=>t.type==='depense'&&statusOf(t)==='paye'))).filter(Boolean),avg=spent.length?sum(spent,x=>x)/spent.length:0;
    const sel=map[ui.day]||[];
    body=dow+`<div class="cal">${ui.cal==='month'?'<div class="day out"></div>'.repeat(offset(ym)):''}${days.map(d=>cell(d,map[d]||[],avg)).join('')}</div>
    <p class="muted"><span class="chip r">revenus</span> <span class="chip d">dépenses</span> <span class="chip p">prévu</span> <span class="chip x">annulé</span> · 🔥 grosse journée</p>
    <section class="card"><div class="row" style="justify-content:space-between"><h2>${fdate(ui.day)}</h2><button class="primary" data-act="addTx">Ajouter ce jour</button></div><div class="list">${sel.map(t=>txRow(t,true)).join('')||empty('Journée tranquille.','dodo')}</div></section>`;
  }
  return head('Calendrier',extra)+tabs+body;
};
ACT.cal=d=>{ui.cal=d.v;render()};
ACT.day=d=>{ui.day=d.v;ui.ym=d.v.slice(0,7);render()};
ACT.week=d=>{const n=addDays(ui.day,+d.v);if(n>=MIN){ui.day=n;ui.ym=n.slice(0,7)}render()};
ACT.openMonth=d=>{ui.ym=d.v;ui.cal='month';render()};

/* ---------- budgets ---------- */
VIEWS.budgets=()=>{
  const b=budget(ui.ym),on=b.lines.filter(l=>l.on),off=b.lines.filter(l=>!l.on&&(!l.c.archived||l.spent)),outside=sum(off,l=>l.spent);
  const labels={ok:'Budget respecté',near:'Presque atteint',over:'Dépassé'};
  const line=l=>{const s=l.limit!=null?state(l.spent,l.limit):null;return `<div class="item" style="flex-wrap:wrap"><span class="ico">${esc(l.c.icon)}</span><div class="grow" style="min-width:150px"><strong>${esc(l.c.name)}</strong><div class="muted">Dépensé ${eur(l.spent)}${s?` · <span class="${s}">${labels[s]}</span> · ${l.spent>l.limit?'excès '+eur(l.spent-l.limit):'reste '+eur(l.limit-l.spent)}`:' · sans plafond'}</div>${s?progress(l.spent,l.limit,s):''}</div>
    <input class="auto" style="width:105px" inputmode="decimal" id="bl_${esc(l.c.id)}" data-change="limit" data-id="${esc(l.c.id)}" value="${num(l.limit)}" placeholder="Plafond" aria-label="Plafond ${esc(l.c.name)}"><button class="mini" data-act="toggleBudget" data-id="${esc(l.c.id)}">Désactiver</button></div>`};
  return head('Budgets')+`<div class="grid"><section class="card s8"><h2>Budget global de ${monthName(ui.ym)}</h2>${b.total?`<div class="big ${state(b.used,b.total)}">${b.pct} %</div><div class="muted">${eur(b.used)} sur ${eur(b.total)}</div>${progress(b.used,b.total)}`:'<p class="muted">Facultatif : fixe un montant pour le mois, ou seulement des plafonds par catégorie.</p>'}
  <div class="row" style="margin-top:12px"><input class="auto" inputmode="decimal" id="bg" data-change="global" value="${num(b.global)}" placeholder="Montant global" aria-label="Budget global"><button data-act="copyBudget">Copier le mois précédent</button></div></section>
  <section class="card s4" style="text-align:center">${teckel(b.total&&b.used>b.total?'calcul':'tirelire')}<div class="muted">${outside?eur(outside)+' dépensés dans des catégories non activées':'Seules les catégories activées comptent ici.'}</div></section>
  <section class="card s6"><h2>Objectif d’épargne du mois</h2>${(()=>{const goal=get('b-'+ui.ym).saveGoal,done=month(ui.ym).ep;return `<input class="auto" inputmode="decimal" id="sg" data-change="saveGoal" value="${num(goal)}" placeholder="Montant" aria-label="Objectif d’épargne du mois"><div class="muted">Versé : ${eur(done)}${goal?' sur '+eur(goal):''}</div>${goal?progress(Math.max(0,done),goal,'ok'):''}`})()}</section>
  <section class="card s6"><h2>Enveloppes de dépenses</h2>${(get('b-'+ui.ym).envelopes||[]).map(e=>{const s=sum(b.lines.filter(l=>e.cats.includes(l.c.id)),l=>l.spent);return `<div style="margin-bottom:10px"><div class="kv"><span>${esc(e.name)}</span><b class="${state(s,e.limit)}">${eur(s)} / ${eur(e.limit)}</b></div>${progress(s,e.limit)}<button class="mini" data-act="editEnv" data-id="${esc(e.id)}">Modifier</button></div>`}).join('')||'<p class="muted">Regroupe plusieurs catégories sous un même montant.</p>'}<button data-act="editEnv">Nouvelle enveloppe</button></section>
  <section class="card"><h2>Catégories du mois</h2><div class="list">${on.map(line).join('')}</div></section>
  <section class="card"><h2>Non activées ce mois</h2><div class="row">${off.map(l=>`<button data-act="toggleBudget" data-id="${esc(l.c.id)}">+ ${esc(l.c.icon)} ${esc(l.c.name)}${l.spent?' ('+eur(l.spent)+')':''}</button>`).join('')||'<span class="muted">Toutes activées.</span>'}</div></section></div>`;
};
const setBudget=(ym,patch)=>put('b-'+ym,{...get('b-'+ym),...patch});
const setLine=(ym,id,patch)=>{const b=get('b-'+ym);setBudget(ym,{cats:{...b.cats,[id]:{...b.cats?.[id],...patch}}})};
const optional=v=>{if(!v.trim())return null;const a=parseAmount(v);if(a==null||a<0)throw new Error('Montant invalide.');return a};
CHANGE.global=(d,el)=>{setBudget(ui.ym,{global:optional(el.value)});setTimeout(render)};
CHANGE.limit=(d,el)=>{setLine(ui.ym,d.id,{limit:optional(el.value)});setTimeout(render)};
ACT.toggleBudget=d=>{const c=cat(d.id);setLine(ui.ym,d.id,{on:!budgetLine(c,ui.ym).on});render()};
ACT.copyBudget=(d,el)=>{if(!armed(el))return;const p=addMonths(ui.ym,-1);
  const cats=Object.fromEntries(get('categories').filter(c=>c.kind!=='revenu').map(c=>[c.id,budgetLine(c,p)]));
  const prev=get('b-'+p);setBudget(ui.ym,{global:prev.global,cats,saveGoal:prev.saveGoal??null,envelopes:prev.envelopes||[]});render();toast('Budgets copiés depuis '+monthName(p))};

CHANGE.saveGoal=(d,el)=>{setBudget(ui.ym,{saveGoal:optional(el.value)});setTimeout(render)};
ACT.editEnv=d=>{
  const list=get('b-'+ui.ym).envelopes||[],e=list.find(x=>x.id===d.id)||{cats:[]};
  modal(e.id?'Modifier l’enveloppe':'Nouvelle enveloppe',`<div class="form">${field('Nom','name',e.name,'maxlength="40"')}${field('Montant (€)','limit',num(e.limit),'inputmode="decimal"')}</div><div class="row" style="margin-top:10px">${get('categories').filter(c=>c.kind!=='revenu'&&!c.archived).map(c=>`<label style="flex-direction:row;align-items:center"><input type="checkbox" name="c_${esc(c.id)}" ${e.cats.includes(c.id)?'checked':''}>${esc(c.name)}</label>`).join('')}</div>`,v=>{
    const limit=parseAmount(v.limit),cats=Object.keys(v).filter(k=>k.startsWith('c_')).map(k=>k.slice(2));
    if(!v.name.trim()||!(limit>0)||!cats.length)return'Nom, montant et au moins une catégorie.';
    const x={id:e.id||uid(),name:v.name.trim(),limit,cats};
    setBudget(ui.ym,{envelopes:e.id?list.map(y=>y.id===e.id?x:y):[...list,x]});
  },e.id?`<button type="button" data-act="delEnv" data-id="${esc(e.id)}">Supprimer</button>`:'');
};
ACT.delEnv=(d,el)=>{if(!armed(el))return;setBudget(ui.ym,{envelopes:get('b-'+ui.ym).envelopes.filter(e=>e.id!==d.id)});closeModal();render()};

/* ---------- objectifs ---------- */
VIEWS.objectifs=()=>{
  const goals=get('goals'),eps=get('accounts').filter(a=>a.type==='epargne');
  return head('Objectifs et épargne','<div class="row"><button data-act="save">Mettre de côté</button><button class="primary" data-act="editGoal">Nouvel objectif</button></div>')+`<div class="grid">
  <section class="card hero"><div><div class="muted">Épargne totale</div><div class="big">${eur(totals(today()).epargne)}</div><div class="muted">${eps.map(a=>esc(a.name)+' : '+eur(balance(a,today()))).join(' · ')}</div></div>${teckel('tirelire',180)}</section>
  ${goals.map(g=>{const s=goalSaved(g),p=Math.floor(s/g.target*100),hist=allTx().filter(t=>t.goal===g.id).sort((a,b)=>b.date.localeCompare(a.date));
    const left=g.deadline&&s<g.target?Math.max(1,(+g.deadline.slice(0,4)-+today().slice(0,4))*12+ +g.deadline.slice(5,7)- +today().slice(5,7)+1):0;
    return `<section class="card s6"><div class="row" style="justify-content:space-between"><h2>${esc(g.icon)} ${esc(g.name)}</h2><button class="mini" data-act="editGoal" data-id="${esc(g.id)}">Modifier</button></div>
    <div style="text-align:center">${teckel(s>=g.target?'fete':g.art||'bocal',130)}${s>=g.target?'<div class="ok"><b>Objectif atteint !</b></div>':''}</div>${g.desc?`<div class="muted">${esc(g.desc)}</div>`:''}<div class="big" style="font-size:1.5rem">${p} %</div><div class="muted">${eur(s)} sur ${eur(g.target)}${g.deadline?' · avant le '+fdate(g.deadline):''}${left?' · environ '+eur(Math.ceil((g.target-s)/left))+' par mois':''}</div>${progress(s,g.target,'ok')}
    <div class="row" style="margin-top:10px"><button data-act="save" data-id="${esc(g.id)}">Verser</button></div>
    <details><summary class="muted">Historique (${hist.length})</summary><div class="list">${g.initial?`<div class="item"><div class="grow">Montant de départ</div><span class="amt">${eur(g.initial)}</span></div>`:''}${hist.map(t=>txRow(t)).join('')}</div></details></section>`}).join('')||`<section class="card">${empty('Vacances, ordinateur, coussin de sécurité… crée ta première enveloppe.','tirelire')}</section>`}</div>`;
};
ACT.save=d=>{const g=get('goals').find(g=>g.id===d.id);txForm({type:'epargne',name:g?g.name:'Épargne',goal:g?.id,toAccount:get('accounts').find(a=>a.type==='epargne')?.id})};
ACT.editGoal=d=>{
  const g=get('goals').find(x=>x.id===d.id)||{icon:'🎯',initial:0};
  modal(g.id?'Modifier l’objectif':'Nouvel objectif',`<div class="form">${field('Nom','name',g.name,'maxlength="60"',true)}${field('Montant cible (€)','target',num(g.target),'inputmode="decimal"')}${field('Déjà économisé au départ (€)','initial',num(g.initial),'inputmode="decimal"')}${field('Date limite (facultatif)','deadline',g.deadline,'type="date"')}${select('Illustration','art',[['bocal','Teckel économe'],['tirelire','Tirelire'],['enveloppe','Enveloppe'],['coin','Pièce'],['calendrier','Calendrier']],g.art||'bocal')}${field('Description (facultative)','desc',g.desc,'maxlength="150"',true)}${select('Icône','icon',['🎯','💻','🌴','🛟','🏡','🚗','💍','🎓','🎁','🐶'].map(i=>[i,i]),g.icon)}</div>`,v=>{
    const target=parseAmount(v.target),initial=v.initial.trim()?parseAmount(v.initial):0;
    if(!v.name.trim()||!target||target<0||initial==null||initial<0)return'Indique un nom et des montants valides.';
    const x={id:g.id||uid(),name:v.name.trim(),target,initial,deadline:v.deadline,icon:v.icon,art:v.art,desc:v.desc.trim()};
    put('goals',g.id?get('goals').map(y=>y.id===g.id?x:y):[...get('goals'),x]);
  },g.id?`<button type="button" data-act="delGoal" data-id="${esc(g.id)}">Supprimer</button>`:'');
};
ACT.delGoal=(d,el)=>{if(!armed(el))return;put('goals',get('goals').filter(g=>g.id!==d.id));closeModal();render()};

/* ---------- statistiques ---------- */
ui.from=null;ui.to=null;ui.cmp=null;
VIEWS.statistiques=()=>{
  const y=ui.ym.slice(0,4);
  ui.to??=ui.ym;ui.from??=y+'-01';
  if(ui.from>ui.to)ui.from=ui.to;
  const span=(x,y)=>{const l=[];for(let m=x;m<=y&&l.length<60;m=addMonths(m,1))l.push(m);return l};
  const months=span(ui.from,ui.to);
  const data=months.map(m=>month(m)),list=data.flatMap(d=>d.real),cats=byCat(list);
  const rev=sum(data,d=>d.rev),dep=sum(data,d=>d.dep),ep=sum(data,d=>d.ep);
  const kind=k=>sum(cats.filter(([id])=>(id==='rembours'?'variable':cat(id).kind)===k),e=>e[1]);
  const labels=months.map(m=>monthName(m).slice(0,4)+(months.length>12?' '+m.slice(2,4):'.'));
  const past=data.filter(d=>d.start>=START&&d.start<=today());
  const years=[...new Set(allTx().map(t=>t.date.slice(0,4)).concat('2027'))].sort();
  /* période comparée : même durée, par défaut juste avant */
  const cFrom=ui.cmp??addMonths(ui.from,-months.length),cTo=addMonths(cFrom,months.length-1),other=paidTx().filter(t=>t.date.slice(0,7)>=cFrom&&t.date.slice(0,7)<=cTo);
  const A=Object.fromEntries(cats),B=Object.fromEntries(byCat(other)),short=(x,y)=>x===y?monthName(x)+' '+x.slice(0,4):monthName(x).slice(0,4)+'. '+x.slice(0,4)+' – '+monthName(y).slice(0,4)+'. '+y.slice(0,4);
  const revCats=Object.entries(list.filter(t=>!isRefund(t)&&t.type==='revenu').reduce((o,t)=>(o[t.cat||'']=(o[t.cat||'']||0)+t.amount,o),{})).sort((x,y)=>y[1]-x[1]);
  const stat=(l,v)=>`<section class="card stat s3"><div class="muted">${l}</div><div class="big">${v}</div></section>`;
  const pick=(id,v)=>`<input type="month" class="auto" id="${id}" data-change="period" min="2026-01" value="${v}">`;
  return head('Statistiques','')+`<div class="row" style="margin-bottom:12px">${[['m','Mois'],['q','Trimestre'],['y','Année']].map(([k,l])=>`<button data-act="preset" data-v="${k}">${l}</button>`).join('')}<span class="muted">Du</span>${pick('sf',ui.from)}<span class="muted">au</span>${pick('st',ui.to)}<button class="mini" data-act="expP" data-v="csv">CSV</button><button class="mini" data-act="expP" data-v="xlsx">Excel</button><button class="mini" data-act="expP" data-v="pdf">PDF</button></div><div class="grid">
  <section class="card hero"><div><h2>Bilan de ${monthName(ui.ym)} ${y}</h2>${summary(ui.ym).map(x=>`<div>${esc(x)}</div>`).join('')}<div class="row" style="margin-top:10px">${monthNav()}</div></div>${teckel('calcul',170)}</section>
  ${stat('Revenus',eur(rev))}${stat('Dépenses',eur(dep))}${stat('Épargne nette',eur(ep))}${stat('Taux d’épargne',rev?Math.round(ep/rev*100)+' %':'—')}
  <section class="card"><h2>Revenus, dépenses et épargne par mois</h2>${bars(labels,[{name:'Revenus',color:'#7fa98c',values:data.map(d=>d.rev)},{name:'Dépenses',color:'var(--accent)',values:data.map(d=>d.dep)},{name:'Épargne',color:'#e3b15c',values:data.map(d=>d.ep)}])}</section>
  <section class="card s6"><h2>Catégories les plus coûteuses</h2>${envelopes(list)}</section>
  <section class="card s6"><h2>Revenus par catégorie</h2>${revCats.map(([id,val])=>`<div class="kv"><span>${esc(cat(id).name)}</span><b>${eur(val)}</b></div>${progress(val,rev||1,'ok')}`).join('')||'<p class="muted">Aucun revenu sur la période.</p>'}<h2 style="margin-top:16px">Taux d’épargne par mois</h2>${data.filter(d=>d.rev).map(d=>`<div class="kv"><span>${monthName(d.ym)} ${d.ym.slice(0,4)}</span><b>${Math.round(d.ep/d.rev*100)} %</b></div>`).join('')||'<p class="muted">Il faut au moins un revenu reçu.</p>'}</section>
  <section class="card s6"><h2>Fixes, variables, occasionnelles</h2>${[['Fixes','fixe'],['Variables','variable'],['Occasionnelles','occasionnelle']].map(([l,k])=>`<div><div class="row" style="justify-content:space-between"><span>${l}</span><span class="amt">${eur(kind(k))}</span></div>${progress(kind(k),dep||1,'ok')}</div>`).join('')}<p class="muted">Occasionnelles : ${cats.filter(([id])=>cat(id).kind==='occasionnelle').map(([id,v])=>esc(cat(id).name)+' '+eur(v)).join(', ')||'aucune'}</p></section>
  <section class="card"><h2>Évolution du solde (hors épargne, fin de mois)</h2>${past.length?bars(past.map(d=>labels[months.indexOf(d.ym)]),[{name:'Solde',color:'var(--poudre)',values:past.map(d=>d.courant)}]):'<p class="muted">Pas encore de mois écoulé.</p>'}</section>
  <section class="card s8"><h2>Comparer deux périodes</h2><div class="row">Comparer avec ${months.length} mois à partir de ${pick('sc',cFrom)}</div><div class="scroll"><table><tr><th>Catégorie</th><th>${short(ui.from,ui.to)}</th><th>${short(cFrom,cTo)}</th><th>Écart</th></tr>${[...new Set([...Object.keys(A),...Object.keys(B)])].map(id=>`<tr><td>${esc(cat(id).name)}</td><td>${eur(A[id])}</td><td>${eur(B[id])}</td><td class="${(A[id]||0)>(B[id]||0)?'over':'ok'}">${eur((A[id]||0)-(B[id]||0))}</td></tr>`).join('')}</table></div></section>
  <section class="card s4"><h2>Années</h2><div class="scroll"><table><tr><th>Année</th><th>Revenus</th><th>Dépenses</th></tr>${years.map(yy=>{const l=paidTx().filter(t=>t.date.startsWith(yy));return `<tr><td>${yy}</td><td>${eur(sum(l.filter(t=>t.type==='revenu')))}</td><td>${eur(sum(l.filter(t=>t.type==='depense')))}</td></tr>`}).join('')}</table></div></section></div>`;
};
ACT.preset=d=>{const y=ui.ym.slice(0,4),q=Math.floor((+ui.ym.slice(5)-1)/3);
  [ui.from,ui.to]=d.v==='m'?[ui.ym,ui.ym]:d.v==='q'?[y+'-'+pad(q*3+1),y+'-'+pad(q*3+3)]:[y+'-01',y+'-12'];ui.cmp=null;render()};
CHANGE.period=(d,el)=>{if(!el.value)return;if(el.id==='sf')ui.from=el.value;else if(el.id==='st')ui.to=el.value;else ui.cmp=el.value;setTimeout(render)};

/* ---------- comptes ---------- */
const TYPES={courant:['Compte courant','🏦'],epargne:['Compte épargne','🐖'],especes:['Espèces','💶'],carte:['Carte bancaire','💳'],autre:['Compte personnalisé','👛']};
VIEWS.comptes=()=>head('Comptes','<div class="row"><button data-act="transfer">Virement</button><button class="primary" data-act="editAcc">Nouveau compte</button></div>')+`<div class="grid">${get('accounts').map(a=>`<section class="card s4"><div class="row" style="justify-content:space-between"><span class="ico" style="box-shadow:inset 0 0 0 3px ${esc(a.color||'#c9899d')}">${TYPES[a.type]?.[1]}</span><button class="mini" data-act="editAcc" data-id="${esc(a.id)}">Modifier</button></div><h2 style="margin:10px 0 0">${esc(a.name)}</h2><div class="big" style="font-size:1.6rem">${eur(balance(a,today()))}</div><div class="muted">${TYPES[a.type]?.[0]} · départ au 01/01/2027 : ${eur(a.initial)}</div><button class="mini" data-act="history" data-id="${esc(a.id)}">Historique</button></section>`).join('')}</div>`;
ACT.history=d=>{const l=allTx().filter(t=>t.account===d.id||t.toAccount===d.id).sort((x,y)=>y.date.localeCompare(x.date));
  modal('Historique : '+accName(d.id),`<div class="list">${l.slice(0,200).map(t=>txRow(t)).join('')||empty('Aucune opération.','calendrier')}</div>`,null)};
ACT.transfer=()=>txForm({type:'virement',name:'Virement'});
ACT.editAcc=d=>{
  const a=get('accounts').find(x=>x.id===d.id)||{type:'courant',initial:0};
  modal(a.id?'Modifier le compte':'Nouveau compte',`<div class="form">${field('Nom','name',a.name,'maxlength="50"',true)}${select('Type','type',Object.entries(TYPES).map(([k,v])=>[k,v[0]]),a.type)}${field('Solde au 01/01/2027 (€)','initial',num(a.initial),'inputmode="decimal"')}${field('Couleur','color',a.color||'#c9899d','type="color"')}</div>`,v=>{
    const initial=v.initial.trim()?parseAmount(v.initial):0;
    if(!v.name.trim()||initial==null)return'Indique un nom et un solde valide (négatif possible).';
    const x={id:a.id||uid(),name:v.name.trim(),type:v.type,initial,color:v.color};
    put('accounts',a.id?get('accounts').map(y=>y.id===a.id?x:y):[...get('accounts'),x]);
  },a.id?`<button type="button" data-act="delAcc" data-id="${esc(a.id)}">Supprimer</button>`:'');
};
ACT.delAcc=(d,el)=>{
  if(allTx().some(t=>t.account===d.id||t.toAccount===d.id)||get('recurring').some(r=>r.tpl.account===d.id||r.tpl.toAccount===d.id))throw new Error('Ce compte a des opérations : déplace-les ou supprime-les d’abord.');
  if(get('accounts').length<2)throw new Error('Il faut garder au moins un compte.');
  if(!armed(el))return;put('accounts',get('accounts').filter(a=>a.id!==d.id));closeModal();render();
};

/* ---------- paramètres et catégories ---------- */
const KINDS={fixe:'Dépenses fixes',variable:'Dépenses variables',occasionnelle:'Dépenses occasionnelles',revenu:'Revenus'};
const setS=patch=>{put('settings',{...settings(),...patch});render()};
VIEWS.parametres=()=>{
  const s=settings();
  return head('Paramètres','<button class="primary" data-act="editCat">Nouvelle catégorie</button>')+`<div class="grid">
  ${Object.entries(KINDS).map(([k,l])=>`<section class="card s6"><h2>${l}</h2><div class="list">${get('categories').filter(c=>c.kind===k).map(c=>`<div class="item"><span class="ico" style="box-shadow:inset 0 0 0 2px ${esc(c.color)}">${esc(c.icon)}</span><div class="grow">${esc(c.name)}${c.archived?' <span class="muted">(archivée)</span>':''}<div class="muted">${esc(c.desc||'')}</div><div class="muted">${[c.budget!=null?'budget '+eur(c.budget):'',(c.subs||[]).join(', ')].filter(Boolean).map(esc).join(' · ')}</div></div><button class="mini" data-act="editCat" data-id="${esc(c.id)}">Modifier</button></div>`).join('')}</div></section>`).join('')}
  <section class="card s6"><h2>Profil</h2><label>Prénom<input id="pn" data-change="name" maxlength="30" value="${esc(s.name)}"></label><p class="muted">Devise : euro · Dates : JJ/MM/AAAA · Langue : français · Année de départ : 2027 · Historique : 2026</p><div class="row"><button data-act="wizRestart">Revoir l’initialisation</button><a class="btn" href="#comptes">Gérer les comptes</a></div></section>
  <section class="card s6"><h2>Apparence</h2><div class="form"><label>Thème<select id="th" data-change="theme">${opts([['auto','Automatique'],['light','Clair'],['dark','Sombre']],s.theme)}</select></label><label>Couleur principale<input type="color" id="col" data-change="accent" value="${esc(s.accent)}"></label></div></section>
  <section class="card s6"><h2>Moyens de paiement</h2><label>Un par ligne<textarea id="meth" rows="5" data-change="methods">${esc(s.methods.join('\n'))}</textarea></label></section>
  <section class="card s6"><h2>Notifications</h2>${[['factures','Factures à venir'],['budgets','Budgets presque dépassés'],['objectifs','Objectifs proches'],['inhabituel','Dépenses inhabituelles'],['recurrents','Paiements récurrents'],['bilan','Bilan mensuel']].map(([k,l])=>`<label style="flex-direction:row;align-items:center;padding:5px 0"><input type="checkbox" id="n_${k}" data-change="notif" data-k="${k}" ${s.notif[k]?'checked':''}>${l}</label>`).join('')}<p class="muted">Elles s’affichent sur le dashboard quand tu ouvres l’application.</p></section>
  <section class="card s6"><h2>Données</h2><div class="row"><button data-act="csv">Export CSV</button><button data-act="xlsx">Export Excel</button><button data-act="backup">Sauvegarde</button></div>
  <label style="margin-top:12px">Importer des transactions (CSV)<input type="file" accept=".csv,text/csv" data-change="importCsv"></label><label style="margin-top:8px">Restaurer une sauvegarde (.json)<input type="file" accept=".json,application/json" data-change="restore"></label><p class="muted">Le CSV attendu a les mêmes colonnes que l’export.</p></section></div>`;
};
CHANGE.name=(d,el)=>setS({name:el.value.trim()});
CHANGE.theme=(d,el)=>setS({theme:el.value});
CHANGE.accent=(d,el)=>setS({accent:el.value});
CHANGE.methods=(d,el)=>{const methods=[...new Set(el.value.split('\n').map(x=>x.trim()).filter(Boolean))];if(methods.length)setS({methods})};
CHANGE.notif=(d,el)=>setS({notif:{...settings().notif,[d.k]:el.checked}});
ACT.editCat=d=>{
  const c=get('categories').find(x=>x.id===d.id)||{kind:'variable',icon:'🌸',color:'#c97b8e',budget:null,subs:[]};
  modal(c.id?'Modifier la catégorie':'Nouvelle catégorie',`<div class="form">${field('Nom','name',c.name,'maxlength="40"',true)}${field('Icône (un emoji)','icon',c.icon,'maxlength="8"')}${field('Couleur','color',c.color,'type="color"')}${select('Type','kind',Object.entries(KINDS),c.kind)}${field('Budget mensuel (facultatif)','budget',num(c.budget),'inputmode="decimal"')}${field('Sous-catégories, séparées par des virgules','subs',(c.subs||[]).join(', '),'',true)}${field('Description (facultative)','desc',c.desc,'maxlength="120"',true)}
  <label class="full" style="flex-direction:row;align-items:center"><input type="checkbox" name="archived" ${c.archived?'checked':''}>Archivée (l’historique est conservé)</label>
  <label class="full" style="flex-direction:row;align-items:center"><input type="checkbox" name="inBudget" ${c.inBudget!==false?'checked':''}>Visible dans les budgets (jamais automatique pour les occasionnelles)</label>
  ${c.kind==='revenu'?'':`<label class="full" style="flex-direction:row;align-items:center"><input type="checkbox" name="active" ${(c.id?budgetLine(c,ui.ym).on:true)?'checked':''}>Activer dans le budget de ${monthName(ui.ym)}</label>`}</div>`,(v,f)=>{
    if(!v.name.trim())return'Donne un nom à la catégorie.';
    const budget=optional(v.budget),id=c.id||uid();
    const x={id,desc:v.desc.trim(),archived:!!v.archived,inBudget:!!v.inBudget,fav:c.fav,name:v.name.trim(),icon:v.icon.trim()||'🌸',color:v.color,kind:v.kind,budget,subs:v.subs.split(',').map(s=>s.trim()).filter(Boolean)};
    /* changer le montant par défaut ne réécrit pas les mois passés */
    if(c.id&&budget!==c.budget){for(const k of txKeys()){const m=k.slice(2);if(m<today().slice(0,7)&&get('b-'+m).cats?.[id]?.limit===undefined)setLine(m,id,{limit:c.budget})}}
    put('categories',c.id?get('categories').map(y=>y.id===id?x:y):[...get('categories'),x]);
    const box=f.elements.active;
    if(box&&v.kind!=='revenu'){const now=c.id?budgetLine(x,ui.ym).on:v.kind!=='occasionnelle';
      /* une nouvelle catégorie occasionnelle reste inactive */
      if(!c.id&&v.kind==='occasionnelle')return;
      if(box.checked!==now)setLine(ui.ym,id,{on:box.checked})}
  },c.id?`<button type="button" data-act="delCat" data-id="${esc(c.id)}">Supprimer</button>`:'');
};
ACT.delCat=(d,el)=>{
  if(!el.dataset.armed){const n=allTx().filter(t=>t.cat===d.id).length;if(n)$('#modal .err').textContent=n+' transaction(s) deviendront « Sans catégorie ».'}
  if(!armed(el))return;put('categories',get('categories').filter(c=>c.id!==d.id));closeModal();render();
};
