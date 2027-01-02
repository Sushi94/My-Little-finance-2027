/* Cadre de l'application, tableau de bord, transactions. */
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ui={ym:today().slice(0,7),f:{q:'',type:'',status:'',cat:'',method:'',from:'',to:'',min:'',max:''},sort:'recent',tab:'all'};
const VIEWS={},ACT={},CHANGE={};
const PAGES=[['dashboard','Dashboard','M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z'],['transactions','Transactions','M4 7h14l-3-3M20 17H6l3 3'],['calendrier','Calendrier','M5 5h14v15H5zM5 10h14M9 3v4M15 3v4'],['budgets','Budgets','M12 3a9 9 0 1 0 9 9h-9z M15 3.500a9 9 0 0 1 5.500 5.500h-5.500z'],['objectifs','Épargne','M5 12a7 6 0 0 1 14 0v3l-2 1v3h-3v-2h-4v2H7v-3l-2-2zM10 8h4'],['statistiques','Statistiques','M5 20V11M12 20V4M19 20v-6'],['comptes','Comptes','M3 7h18v12H3zM3 11h18'],['parametres','Paramètres','M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4']];
const route=()=>PAGES.some(p=>p[0]===location.hash.slice(1))?location.hash.slice(1):'dashboard';

function render(){
  const s=settings(),r=document.documentElement;
  if(s.theme==='auto')delete r.dataset.theme;else r.dataset.theme=s.theme;
  r.style.setProperty('--accent',s.accent);
  if(S.mode==='loading')return;
  const page=route(),f=document.activeElement?.id;
  const wiz=!settings().onboarded&&writable();
  $('.app').classList.toggle('shell-off',wiz);$('.fab').hidden=wiz;
  if(wiz){if(!$('#wizard'))renderWizard();return}
  $('#nav').innerHTML='<b><img src="icons/logo.png" alt="">My Little Finance</b>'+PAGES.map(([k,l,d])=>`<a href="#${k}" ${k===page?'aria-current="page"':''}><svg viewBox="0 0 24 24"><path d="${d}"/></svg><span>${l}</span></a>`).join('');
  const banner=S.error?S.error:S.mode==='local'?(window.claude?'Mode aperçu : les données restent seulement dans ce navigateur.':'Tes données restent sur cet appareil : pense à faire une sauvegarde (Paramètres).'):S.mode==='offline'?'Base de données injoignable. La saisie est bloquée pour protéger tes données : recharge la page.':'';
  $('#main').innerHTML=(banner?`<div class="banner">${esc(banner)}</div>`:'')+`<div class="${render.last===page?'':'view'}">${VIEWS[page]()}</div>`;
  if(render.last!==page)window.scrollTo(0,0);
  render.last=page;
  if(f&&!$('#modal').firstChild)document.getElementById(f)?.focus({preventScroll:true});
}
const monthNav=()=>`<div class="row"><button data-act="month" data-v="-1" aria-label="Mois précédent">‹</button>
 <select id="selM" class="auto" data-change="pickMonth" aria-label="Mois">${MOIS.map((m,i)=>`<option value="${i+1}" ${i+1===+ui.ym.slice(5)?'selected':''}>${m}</option>`).join('')}</select>
 <select id="selY" class="auto" data-change="pickMonth" aria-label="Année">${[0,1,2,3,4,5,6,7,8].map(i=>`<option ${2026+i===+ui.ym.slice(0,4)?'selected':''}>${2026+i}</option>`).join('')}</select>
 <button data-act="month" data-v="1" aria-label="Mois suivant">›</button></div>`;
const head=(title,extra=monthNav())=>{const n=notifications().length;return `<header class="top"><h1>${title}</h1><div class="row">${extra}<button data-act="center" aria-label="Notifications">🔔${n?' '+n:''}</button></div></header>`};
ACT.month=d=>{const n=addMonths(ui.ym,+d.v);if(n>=MIN.slice(0,7))ui.ym=n;render()};
CHANGE.pickMonth=()=>{ui.ym=$('#selY').value+'-'+pad($('#selM').value);render()};
const empty=(text,mood)=>`<div class="empty">${mood?teckel(mood,130):''}<div>${text}</div></div>`;
const progress=(v,max,cls=state(v,max))=>`<div class="bar"><i class="${cls}" style="width:${Math.min(100,max?v/max*100:0)}%"></i></div>`;

/* ---------- ligne de transaction ---------- */
const accName=id=>get('accounts').find(a=>a.id===id)?.name||'—';
const catOf=t=>t.type==='virement'?{icon:'🔄',name:'Virement interne'}:t.type==='epargne'?{icon:'🐖',name:t.withdraw?'Retrait d’épargne':'Versement épargne'}:cat(t.cat);
const flowText=t=>t.withdraw?accName(t.toAccount)+' → '+accName(t.account):accName(t.account)+' → '+accName(t.toAccount);
const SL={paye:'payé',prevu:'prévu',annule:'annulé'};
function txRow(t,actions){
  const c=catOf(t),st=statusOf(t),sign=t.type==='depense'?'−':t.type==='revenu'?'+':'';
  const info=[fdate(t.date),c.name,t.sub,t.toAccount?flowText(t):t.method,st==='paye'?'':SL[st]].filter(Boolean).map(esc).join(' · ');
  const ref=t.planned?`data-rec="${esc(t.recId)}" data-occ="${t.occ}"`:`data-id="${esc(t.id)}"`;
  const confirm=st==='prevu'?`<button class="mini" data-act="${t.planned?'confirm':'pay'}" ${ref}>${t.type==='revenu'?'Reçu':'Payé'}</button> `:'';
  return `<div class="item ${st==='annule'?'cancel':''}"><span class="ico">${esc(c.icon)}</span><div class="grow"><strong>${esc(t.name)}</strong><div class="muted">${info}</div></div>
  <div style="text-align:right"><div class="amt ${t.type==='revenu'?'ok':''}">${sign}${eur(t.amount)}</div>${confirm}${t.planned?(actions?`<button class="mini" data-act="skip" ${ref}>Ignorer</button>`:''):`<button class="mini" data-act="viewTx" ${ref}>Détails</button>`}</div></div>`;
}

/* ---------- graphiques ---------- */
function bars(labels,series){ /* series: [{name,color,values}] */
  const W=360,H=200,max=Math.max(1,...series.flatMap(s=>s.values.map(Math.abs))),g=(W-20)/labels.length,w=Math.min(22,g/(series.length+1)),every=Math.ceil(labels.length/7);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Graphique">
  <text x="4" y="11">max ${eur(max)}</text><line x1="0" x2="${W}" y1="175" y2="175" stroke="var(--line)"/>
  ${labels.map((l,i)=>{const x=10+g*i+(g-w*series.length)/2;return series.map((s,j)=>{const v=s.values[i],h=Math.abs(v)/max*155;return `<rect x="${x+j*w}" y="${175-h}" width="${w-2}" height="${h}" rx="4" fill="${v<0?'var(--over)':s.color}" data-tip="${esc(l+' · '+s.name+' : '+eur(v))}"><title>${esc(l+' · '+s.name+' : '+eur(v))}</title></rect>`}).join('')+(i%every?'':`<text x="${10+g*i+g/2}" y="192" text-anchor="middle">${esc(l)}</text>`)}).join('')}</svg>
  <div class="row muted" style="justify-content:center">${series.map(s=>`<span><span style="color:${s.color}">●</span> ${esc(s.name)}</span>`).join('')}</div><div class="tip" aria-live="polite"></div>`;
}
const groupRows=items=>[...items].sort((a,b)=>b.date.localeCompare(a.date)).map(t=>txRow(t)).join('');
const signed=v=>v<0?'+'+eur(-v):eur(v);
function envelopes(list){
  const groups=catGroups(list);if(!groups.length)return empty('Aucune dépense ce mois-ci.','dodo');
  const total=sum(groups,g=>Math.max(0,g[1].total));
  return `<div class="envs">${groups.map(([id,g])=>{const c=cat(id);return `<details class="env" style="--c:${esc(c.color)}"><summary><span class="seal">${esc(c.icon)}</span><strong>${esc(c.name)}</strong><b>${signed(g.total)}</b><small>${g.total>0?Math.round(g.total/total*100)+' %':'remboursé'}</small></summary><div class="list">${groupRows(g.items)}</div></details>`}).join('')}</div>`;
}
function groupedList(list,none){
  if(!list.length)return empty(none,'salut');
  const block=(icon,name,amount,items)=>`<div class="group"><div class="ghead"><span>${esc(icon)} ${esc(name)}</span><b>${amount}</b></div>${groupRows(items)}</div>`;
  const rev=list.filter(t=>t.type==='revenu'&&!isRefund(t)),other=list.filter(t=>t.type!=='revenu'&&t.type!=='depense');
  return catGroups(list).map(([id,g])=>block(cat(id).icon,cat(id).name,signed(g.total),g.items)).join('')
    +(rev.length?block('💼','Revenus','+'+eur(sum(rev)),rev):'')+(other.length?block('🔄','Épargne et virements','',other):'');
}

/* ---------- dashboard ---------- */
const HELLO=['Bonne année ! On démarre en douceur.','Février, petit mois, grandes résolutions.','Le printemps arrive, les comptes fleurissent.','Avril : ne te découvre pas d’un fil, ni d’un euro.','Joli mois de mai !','Juin, on pense aux vacances.','Bel été !','Août au soleil, budget à l’ombre.','Douce rentrée.','Octobre tout doux.','Novembre, on se met au chaud.','Décembre, le mois des cadeaux.'];
VIEWS.dashboard=()=>{
  const m=month(ui.ym),p=month(addMonths(ui.ym,-1)),b=budget(ui.ym,m),now=today(),alerts=unusual(ui.ym),name=settings().name;
  const delta=(d,goodUp)=>`<span class="${!d?'':(d>0)===goodUp?'ok':'over'}">${d>0?'▲':d<0?'▼':'='} ${eur(Math.abs(d))}</span>`;
  const good=b.total&&b.used<=b.total&&m.real.length;
  const mood=b.total&&b.used>b.total?'calcul':good?'dodo':'coin';
  const kv=(l,v,cls='')=>`<div class="kv"><span class="muted">${l}</span><b class="${cls}">${v}</b></div>`;
  const last=paidTx().concat(allTx()).map(t=>t.updated).filter(Boolean).sort().at(-1);
  const months=[5,4,3,2,1,0].map(i=>addMonths(ui.ym,-i)).filter(x=>x>=START.slice(0,7)||monthTx(x).length),data=months.map(x=>month(x));
  const bills=[...allTx().filter(t=>statusOf(t)==='prevu'),...pending(MIN,addDays(now,45))].filter(t=>t.type==='depense'&&t.date<=addDays(now,45)).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,5);
  const top=b.lines.filter(l=>l.on&&l.limit).sort((x,y)=>y.spent/y.limit-x.spent/x.limit).slice(0,4);
  const goals=get('goals').filter(g=>goalSaved(g)<g.target);
  if(isHistory(m.start))return historyView(m,p,data);
  return head((name?'Coucou '+esc(name)+', ':'')+'ton mois de '+monthName(ui.ym))+`<div class="grid">
  <section class="card hero"><div><div>${HELLO[+ui.ym.slice(5)-1]}</div><div class="muted">Solde réel de tous les comptes au ${fdate(m.at<MIN?MIN:m.at)}</div><div class="big">${eur(m.total)}</div>
   <div class="muted">${delta(m.total-m.prevTotal,true)} depuis la fin du mois précédent · dont épargne ${eur(m.epargne)}</div>
   <div class="muted">${last?'Dernière mise à jour le '+new Date(last).toLocaleDateString('fr-FR'):'Aucune opération saisie'}</div>
   ${good?'<div class="ok"><b>Bravo, tu respectes ton budget !</b></div>':''}<button data-act="simulate" style="margin-top:8px">Simuler un achat</button></div>${teckel(mood,190)}</section>
  <section class="card s4"><h2>Revenus</h2><div class="big ok" style="font-size:1.6rem">${eur(m.rev+m.planRev)}</div><div class="muted">total du mois</div>${kv('Reçus',eur(m.rev))}${kv('Encore attendus',eur(m.planRev))}</section>
  <section class="card s4"><h2>Dépenses</h2><div class="big" style="font-size:1.6rem">${eur(m.dep)}</div><div class="muted">payées ce mois</div>${kv('Transactions du mois',m.real.length)}${kv('Vs mois précédent',p.real.length?delta(m.dep-p.dep,false):'—')}</section>
  <section class="card s4"><h2>Reste à vivre</h2><div class="big" style="font-size:1.6rem">${eur(m.courant)}</div><div class="muted">disponible réel, hors épargne</div>${m.forecast==null?'<p class="muted">Mois terminé.</p>':kv('Dépenses encore prévues','− '+eur(m.planDep))+kv('Réservé aux objectifs','− '+eur(m.reserved))+kv('Estimation fin de mois',eur(m.free),m.free<0?'over':'ok')+'<div class="muted">Prévisionnel : revenus attendus et retards inclus.</div>'}</section>
  <section class="card s6"><h2>Résumé du mois</h2>${summary(ui.ym).map(x=>`<div>${esc(x)}</div>`).join('')}${alerts.map(a=>`<div class="near">⚠ ${esc(a.text)}</div>`).join('')}</section>
  <section class="card s6"><h2>Budgets les plus consommés</h2>${b.total?kv(`Budget du mois : ${b.pct} %`,`${eur(b.used)} / ${eur(b.total)}`,state(b.used,b.total))+progress(b.used,b.total):''}${top.map(l=>kv(esc(l.c.icon)+' '+esc(l.c.name),`${eur(l.spent)} / ${eur(l.limit)}`,state(l.spent,l.limit))+progress(l.spent,l.limit)).join('')}${b.total||top.length?'':'<p class="muted">Aucun budget défini.</p><a href="#budgets">Définir un budget</a>'}</section>
  <section class="card s6"><h2>Revenus et dépenses</h2>${bars(data.map(d=>monthName(d.ym).slice(0,4)+'.'),[{name:'Revenus',color:'#8dbb9c',values:data.map(d=>d.rev)},{name:'Dépenses',color:'var(--accent)',values:data.map(d=>d.dep)}])}</section>
  <section class="card s6"><h2>Mes enveloppes</h2>${envelopes(m.real)}</section>
  <section class="card s6"><h2>Opérations du mois</h2><div class="list">${groupedList(m.real,'Rien pour l’instant. Ajoute ta première transaction.')}</div></section>
  <section class="card s6"><h2>Factures à venir</h2><div class="list">${bills.map(t=>txRow(t)).join('')||empty('Aucune facture prévue.','calendrier')}</div></section>
  <section class="card"><h2>Objectifs en cours</h2>${goals.map(g=>kv(esc(g.icon)+' '+esc(g.name),`${eur(goalSaved(g))} / ${eur(g.target)}`)+progress(goalSaved(g),g.target,'ok')).join('')||'<a href="#objectifs">Créer un objectif</a>'}</section></div>`;
};
/* mois de 2026 : dépenses et revenus seulement, pas de soldes */
function historyView(m,p,data){
  const year=paidTx().filter(t=>isHistory(t.date)),of=k=>sum(year.filter(t=>t.type===k))-refunds(year);
  return head('Historique : '+monthName(m.ym)+' 2026')+`<div class="grid">
  <section class="card hero"><div><div class="muted">Dépenses de ${monthName(m.ym)} 2026</div><div class="big">${eur(m.dep)}</div>
   <div class="muted">Sur toute l’année 2026 : ${eur(of('depense'))} de dépenses · ${eur(of('revenu'))} de revenus</div>
   <div class="muted">Ces opérations ne changent pas tes soldes, qui commencent au 01/01/2027.</div>
   <div class="row" style="margin-top:10px"><button class="primary" data-act="addTx">Ajouter une dépense de ${monthName(m.ym)}</button><button data-act="goStart">Revenir à 2027</button></div></div>${teckel('calendrier',170)}</section>
  <section class="card s6"><h2>Revenus et dépenses</h2>${bars(data.map(d=>monthName(d.ym).slice(0,4)+'.'),[{name:'Revenus',color:'#8dbb9c',values:data.map(d=>d.rev)},{name:'Dépenses',color:'var(--accent)',values:data.map(d=>d.dep)}])}</section>
  <section class="card s6"><h2>Mes enveloppes</h2>${envelopes(m.real)}</section>
  <section class="card"><h2>Opérations du mois</h2><div class="list">${groupedList(m.real,'Rien pour ce mois. Ajoute une dépense.')}</div></section></div>`;
}
ACT.goStart=()=>{ui.ym=today().slice(0,7);render()};
ACT.dismiss=d=>{const s=settings();put('settings',{...s,dismissed:[...s.dismissed,d.id].slice(-300)});render();if($('#modal').firstChild)ACT.center()};

/* ---------- fenêtre ---------- */
function modal(title,body,onSubmit,extra=''){
  $('#modal').innerHTML=`<div class="overlay"><form class="modal" novalidate role="dialog" aria-label="${esc(title)}"><h2>${esc(title)}</h2>${body}<div class="err" role="alert"></div>
  <div class="row" style="margin-top:14px;justify-content:flex-end">${extra}<button type="button" data-act="close">Annuler</button>${onSubmit?'<button class="primary" type="submit">Enregistrer</button>':''}</div></form></div>`;
  const f=$('#modal form');
  f.onsubmit=e=>{e.preventDefault();try{const msg=onSubmit(Object.fromEntries(new FormData(f)),f);if(msg)f.querySelector('.err').textContent=msg;else{closeModal();render()}}catch(err){f.querySelector('.err').textContent=err.message}};
  f.querySelector('input,select')?.focus();
  return f;
}
const closeModal=()=>$('#modal').innerHTML='';
ACT.close=closeModal;
/* suppression en deux clics (les boîtes confirm() sont bloquées) */
const armed=el=>{if(el.dataset.armed)return true;el.dataset.armed=1;el.textContent='Confirmer ?';return false};
const opts=(list,sel)=>list.map(([v,l])=>`<option value="${esc(v)}" ${v===sel?'selected':''}>${esc(l)}</option>`).join('');
const field=(label,name,value='',attrs='',full)=>`<label class="${full?'full':''}">${label}<input name="${name}" id="f_${name}" value="${esc(value)}" ${attrs}></label>`;
const select=(label,name,list,sel,attrs='')=>`<label>${label}<select name="${name}" id="f_${name}" ${attrs}>${opts(list,sel)}</select></label>`;
function toast(text,mood='coin'){
  document.querySelector('.toast')?.remove();
  const d=document.createElement('div');d.className='toast';d.setAttribute('role','status');d.innerHTML=teckel(mood,80)+`<b>${esc(text)}</b>`;
  document.body.append(d);setTimeout(()=>d.remove(),2600);
}
function confetti(){for(let i=0;i<70;i++){const s=document.createElement('span');s.className='confetti';s.style.cssText=`left:${Math.random()*100}vw;background:${['#e9bcc3','#a9556b','#f2c45a','#8fb8a8'][i%4]};animation-delay:${Math.random()*.6}s`;document.body.append(s);setTimeout(()=>s.remove(),3500)}}

/* ---------- formulaire de transaction ---------- */
const realToday=()=>iso(new Date());
const defaultDate=()=>!isHistory(ui.ym+'-01')?today():realToday().startsWith(ui.ym)?realToday():ui.ym+'-01';
function txForm(init={},opts2={}){
  if(!writable())return toast('Base de données non disponible','calcul');
  const editing=!!init.id;
  const t={type:'depense',name:'',date:defaultDate(),method:settings().methods[0],account:get('accounts')[0]?.id,...init};
  const accounts=get('accounts').map(a=>[a.id,a.name]);
  const savings=get('accounts').filter(a=>a.type==='epargne').map(a=>[a.id,a.name]);
  let dupOk='',f;
  const body=`<div class="form">
   ${select('Type','type',[['depense','Dépense'],['revenu','Revenu'],['virement','Virement entre comptes'],['epargne','Épargne']],t.type)}
   ${field('Montant (€)','amount',t.amount?num(t.amount):'','inputmode="decimal" placeholder="0,00" autocomplete="off"')}
   ${field('Nom','name',t.name,'maxlength="80"',true)}
   ${field('Date','date',t.date,`type="date" min="${MIN}" max="2060-12-31"`)}
   ${select('Catégorie','cat',[],'')}
   <label>Sous-catégorie<input name="sub" id="f_sub" list="subs" value="${esc(t.sub)}" maxlength="40"><datalist id="subs"></datalist></label>
   ${select('Moyen de paiement','method',settings().methods.map(x=>[x,x]),t.method)}
   ${select('Compte','account',accounts,t.account)}
   ${select('Vers le compte','toAccount',t.type==='epargne'?savings:accounts,t.toAccount)}
   ${select('Sens','withdraw',[['','Je mets de côté'],['1','Je reprends de l’épargne']],t.withdraw?'1':'')}
   ${select('Objectif','goal',[['','Aucun'],...get('goals').map(g=>[g.id,g.name])],t.goal||'')}
   ${editing||opts2.confirm?'':select('Répétition','freq',[['','Ponctuelle'],...Object.entries(FREQ)],opts2.freq||'')}
   ${select('Statut','status',[['paye','Payé / reçu'],['prevu','Prévu'],['annule','Annulé']],t.status||statusOf(t))}
   ${editing||opts2.confirm?'':field('Fin de répétition (facultatif)','end','','type="date"')}
   <label class="full">Commentaire<textarea name="note" id="f_note" rows="2" maxlength="300">${esc(t.note)}</textarea></label></div>`;
  f=modal(editing?'Modifier la transaction':opts2.confirm?'Valider l’échéance':'Nouvelle transaction',body,v=>{
    const amount=parseAmount(v.amount),name=v.name.trim();
    if(amount==null||amount<=0)return'Indique un montant positif, par exemple 12,50.';
    if(!name)return'Donne un nom à la transaction.';
    if(!validDate(v.date)||v.date<MIN)return'La date doit être le 01/01/2026 ou après.';
    const x={id:t.id||uid(),type:v.type,status:v.status,created:t.created,name,amount,date:v.date,note:v.note.trim(),account:v.account,recId:t.recId,occ:t.occ};
    if(v.type==='depense'||v.type==='revenu')Object.assign(x,{cat:v.cat,sub:v.sub.trim(),method:v.method});
    else{
      if(!v.toAccount)return'Crée d’abord un compte d’épargne dans Comptes.';
      if(v.toAccount===v.account)return'Choisis deux comptes différents.';
      x.toAccount=v.toAccount;
      if(v.type==='epargne'){x.goal=v.goal;x.withdraw=v.withdraw==='1'}
    }
    if(isHistory(x.date)){
      if(x.status==='prevu')return'En 2026, choisis « Payé / reçu » ou « Annulé ».';
      if(v.freq)return'La répétition commence à partir de 2027.';
      x.goal&&=''; /* les objectifs partent de leur montant de départ */
    }
    if(x.status==='paye'&&x.date>today())return'Une opération future ne peut pas être « payée » : choisis « Prévu ».';
    const dup=findDuplicate(x),key=[x.date,x.amount,norm(x.name),x.type].join('|');
    if(dup&&dupOk!==key){dupOk=key;return'Une transaction identique existe déjà ('+fdate(dup.date)+'). Appuie encore sur Enregistrer pour l’ajouter quand même.'}
    const goal=x.goal&&get('goals').find(g=>g.id===x.goal),before=goal?goalSaved(goal):0;
    if(v.freq){
      if(v.end&&v.end<x.date)return'La fin de répétition doit suivre la date.';
      const rec={id:uid(),freq:v.freq,start:x.date,end:v.end||null,active:true,tpl:{...x,id:undefined,date:undefined,recId:undefined,occ:undefined,note:x.note}};
      put('recurring',[...get('recurring'),JSON.parse(JSON.stringify(rec))]);
      /* l'échéance n'est enregistrée que si son statut le dit ; sinon elle reste prévue */
      if(x.status==='paye'){x.recId=rec.id;x.occ=x.date;saveTx(x)}
    }else saveTx(x);
    if(goal&&before<goal.target&&goalSaved(goal)>=goal.target){confetti();toast('Objectif « '+goal.name+' » atteint !','fete')}
    else toast(editing?'Transaction mise à jour':x.type==='revenu'?'Revenu ajouté':x.type==='epargne'?'Dans la tirelire !':'C’est noté !',x.type==='epargne'?'tirelire':'coin');
  },editing?`<button type="button" data-act="delTx" data-id="${esc(t.id)}">Supprimer</button>`:'');
  const hint=document.createElement('p');hint.className='muted';hint.textContent='Historique 2026 : cette opération ne change pas tes soldes de 2027.';
  f.querySelector('.form').after(hint);
  const sync=()=>{
    const type=f.type.value,flow=type==='virement'||type==='epargne';
    const show=(n,on)=>{const el=f.elements[n];if(el)el.closest('label').hidden=!on};
    show('cat',!flow);show('sub',!flow);show('method',!flow);show('toAccount',flow);show('withdraw',type==='epargne');const d=f.date.value,past=d>=MIN&&d<START;if(past&&f.elements.freq)f.freq.value='';
    show('goal',type==='epargne'&&!past);show('freq',!past);show('end',!!f.elements.freq?.value);hint.hidden=!past;
    const sel=f.cat.value||t.cat||'';
    f.cat.innerHTML=opts(get('categories').filter(c=>(c.kind==='revenu')===(type==='revenu')&&(!c.archived||c.id===t.cat)).sort((a,b)=>!!b.fav-!!a.fav).map(c=>[c.id,(c.fav?'★ ':'')+c.icon+' '+c.name]),sel);
    f.toAccount.innerHTML=opts(type==='epargne'?savings:accounts,f.toAccount.value||t.toAccount);
    if(type==='virement'&&f.toAccount.value===f.account.value)f.toAccount.value=accounts.find(a=>a[0]!==f.account.value)?.[0]||'';
    subs();
  };
  const subs=()=>f.querySelector('#subs').innerHTML=(cat(f.cat.value).subs||[]).map(s=>`<option value="${esc(s)}">`).join('');
  f.type.onchange=sync;f.cat.onchange=subs;if(f.elements.freq)f.elements.freq.onchange=sync;
  f.date.onchange=()=>{if(f.status.value!=='annule')f.status.value=f.date.value>today()?'prevu':'paye';sync()};sync();
}
const txById=id=>allTx().find(t=>t.id===id);
ACT.addTx=()=>txForm(route()==='calendrier'&&ui.day?{date:ui.day}:{});
ACT.editTx=d=>txForm(txById(d.id));
ACT.dupTx=d=>{const{id,recId,occ,created,...t}=txById(d.id);txForm({...t,date:defaultDate(),status:'paye'})};
ACT.pay=d=>{const t=txById(d.id);txForm({...t,status:'paye',date:t.date>today()?today():t.date},{confirm:true})};
ACT.viewTx=d=>{
  const t=txById(d.id),c=catOf(t),line=(l,v)=>v?`<div class="kv"><span class="muted">${l}</span><b style="white-space:normal;text-align:right">${esc(v)}</b></div>`:'';
  modal(t.name,line('Montant',eur(t.amount))+line('Date',fdate(t.date))+line('Statut',SL[statusOf(t)])+line('Catégorie',c.name)+line('Sous-catégorie',t.sub)+line(t.toAccount?'Comptes':'Compte',t.toAccount?flowText(t):accName(t.account))+line('Moyen de paiement',t.method)+line('Objectif',get('goals').find(g=>g.id===t.goal)?.name)+line('Note',t.note)+line('Récurrente',t.recId?'oui':'')+line('Créée le',t.created&&new Date(t.created).toLocaleDateString('fr-FR')),null,
   `<button type="button" data-act="delTx" data-id="${esc(t.id)}">Supprimer</button><button type="button" data-act="dupTx" data-id="${esc(t.id)}">Dupliquer</button><button type="button" class="primary" data-act="editTx" data-id="${esc(t.id)}">Modifier</button>`);
};
ACT.delTx=(d,el)=>{if(!armed(el))return;const t=txById(d.id);
  /* une échéance supprimée ne doit pas revenir comme « à confirmer » */
  if(t.recId)put('recurring',get('recurring').map(r=>r.id===t.recId?{...r,skipped:[...(r.skipped||[]),t.occ]}:r));
  removeTx(t);closeModal();render();toast('Transaction supprimée','salut')};
ACT.confirm=d=>{const p=pending(d.occ,d.occ).find(p=>p.recId===d.rec);if(p){const{planned,...t}=p;txForm({...t,status:'paye',date:t.date>today()?today():t.date},{confirm:true})}};
ACT.skip=(d,el)=>{if(!armed(el))return;put('recurring',get('recurring').map(r=>r.id===d.rec?{...r,skipped:[...(r.skipped||[]),d.occ]}:r));render()};

/* ---------- page transactions ---------- */
function filtered(){
  const f=ui.f,min=parseAmount(f.min),max=parseAmount(f.max),any=Object.values(f).some(Boolean);
  return (any?allTx():monthTx(ui.ym)).filter(t=>(!f.q||norm([t.name,t.note,t.sub,cat(t.cat).name].join(' ')).includes(norm(f.q)))&&(!f.type||t.type===f.type)&&(!f.status||statusOf(t)===f.status)&&(!f.cat||t.cat===f.cat)&&(!f.method||t.method===f.method)&&(!f.from||t.date>=f.from)&&(!f.to||t.date<=f.to)&&(min==null||t.amount>=min)&&(max==null||t.amount<=max)).sort({recent:(a,b)=>b.date.localeCompare(a.date),old:(a,b)=>a.date.localeCompare(b.date),high:(a,b)=>b.amount-a.amount,low:(a,b)=>a.amount-b.amount,name:(a,b)=>a.name.localeCompare(b.name,'fr')}[ui.sort]);
}
const txList=()=>{const l=filtered(),shown=l.slice(0,200);return `<div class="muted">${l.length} résultat(s)${Object.values(ui.f).some(Boolean)?' sur tout l’historique':' en '+monthName(ui.ym)}${l.length>200?' (200 affichés, affine les filtres)':''}</div><div class="list">${shown.map(t=>txRow(t,true)).join('')||empty('Aucune transaction trouvée.','calcul')}</div>`};
VIEWS.transactions=()=>{
  const f=ui.f,tabs=`<div class="row" style="margin-bottom:12px">${[['all','Historique'],['rev','Revenus'],['rec','Récurrences']].map(([k,l])=>`<button class="${ui.tab===k?'on':''}" data-act="tab" data-v="${k}">${l}</button>`).join('')}</div>`;
  let body;
  if(ui.tab==='rev'){
    const m=month(ui.ym),got=m.real.filter(t=>t.type==='revenu'),exp=m.future.filter(t=>t.type==='revenu');
    body=`<div class="grid"><section class="card s6"><h2>Reçus : ${eur(m.rev)}</h2><div class="list">${got.map(t=>txRow(t,true)).join('')||'<p class="muted">Aucun revenu reçu ce mois.</p>'}</div></section>
    <section class="card s6"><h2>Prévus : ${eur(m.planRev)}</h2><div class="list">${exp.map(t=>txRow(t,true)).join('')||'<p class="muted">Aucun revenu attendu.</p>'}</div><button data-act="newRev">Programmer un revenu mensuel</button></section></div>`;
  }else if(ui.tab==='rec'){
    body=`<section class="card"><h2>Paiements et revenus récurrents</h2><div class="list">${get('recurring').map(r=>`<div class="item"><div class="grow"><strong>${esc(r.tpl.name)}</strong><div class="muted">${FREQ[r.freq]} depuis le ${fdate(r.start)}${r.end?' · fin le '+fdate(r.end):''}${r.active===false?' · désactivée':''}</div></div><span class="amt">${eur(r.tpl.amount)}</span><button class="mini" data-act="editRec" data-id="${esc(r.id)}">Modifier</button></div>`).join('')||empty('Aucune récurrence.','dodo')}</div></section>`;
  }else{
    body=`<section class="card"><div class="form" style="grid-template-columns:repeat(auto-fit,minmax(140px,1fr));margin-bottom:12px">
    <label>Recherche<input id="q" data-filter="q" value="${esc(f.q)}" placeholder="Nom, note…"></label>
    <label>Type<select id="ft" data-filter="type">${opts([['','Tous'],['depense','Dépenses'],['revenu','Revenus'],['virement','Virements'],['epargne','Épargne']],f.type)}</select></label>
    <label>Statut<select id="fs" data-filter="status">${opts([['','Tous'],['paye','Payé / reçu'],['prevu','Prévu'],['annule','Annulé']],f.status)}</select></label>
    <label>Trier<select id="so" data-change="sort">${opts([['recent','Plus récentes'],['old','Plus anciennes'],['high','Montant décroissant'],['low','Montant croissant'],['name','Nom']],ui.sort)}</select></label>
    <label>Catégorie<select id="fc" data-filter="cat">${opts([['','Toutes'],...get('categories').map(c=>[c.id,c.name])],f.cat)}</select></label>
    <label>Paiement<select id="fm" data-filter="method">${opts([['','Tous'],...settings().methods.map(x=>[x,x])],f.method)}</select></label>
    <label>Du<input type="date" id="fd" data-filter="from" value="${f.from}"></label><label>Au<input type="date" id="fa" data-filter="to" value="${f.to}"></label>
    <label>Montant min<input id="fmin" inputmode="decimal" data-filter="min" value="${esc(f.min)}"></label><label>Montant max<input id="fmax" inputmode="decimal" data-filter="max" value="${esc(f.max)}"></label>
    </div><div class="row"><button class="mini" data-act="resetF">Effacer les filtres</button><button class="mini" data-act="expF" data-v="csv">CSV</button><button class="mini" data-act="expF" data-v="xlsx">Excel</button><button class="mini" data-act="expF" data-v="pdf">PDF</button><span class="muted">exporte la liste affichée</span></div><div id="txlist">${txList()}</div></section>`;
  }
  return head('Transactions')+tabs+body;
};
ACT.tab=d=>{ui.tab=d.v;render()};
ACT.resetF=()=>{for(const k in ui.f)ui.f[k]='';render()};
CHANGE.sort=(d,el)=>{ui.sort=el.value;render()};
ACT.newRev=()=>txForm({type:'revenu',name:'Salaire',cat:'salaire',method:'Virement'},{freq:'mensuel'});
ACT.editRec=d=>{
  const r=get('recurring').find(x=>x.id===d.id),t=r.tpl,flow=t.type==='virement'||t.type==='epargne';
  modal('Modifier la récurrence',`<div class="form">${field('Nom','name',t.name)}${field('Montant (€)','amount',num(t.amount),'inputmode="decimal"')}${select('Fréquence','freq',Object.entries(FREQ),r.freq)}${field('Date de début','start',r.start,`type="date" min="${START}"`)}${field('Date de fin (facultative)','end',r.end||'','type="date"')}${flow?'':select('Catégorie','cat',get('categories').filter(c=>(c.kind==='revenu')===(t.type==='revenu')).map(c=>[c.id,c.name]),t.cat)}${select('Compte','account',get('accounts').map(a=>[a.id,a.name]),t.account)}<label style="flex-direction:row;align-items:center"><input type="checkbox" name="active" ${r.active!==false?'checked':''}>Active</label></div><p class="muted">Les transactions déjà validées ne changent pas. Changer la date de début recalcule les échéances.</p>`,v=>{
    const amount=parseAmount(v.amount);if(!(amount>0)||!v.name.trim())return'Nom et montant positif obligatoires.';
    if(!validDate(v.start)||v.start<START||(v.end&&v.end<v.start))return'Vérifie les dates.';
    put('recurring',get('recurring').map(x=>x.id===r.id?{...x,freq:v.freq,start:v.start,end:v.end||null,active:!!v.active,tpl:{...x.tpl,name:v.name.trim(),amount,account:v.account,...(flow?{}:{cat:v.cat})}}:x));
  },`<button type="button" data-act="delRec" data-id="${esc(r.id)}">Supprimer</button>`);
};
ACT.delRec=(d,el)=>{if(!armed(el))return;put('recurring',get('recurring').filter(x=>x.id!==d.id));closeModal();render()};

/* ---------- démarrage ---------- */
function start(){
  const safe=fn=>{try{fn()}catch(e){toast(e.message,'calcul')}};
  document.addEventListener('click',e=>{
    const el=e.target.closest('[data-act]');if(el){safe(()=>ACT[el.dataset.act](el.dataset,el));return}
    const tip=e.target.closest('[data-tip]');if(tip){const box=tip.closest('.card')?.querySelector('.tip');if(box)box.textContent=tip.dataset.tip}
  });
  document.addEventListener('change',e=>{const k=e.target.dataset.change;if(k)safe(()=>CHANGE[k](e.target.dataset,e.target))});
  document.addEventListener('input',e=>{const k=e.target.dataset.filter;if(k){ui.f[k]=e.target.value;$('#txlist').innerHTML=txList()}});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});
  addEventListener('hashchange',()=>{closeModal();render()});
  S.onchange=render;initStore();
}
