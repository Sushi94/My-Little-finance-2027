/* Initialisation au premier lancement, simulateur, centre de notifications. */
const wiz={step:0,d:null};
const STEPS=['Bienvenue','Tes comptes','Tes revenus habituels','Tes dépenses fixes','Tes objectifs d’épargne','Tes catégories favorites'];
function wizInit(){
  return{name:settings().name,
    accounts:get('accounts').map(a=>({id:a.id,name:a.name,type:a.type,initial:a.initial?num(a.initial):''})),
    inc:[{name:'Salaire',cat:'salaire',amount:'',day:''}],
    fix:get('categories').filter(c=>c.kind==='fixe'&&!c.archived).map(c=>({name:c.name,cat:c.id,amount:'',day:''})),
    goals:[{name:'',target:'',initial:'',deadline:''}],save:'',fav:get('categories').filter(c=>c.fav).map(c=>c.id)};
}
const inp=(path,value,ph,extra='')=>`<input data-w="${path}" value="${esc(value)}" placeholder="${ph}" aria-label="${ph}" ${extra}>`;
const money=(path,v,ph)=>inp(path,v,ph,'inputmode="decimal"');
const wrow=(...cells)=>`<div class="form" style="padding:8px 0;border-bottom:1px solid var(--line)">${cells.join('')}</div>`;
function renderWizard(){
  wiz.d??=wizInit();
  const d=wiz.d,s=wiz.step;
  const recur=(key,list)=>list.map((r,i)=>wrow(inp(`${key}.${i}.name`,r.name,'Nom'),money(`${key}.${i}.amount`,r.amount,'Montant par mois (€)'),inp(`${key}.${i}.day`,r.day,'Jour du mois (1 à 31)','inputmode="numeric"'))).join('')+`<button type="button" data-act="wizAdd" data-k="${key}">+ Ajouter une ligne</button>`;
  const body=[
    ()=>`<div style="text-align:center"><img src="icons/icon-512.png" alt="My Little Finance" style="width:200px;border-radius:44px"></div><p>Quelques questions pour partir de tes vrais chiffres. Rien n’est inventé : un champ laissé vide reste vide, et tout reste modifiable ensuite.</p><label>Ton prénom (facultatif)${inp('name',d.name,'Prénom','maxlength="30"')}</label>`,
    ()=>`<p>Indique le solde de chaque compte <b>au 1er juillet 2026</b>. Vide = 0 €.</p>${d.accounts.map((a,i)=>wrow(inp(`accounts.${i}.name`,a.name,'Nom du compte'),`<select data-w="accounts.${i}.type" aria-label="Type">${opts(Object.entries(TYPES).map(([k,v])=>[k,v[0]]),a.type)}</select>`,money(`accounts.${i}.initial`,a.initial,'Solde de départ (€)'))).join('')}<button type="button" data-act="wizAdd" data-k="accounts">+ Ajouter un compte</button>`,
    ()=>`<p>Salaire et autres revenus réguliers. Ils seront <b>attendus</b> chaque mois, et comptés seulement quand tu confirmes les avoir reçus.</p>${recur('inc',d.inc)}`,
    ()=>`<p>Loyer, abonnements… Remplis seulement ce qui te concerne. Chaque échéance restera <b>prévue</b> jusqu’à ce que tu la confirmes.</p>${recur('fix',d.fix)}`,
    ()=>`<label>Objectif d’épargne par mois (€, facultatif)${money('save',d.save,'0,00')}</label>${d.goals.map((g,i)=>wrow(inp(`goals.${i}.name`,g.name,'Nom (ex. Vacances)'),money(`goals.${i}.target`,g.target,'Montant cible (€)'),money(`goals.${i}.initial`,g.initial,'Déjà économisé (€)'),inp(`goals.${i}.deadline`,g.deadline,'Date limite','type="date"'))).join('')}<button type="button" data-act="wizAdd" data-k="goals">+ Ajouter un objectif</button>`,
    ()=>`<p>Tes favorites apparaîtront en premier à la saisie.</p><div class="row">${get('categories').filter(c=>!c.archived).map(c=>`<button type="button" class="${d.fav.includes(c.id)?'on':''}" data-act="wizFav" data-id="${esc(c.id)}" aria-pressed="${d.fav.includes(c.id)}">${esc(c.icon)} ${esc(c.name)}</button>`).join('')}</div>`
  ][s]();
  $('#main').innerHTML=`<div id="wizard" class="card"><div class="muted">Étape ${s+1} sur ${STEPS.length}</div><h1 style="margin-bottom:12px">${STEPS[s]}</h1>${body}<div class="err" role="alert"></div>
  <div class="row" style="justify-content:space-between;margin-top:18px">${s?'<button data-act="wizPrev">Retour</button>':'<button data-act="wizSkip">Passer</button>'}<button class="primary" data-act="wizNext">${s===STEPS.length-1?'Terminer':'Continuer'}</button></div></div>`;
  $('#wizard').oninput=e=>{const k=e.target.dataset.w;if(!k)return;const parts=k.split('.'),last=parts.pop();parts.reduce((o,p)=>o[p],wiz.d)[last]=e.target.value};
}
function wizCheck(){
  const d=wiz.d,bad=v=>v.trim()&&parseAmount(v)==null,neg=v=>v.trim()&&!(parseAmount(v)>=0);
  if(wiz.step===1&&d.accounts.some(a=>bad(a.initial)||(a.initial.trim()&&!a.name.trim())))return'Vérifie les noms et les montants (ex. 1250,40).';
  if(wiz.step===2||wiz.step===3){const l=wiz.step===2?d.inc:d.fix;
    if(l.some(r=>r.amount.trim()&&(!(parseAmount(r.amount)>0)||!r.name.trim()||!/^([1-9]|[12]\d|3[01])$/.test(r.day.trim()))))return'Pour chaque montant, indique un nom et un jour entre 1 et 31.'}
  if(wiz.step===4&&(neg(d.save)||d.goals.some(g=>(g.name.trim()||g.target.trim())&&(!g.name.trim()||!(parseAmount(g.target)>0)||neg(g.initial)))))return'Chaque objectif demande un nom et un montant cible valide.';
  return'';
}
function wizFinish(){
  const d=wiz.d,val=v=>v.trim()?parseAmount(v):0,accounts=d.accounts.filter(a=>a.name.trim()).map(a=>({...get('accounts').find(x=>x.id===a.id),id:a.id||uid(),name:a.name.trim(),type:a.type,initial:val(a.initial)}));
  if(accounts.length)put('accounts',accounts);
  const main=(accounts.find(a=>a.type==='courant')||accounts[0]||get('accounts')[0]).id;
  const exists=(name,amount)=>get('recurring').some(r=>norm(r.tpl.name)===norm(name)&&r.tpl.amount===amount);
  const recs=[...d.inc.map(r=>({...r,type:'revenu'})),...d.fix.map(r=>({...r,type:'depense'}))].filter(r=>r.amount.trim()&&!exists(r.name,val(r.amount))).map((r,i)=>({id:uid()+i,freq:'mensuel',active:true,start:'2026-07-'+pad(+r.day),end:null,
    tpl:{type:r.type,name:r.name.trim(),amount:val(r.amount),cat:r.cat||(r.type==='revenu'?'salaire':''),account:main,method:r.type==='revenu'?'Virement':'Prélèvement',sub:'',note:''}}));
  if(recs.length)put('recurring',[...get('recurring'),...recs]);
  const goals=d.goals.filter(g=>g.name.trim()).map((g,i)=>({id:uid()+i,name:g.name.trim(),target:val(g.target),initial:val(g.initial),deadline:g.deadline,icon:'🎯',art:'bocal',desc:''}));
  if(goals.length)put('goals',[...get('goals'),...goals]);
  if(d.save.trim())put('b-'+today().slice(0,7),{...get('b-'+today().slice(0,7)),saveGoal:val(d.save)});
  put('categories',get('categories').map(c=>({...c,fav:d.fav.includes(c.id)})));
  put('settings',{...settings(),name:d.name.trim(),onboarded:true});
}
function wizClose(){$('#main').innerHTML='';wiz.d=null;wiz.step=0;location.hash='dashboard';render()}
ACT.wizNext=()=>{const err=wizCheck();if(err){$('#wizard .err').textContent=err;return}
  if(wiz.step<STEPS.length-1){wiz.step++;renderWizard();scrollTo(0,0)}else{wizFinish();wizClose();toast('Tout est prêt !','fete')}};
ACT.wizPrev=()=>{wiz.step--;renderWizard()};
ACT.wizSkip=()=>{put('settings',{...settings(),onboarded:true});wizClose()};
ACT.wizRestart=()=>{put('settings',{...settings(),onboarded:false});wiz.d=null;wiz.step=0;$('#main').innerHTML='';render()};
ACT.wizAdd=d=>{wiz.d[d.k].push(d.k==='accounts'?{name:'',type:'courant',initial:''}:d.k==='goals'?{name:'',target:'',initial:'',deadline:''}:{name:'',cat:d.k==='inc'?'complem':'',amount:'',day:''});renderWizard()};
ACT.wizFav=d=>{const f=wiz.d.fav,i=f.indexOf(d.id);i<0?f.push(d.id):f.splice(i,1);renderWizard()};

/* ---------- simulateur : n'écrit jamais rien ---------- */
ACT.simulate=()=>{
  const cats=get('categories').filter(c=>c.kind!=='revenu'&&!c.archived);
  const f=modal('Simuler un achat',`<div class="form">${field('Montant (€)','amount','','inputmode="decimal" placeholder="300"')}${select('Catégorie','cat',cats.map(c=>[c.id,c.icon+' '+c.name]),'shop')}</div><div id="sim" style="margin-top:12px"></div>`,null);
  const run=()=>{
    const a=parseAmount(f.amount.value),box=f.querySelector('#sim');
    if(!(a>0)){box.innerHTML='<p class="muted">Saisis un montant. Rien ne sera enregistré.</p>';return}
    const ym=today().slice(0,7),m=month(ym),b=budget(ym,m),l=b.lines.find(x=>x.c.id===f.cat.value);
    const row=(t,x,y)=>`<tr><td>${t}</td><td>${x==null?'—':eur(x)}</td><td class="${y<0?'over':''}">${y==null?'—':eur(y)}</td></tr>`;
    const left=b.total==null?null:b.total-b.used,inBudget=b.global!=null||(l?.on&&l.limit!=null);
    const catLeft=l?.on&&l.limit!=null?l.limit-l.spent:null;
    const goals=get('goals').filter(g=>goalSaved(g)<g.target),after=m.free-a;
    box.innerHTML=`<div class="scroll"><table><tr><th></th><th>Avant</th><th>Après</th></tr>${row('Solde total',m.total,m.total-a)}${row('Disponible hors épargne',m.courant,m.courant-a)}${row('Budget du mois restant',left,left==null?null:left-(inBudget?a:0))}${catLeft==null?'':row('Plafond catégorie restant',catLeft,catLeft-a)}${row('Estimation fin de mois',m.free,after)}</table></div>
    <p class="${after<0?'over':'muted'}">${after<0?`Il manquerait ${eur(-after)} : l’épargne prévue ou tes factures seraient touchées.`:'Ton épargne prévue et tes factures restent couvertes.'}</p>
    ${goals.length?`<p class="muted">${goals.map(g=>`Cet achat représente ${Math.round(a/(g.target-goalSaved(g))*100)} % de ce qu’il reste à économiser pour « ${esc(g.name)} ».`).join('<br>')}</p>`:''}`;
  };
  f.oninput=run;f.onchange=run;run();
};
/* ---------- centre de notifications ---------- */
ACT.center=()=>{const n=notifications();modal('Notifications',`<div class="list">${n.map(x=>`<div class="item"><div class="grow">${esc(x.text)}</div><button type="button" class="mini" data-act="dismiss" data-id="${esc(x.id)}">Vu</button></div>`).join('')||empty('Tout est calme.','dodo')}</div><p class="muted">Les réglages sont dans Paramètres.</p>`,null)};
