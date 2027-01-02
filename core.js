/* Données et calculs. Montants en centimes entiers, dates en 'AAAA-MM-JJ'. */
const START='2027-01-01'; /* début de l'application : les soldes partent d'ici */
const MIN='2026-01-01';   /* historique saisissable, sans effet sur les soldes */
const pad=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const toDate=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const addDays=(s,n)=>{const d=toDate(s);d.setDate(d.getDate()+n);return iso(d)};
const daysIn=ym=>{const[y,m]=ym.split('-').map(Number);return new Date(y,m,0).getDate()};
const addMonths=(ym,n)=>{let[y,m]=ym.split('-').map(Number);const t=y*12+m-1+n;return Math.floor(t/12)+'-'+pad(t%12+1)};
const validDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&iso(toDate(s))===s;
const today=()=>{const t=iso(new Date());return t<START?START:t};
const isHistory=d=>d<START;
const MOIS=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const monthName=ym=>MOIS[+ym.slice(5,7)-1];
const fdate=s=>s.slice(8)+'/'+s.slice(5,7)+'/'+s.slice(0,4);
const NF=new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'});
const eur=c=>NF.format((c||0)/100);
const parseAmount=str=>{const s=String(str).replace(/[\s€]/g,'').replace(',','.');
  if(!/^-?\d{1,9}(\.\d{1,2})?$/.test(s))return null;return Math.round(Number(s)*100)};
const num=c=>c==null?'':(c/100).toFixed(2).replace('.',',');
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const sum=(a,f=x=>x.amount)=>a.reduce((s,x)=>s+f(x),0);

/* ---------- valeurs de départ (écrites seulement si vous les modifiez) ---------- */
const C=(id,name,icon,color,kind)=>({id,name,icon,color,kind,budget:null,subs:[]});
const DEF={
 accounts:[{id:'cc',name:'Compte courant',type:'courant',initial:0},{id:'ep',name:'Compte épargne',type:'epargne',initial:0},{id:'es',name:'Espèces',type:'especes',initial:0}],
 categories:[
  C('loyer','Loyer','🏠','#b5687a','fixe'),C('elec','Électricité','💡','#d9a441','fixe'),C('eau','Eau','💧','#7fa7c4','fixe'),C('net','Internet','🌐','#8f86b8','fixe'),C('tel','Téléphone','📱','#c98ba0','fixe'),C('assu','Assurance','🛡️','#7d9c8a','fixe'),C('abo','Abonnements','🔁','#a57c9a','fixe'),
  C('courses','Courses','🛒','#d9838d','variable'),C('resto','Restaurants','🍽️','#e0a077','variable'),C('shop','Shopping','🛍️','#d97fa8','variable'),C('transp','Transport','🚌','#6f9bb0','variable'),C('essence','Essence','⛽','#9a8578','variable'),C('loisirs','Loisirs','🎨','#b48ec4','variable'),C('sante','Santé','💊','#6faa96','variable'),C('animaux','Animaux','🐾','#c49a6c','variable'),C('cadeaux','Cadeaux','🎁','#c76b7e','variable'),
  C('parking','Parking','🅿️','#8c93ad','occasionnelle'),C('voiture','Réparation voiture','🔧','#8a7f7a','occasionnelle'),C('vac','Vacances','🌴','#5fa8a0','occasionnelle'),C('except','Achat exceptionnel','✨','#c9a55a','occasionnelle'),C('sorties','Sorties spéciales','🥂','#a86f8f','occasionnelle'),
  C('salaire','Salaire','💼','#6f9e78','revenu'),C('primes','Primes','🌟','#8fae5f','revenu'),C('rembours','Remboursements','↩️','#6aa3a8','revenu'),C('complem','Revenus complémentaires','➕','#7f9c6a','revenu')],
 recurring:[],goals:[],
 settings:{methods:['Carte bancaire','Espèces','Virement','Prélèvement','Chèque'],theme:'light',accent:'#c9899d',name:'',onboarded:false,notif:{factures:true,budgets:true,objectifs:true,inhabituel:true,recurrents:true,bilan:true},dismissed:[]}
};

/* ---------- stockage ---------- */
const S={docs:{},mode:'loading',pending:{},chain:{},error:null,onchange:()=>{}};
const get=k=>{const d=S.docs[k];if(d)return d.v;return k in DEF?DEF[k]:(k.startsWith('b-')?{global:null,cats:{}}:[])};
const settings=()=>({...DEF.settings,...get('settings'),notif:{...DEF.settings.notif,...get('settings').notif}});
let COL=null;
const LS='mlf2027';
async function initStore(){
  let db=null,id=null;
  try{if(window.claude?.use){db=await claude.use('db');const u=await claude.use('user');id=u&&await u.id();}}catch(e){}
  if(!db||!id){
    try{S.docs=JSON.parse(localStorage.getItem(LS))||{}}catch(e){}
    S.mode='local';S.onchange();return;
  }
  COL=db.collection('data/users/'+id);
  let ready=false;
  const timer=setTimeout(()=>{if(!ready){S.mode='offline';S.onchange()}},12000);
  COL.limit(1000).onSnapshot(q=>{
    if(q.metadata?.fromCache&&!ready)return; /* ne jamais écrire par-dessus un cache périmé */
    const next={};q.docs.forEach(d=>next[d.id]=JSON.parse(JSON.stringify(d.data())));
    for(const k in S.pending)if(S.pending[k]>0){if(S.docs[k])next[k]=S.docs[k];else delete next[k]}
    S.docs=next;ready=true;clearTimeout(timer);S.mode='db';S.onchange();
  },e=>{clearTimeout(timer);S.mode='offline';S.error=e.code;S.onchange()});
}
const writable=()=>S.mode==='db'||S.mode==='local';
function put(key,value){
  if(!writable())throw new Error('Base de données non disponible : rien n’a été enregistré.');
  const doc=value===undefined?null:JSON.parse(JSON.stringify({v:value})); /* retire les champs vides, refusés par la base */
  if(doc&&JSON.stringify(doc).length>240000)throw new Error('Trop de données pour ce mois : exportez puis allégez.');
  if(doc)S.docs[key]=doc;else delete S.docs[key];
  if(S.mode==='local'){
    try{localStorage.setItem(LS,JSON.stringify(S.docs))}catch(e){S.error='Stockage du navigateur indisponible : exportez une sauvegarde.'}
    return Promise.resolve();
  }
  S.pending[key]=(S.pending[key]||0)+1;
  const run=async()=>{
    try{const ref=COL.doc(key);const op=()=>doc?ref.set(doc):ref.delete();
      try{await op()}catch(e){if(e.code!=='unavailable')throw e;await new Promise(r=>setTimeout(r,800));await op()}
      S.error=null;
    }catch(e){S.error='Enregistrement échoué ('+(e.code||'erreur')+'). Rechargez la page avant de continuer.';S.onchange()}
    finally{S.pending[key]--}
  };
  return S.chain[key]=(S.chain[key]||Promise.resolve()).then(run);
}

/* ---------- transactions ---------- */
const txKeys=()=>Object.keys(S.docs).filter(k=>k.startsWith('t-')).sort();
const allTx=()=>txKeys().flatMap(k=>get(k));
const monthTx=ym=>get('t-'+ym);
/* statut : paye, prevu, annule. Seul « payé » touche les soldes réels. */
const statusOf=t=>t.status||(t.date<=today()?'paye':'prevu');
const isPaid=t=>statusOf(t)==='paye';
const paidTx=()=>allTx().filter(isPaid);
const stamp=t=>({...t,status:statusOf(t),created:t.created||new Date().toISOString(),updated:new Date().toISOString()});
function saveTx(t){
  const old=allTx().find(x=>x.id===t.id),key='t-'+t.date.slice(0,7);
  put(key,[...get(key).filter(x=>x.id!==t.id),stamp({created:old?.created,...t})]);
  if(old&&old.date.slice(0,7)!==t.date.slice(0,7)){const k='t-'+old.date.slice(0,7);put(k,get(k).filter(x=>x.id!==t.id))}
}
function addMany(list){const by={};list.forEach(t=>(by['t-'+t.date.slice(0,7)]??=[]).push(stamp(t)));for(const k in by)put(k,[...get(k),...by[k]])}
function removeTx(t){const k='t-'+t.date.slice(0,7);put(k,get(k).filter(x=>x.id!==t.id))}
const norm=s=>String(s||'').trim().toLowerCase().replace(/\s+/g,' ');
const findDuplicate=(t,list=allTx())=>list.find(x=>x.id!==t.id&&x.date===t.date&&x.amount===t.amount&&x.type===t.type&&norm(x.name)===norm(t.name));

/* ---------- comptes ---------- */
function effect(t,acc){
  if(t.type==='depense')return t.account===acc?-t.amount:0;
  if(t.type==='revenu')return t.account===acc?t.amount:0;
  let e=0;
  if(t.type==='virement'){if(t.account===acc)e-=t.amount;if(t.toAccount===acc)e+=t.amount}
  if(t.type==='epargne'){const s=t.withdraw?-1:1;if(t.account===acc)e-=s*t.amount;if(t.toAccount===acc)e+=s*t.amount}
  return e;
}
const balance=(a,date,list=paidTx())=>a.initial+list.reduce((s,t)=>t.date>=START&&t.date<=date?s+effect(t,a.id):s,0);
function totals(date,list=paidTx()){
  let courant=0,epargne=0;
  for(const a of get('accounts')){const b=balance(a,date,list);if(a.type==='epargne')epargne+=b;else courant+=b}
  return{courant,epargne};
}

/* ---------- récurrences ---------- */
const FREQ={hebdo:'Chaque semaine',mensuel:'Chaque mois',trimestriel:'Chaque trimestre',annuel:'Chaque année'};
function occurrences(r,from,to){
  const out=[],end=r.end&&r.end<to?r.end:to;
  if(r.freq==='hebdo'){for(let d=r.start,i=0;d<=end&&i<1500;d=addDays(d,7),i++)if(d>=from)out.push(d)}
  else{const step={mensuel:1,trimestriel:3,annuel:12}[r.freq]||1,day=+r.start.slice(8);
    for(let i=0;i<600;i+=step){const ym=addMonths(r.start.slice(0,7),i),d=ym+'-'+pad(Math.min(day,daysIn(ym)));
      if(d>end)break;if(d>=from)out.push(d)}}
  return out;
}
function pending(from,to){
  if(from<START)from=START;
  const done=new Set(allTx().filter(t=>t.recId).map(t=>t.recId+'|'+t.occ));
  return get('recurring').filter(r=>r.active!==false).flatMap(r=>occurrences(r,from,to).filter(d=>!done.has(r.id+'|'+d)&&!(r.skipped||[]).includes(d))
    .map(d=>({...r.tpl,status:'prevu',recId:r.id,occ:d,date:d,planned:true}))).sort((a,b)=>a.date.localeCompare(b.date));
}

/* ---------- mois, budgets ---------- */
function month(ym,ref=today()){
  const start=ym+'-01',end=ym+'-'+pad(daysIn(ym)),all=monthTx(ym);
  const real=all.filter(isPaid),future=[...all.filter(t=>statusOf(t)==='prevu'),...pending(start,end)];
  const of=(l,type)=>sum(l.filter(t=>t.type===type));
  const net=l=>sum(l.filter(t=>t.type==='epargne'),t=>t.withdraw?-t.amount:t.amount);
  const rev=of(real,'revenu')-refunds(real),dep=of(real,'depense')-refunds(real),ep=net(real),planEp=net(future);
  const cut=end<ref?end:ref,t=totals(cut),before=totals(addDays(start,-1));
  /* prévision = solde réel + tout ce qui est prévu d'ici la fin du mois (retards compris) */
  let forecast=null,reserved=0;
  if(end>=ref){
    const later=[...allTx().filter(x=>statusOf(x)==='prevu'),...pending(MIN,end)].map(x=>({...x,date:x.date<ref?ref:x.date}));
    forecast=totals(end,[...paidTx(),...later]).courant;
    reserved=Math.max(planEp,(get('b-'+ym).saveGoal||0)-ep,0);
  }
  return{ym,start,end,real,future,all,rev,dep,ep,rest:rev-dep-ep,planRev:of(future,'revenu'),planDep:of(future,'depense'),planEp,reserved,
    forecast,free:forecast==null?null:forecast-Math.max(0,reserved-planEp),courant:t.courant,epargne:t.epargne,total:t.courant+t.epargne,prevTotal:before.courant+before.epargne,at:cut};
}
/* un remboursement n'est pas un revenu : il réduit les dépenses. « Remboursement X » est déduit de la catégorie de la dépense « X » */
const isRefund=t=>t.type==='revenu'&&t.cat==='rembours';
const refunds=l=>sum(l.filter(isRefund));
function catGroups(list){
  const m={},add=(id,t,v)=>{const g=m[id]??={total:0,items:[]};g.total+=v;g.items.push(t)};
  const key=n=>String(n||'').toLowerCase().replace(/^remboursement\s*(de\s+)?/,'').trim();
  list.filter(t=>t.type==='depense').forEach(t=>add(t.cat||'',t,t.amount));
  list.filter(isRefund).forEach(t=>{const e=list.find(x=>x.type==='depense'&&key(x.name)===key(t.name));add(e?e.cat||'':'rembours',t,-t.amount)});
  return Object.entries(m).sort((a,b)=>b[1].total-a[1].total);
}
const byCat=list=>catGroups(list).map(([id,g])=>[id,g.total]);
const cat=id=>get('categories').find(c=>c.id===id)||{id:'',name:'Sans catégorie',icon:'❔',color:'#aa9a9f',kind:'variable'};
function budgetLine(c,ym){
  const o=get('b-'+ym).cats?.[c.id]||{};
  return{on:o.on??(c.kind!=='occasionnelle'&&c.inBudget!==false&&(!c.archived||ym<today().slice(0,7))),limit:o.limit!==undefined?o.limit:c.budget??null};
}
function budget(ym,m=month(ym)){
  const spent=Object.fromEntries(byCat(m.real));
  const lines=get('categories').filter(c=>c.kind!=='revenu').map(c=>({c,...budgetLine(c,ym),spent:spent[c.id]||0}));
  const global=get('b-'+ym).global,limited=lines.filter(l=>l.on&&l.limit!=null);
  const total=global??(limited.length?sum(limited,l=>l.limit):null);
  const used=global!=null?m.dep:sum(limited,l=>l.spent);
  return{lines,global,total,used,pct:total?Math.round(used/total*100):null};
}
const state=(spent,limit)=>spent>limit?'over':spent>=limit*.8?'near':'ok';

/* ---------- alertes et bilan ---------- */
function unusual(ym){
  const out=[],all=paidTx().filter(t=>t.type==='depense');
  for(const t of all.filter(t=>t.date.startsWith(ym))){
    const prior=all.filter(x=>x.cat===t.cat&&x.date<t.date).map(x=>x.amount).sort((a,b)=>a-b);
    const med=prior.length>=3?prior[Math.floor(prior.length/2)]:null;
    if(med&&t.amount>med*2&&t.amount-med>=2000)out.push({id:'u-'+t.id,text:`Dépense inhabituelle : ${t.name} (${eur(t.amount)}), habituellement autour de ${eur(med)} dans « ${cat(t.cat).name} ».`});
  }
  const prev=[1,2,3].map(i=>Object.fromEntries(byCat(monthTx(addMonths(ym,-i)))));
  for(const[id,v]of byCat(month(ym).real)){
    const h=prev.map(p=>p[id]).filter(Boolean);
    if(h.length>=2){const avg=sum(h,x=>x)/h.length;if(v>avg*1.5&&v-avg>=5000)out.push({id:'c-'+ym+id,text:`« ${cat(id).name} » : ${eur(v)} ce mois-ci, contre ${eur(Math.round(avg))} en moyenne.`})}
  }
  return out;
}
function summary(ym){
  const m=month(ym),p=month(addMonths(ym,-1)),out=[];
  if(!m.real.length)return['Aucune opération payée ou reçue en '+monthName(ym)+'.'];
  let first=`Tu as dépensé ${eur(m.dep)} en ${monthName(ym)}`;
  if(p.dep){const d=Math.round((m.dep-p.dep)/p.dep*100);first+=d?`, soit ${Math.abs(d)} % de ${d<0?'moins':'plus'} que le mois précédent`:', autant que le mois précédent'}
  out.push(first+'.');
  const top=byCat(m.real)[0];
  if(top)out.push(`« ${cat(top[0]).name} » représente ${Math.round(top[1]/m.dep*100)} % de tes dépenses.`);
  out.push(m.ep>0?`Tu as économisé ${eur(m.ep)}.`:m.ep<0?`Tu as puisé ${eur(-m.ep)} dans ton épargne.`:'Pas de versement d’épargne ce mois-ci.');
  if(m.rev)out.push(`Revenus reçus : ${eur(m.rev)}, taux d’épargne ${Math.round(m.ep/m.rev*100)} %.`);
  return out;
}
const goalSaved=g=>g.initial+sum(paidTx().filter(t=>t.goal===g.id&&!isHistory(t.date)),t=>t.withdraw?-t.amount:t.amount);
function notifications(){
  const s=settings(),n=[],now=today(),ym=now.slice(0,7),add=(type,id,text)=>{if(s.notif[type]&&!s.dismissed.includes(id))n.push({type,id,text})};
  for(const p of pending(MIN,addDays(now,7))){
    if(p.date<now)add('recurrents','l-'+p.recId+p.date,`À confirmer : ${p.name} (${eur(p.amount)}), prévu le ${fdate(p.date)}.`);
    else if(p.type==='depense')add('factures','f-'+p.recId+p.date,`Facture à venir : ${p.name}, ${eur(p.amount)} le ${fdate(p.date)}.`);
    else add('recurrents','r-'+p.recId+p.date,`Prévu le ${fdate(p.date)} : ${p.name}, ${eur(p.amount)}.`);
  }
  for(const t of allTx().filter(t=>statusOf(t)==='prevu'&&t.date<=addDays(now,7))){
    if(t.date<now)add('recurrents','p-'+t.id+t.date,`À confirmer : ${t.name} (${eur(t.amount)}), prévu le ${fdate(t.date)}.`);
    else add(t.type==='depense'?'factures':'recurrents','p-'+t.id+t.date,`Prévu le ${fdate(t.date)} : ${t.name}, ${eur(t.amount)}.`);
  }
  const b=budget(ym);
  if(b.global!=null&&b.used>=b.global*.8)add('budgets','bg-'+ym+state(b.used,b.global),`Budget global : ${b.pct} % consommé.`);
  b.lines.filter(l=>l.on&&l.limit&&l.spent>=l.limit*.8).forEach(l=>add('budgets','b-'+ym+l.c.id+state(l.spent,l.limit),`Budget « ${l.c.name} » ${l.spent>l.limit?'dépassé':'presque atteint'} : ${eur(l.spent)} sur ${eur(l.limit)}.`));
  get('goals').forEach(g=>{const p=goalSaved(g)/g.target;if(p>=.9)add('objectifs','g-'+g.id+(p>=1),p>=1?`Objectif « ${g.name} » atteint !`:`Plus que ${eur(g.target-goalSaved(g))} pour « ${g.name} ».`)});
  unusual(ym).forEach(a=>add('inhabituel',a.id,a.text));
  const prev=addMonths(ym,-1);
  if(monthTx(prev).length)add('bilan','m-'+prev,`Le bilan de ${monthName(prev)} est prêt (page Statistiques).`);
  return n;
}
