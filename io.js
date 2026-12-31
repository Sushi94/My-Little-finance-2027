/* Exports, import CSV, sauvegarde et restauration. */
async function download(filename,data){
  let dl=null;try{dl=window.claude?.use&&await claude.use('downloads')}catch(e){}
  if(dl){try{await dl.save({filename,data});toast('Fichier prêt','coin')}catch(e){if(e.code!=='declined')toast('Téléchargement impossible ici : ouvre l’application dans un navigateur.','calcul')}}
  else if(!window.claude){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data]));a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
  else toast('Téléchargement indisponible dans cet aperçu','calcul');
}
const loadScript=src=>new Promise((ok,no)=>{if(document.querySelector(`script[src="${src}"]`))return ok();const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>{s.remove();no(new Error('Chargement impossible, réessaie.'))};document.head.append(s)});
const COLS=['Date','Type','Nom','Montant','Catégorie','Sous-catégorie','Moyen de paiement','Compte','Compte destination','Objectif','Sens','Commentaire','Statut'];
const TL={depense:'Dépense',revenu:'Revenu',virement:'Virement',epargne:'Épargne'};
function rows(list=allTx()){
  return [...list].sort((a,b)=>a.date.localeCompare(b.date)).map(t=>[fdate(t.date),TL[t.type],t.name,t.amount/100,t.cat?cat(t.cat).name:'',t.sub||'',t.method||'',accName(t.account),t.toAccount?accName(t.toAccount):'',get('goals').find(g=>g.id===t.goal)?.name||'',t.withdraw?'Retrait':'',t.note||'',SL[statusOf(t)]]);
}
/* les textes commençant par = + - @ sont neutralisés pour les tableurs */
const csvCell=v=>{let s=typeof v==='number'?v.toFixed(2).replace('.',','):String(v);if(typeof v!=='number'&&/^[=+\-@]/.test(s))s="'"+s;return /[;"\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
const exportCsv=(list,name)=>download(name+'.csv','\ufeff'+[COLS,...rows(list)].map(r=>r.map(csvCell).join(';')).join('\r\n'));
async function exportXlsx(list,name){
  try{await loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');
    const wb=XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([COLS,...rows(list)]),'Transactions');
    XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['Compte','Solde'],...get('accounts').map(a=>[a.name,balance(a,today())/100])]),'Comptes');
    await download(name+'.xlsx',XLSX.write(wb,{type:'array',bookType:'xlsx'}));
  }catch(e){toast(e.message,'calcul')}
}
async function exportPdf(list,title,name){
  try{await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
    const doc=new jspdf.jsPDF();let y=20;
    const clean=s=>String(s).replace(/[\u202f\u00a0]/g,' ').replace(/’/g,"'").replace(/[«»]/g,'"').replace(/−/g,'-');
    const line=(t,size=11)=>{doc.setFontSize(size);for(const l of doc.splitTextToSize(clean(t),182)){if(y>282){doc.addPage();y=18}doc.text(l,14,y);y+=size*.55}};
    const paid=list.filter(isPaid),of=k=>sum(paid.filter(t=>t.type===k));
    doc.setTextColor(150,70,90);line('My Little Finance - '+title,17);doc.setTextColor(73,54,61);y+=3;
    line(`Revenus reçus : ${eur(of('revenu'))}   Dépenses payées : ${eur(of('depense'))}   Épargne : ${eur(sum(paid.filter(t=>t.type==='epargne'),t=>t.withdraw?-t.amount:t.amount))}`,12);
    y+=4;line('Dépenses par catégorie',14);byCat(paid).forEach(([id,v])=>line(`${cat(id).name} : ${eur(v)}`));
    y+=4;line('Transactions',14);[...list].sort((a,b)=>a.date.localeCompare(b.date)).forEach(t=>line(`${fdate(t.date)}  ${TL[t.type]}  ${t.name} : ${eur(t.amount)} (${SL[statusOf(t)]})`,10));
    await download(name+'.pdf',doc.output('arraybuffer'));
  }catch(e){toast(e.message,'calcul')}
}
const run=(kind,list,title,name)=>kind==='csv'?exportCsv(list,name):kind==='xlsx'?exportXlsx(list,name):exportPdf(list,title,name);
ACT.csv=()=>exportCsv(allTx(),'my-little-finance');
ACT.xlsx=()=>exportXlsx(allTx(),'my-little-finance');
ACT.expF=d=>run(d.v,filtered(),'Transactions filtrées','transactions');
const periodTx=()=>allTx().filter(t=>t.date.slice(0,7)>=ui.from&&t.date.slice(0,7)<=ui.to);
ACT.expP=d=>run(d.v,periodTx(),`Période ${ui.from.slice(5)}/${ui.from.slice(0,4)} - ${ui.to.slice(5)}/${ui.to.slice(0,4)}`,`bilan-${ui.from}-${ui.to}`);
ACT.backup=()=>download('sauvegarde-my-little-finance-'+today()+'.json',JSON.stringify({app:'mlf',version:1,docs:S.docs},null,1));

function parseCsv(text){
  text=text.replace(/^\ufeff/,'');
  const sep=(text.split('\n')[0].match(/;/g)||[]).length?';':',',out=[[]];let cur='',q=false;
  for(let i=0;i<text.length;i++){const c=text[i];
    if(q){if(c==='"'){if(text[i+1]==='"'){cur+='"';i++}else q=false}else cur+=c}
    else if(c==='"'&&!cur)q=true;
    else if(c===sep){out.at(-1).push(cur);cur=''}
    else if(c==='\n'){out.at(-1).push(cur.replace(/\r$/,''));cur='';out.push([])}
    else cur+=c}
  out.at(-1).push(cur);
  return out.filter(r=>r.some(x=>x.trim()));
}
function readImport(text){
  const[header,...lines]=parseCsv(text),idx=n=>header.findIndex(h=>norm(h)===norm(n));
  if(['Date','Nom','Montant'].some(n=>idx(n)<0))throw new Error('Colonnes obligatoires : Date ; Nom ; Montant.');
  const find=(list,name)=>list.find(x=>norm(x.name)===norm(name));
  const ok=[],errors=[];let dup=0;const existing=allTx();
  lines.forEach((r,i)=>{
    const v=n=>idx(n)<0?'':(r[idx(n)]||'').trim().replace(/^'(?=[=+\-@])/,'');
    const d=v('Date'),fr=d.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/),date=fr?`${fr[3]}-${pad(fr[2])}-${pad(fr[1])}`:d;
    const type=Object.keys(TL).find(k=>norm(TL[k])===norm(v('Type')))||(v('Type')?null:'depense');
    const amount=parseAmount(v('Montant')),acc=v('Compte')?find(get('accounts'),v('Compte')):get('accounts')[0],to=find(get('accounts'),v('Compte destination'));
    const status=Object.keys(SL).find(k=>norm(SL[k])===norm(v('Statut')))||(date<=today()?'paye':'prevu');
    const flow=type==='virement'||type==='epargne',c=find(get('categories').filter(c=>(c.kind==='revenu')===(type==='revenu')),v('Catégorie'));
    const bad=!validDate(date)||date<MIN?'date':!type?'type':!(amount>0)?'montant':!v('Nom')?'nom':!acc?'compte inconnu':flow&&(!to||to.id===acc.id)?'compte destination':v('Catégorie')&&!flow&&!c?'catégorie inconnue':null;
    if(bad){errors.push(`Ligne ${i+2} : ${bad}`);return}
    const t={id:uid()+i,type,status:isHistory(date)&&status==='prevu'?'paye':status==='paye'&&date>today()?'prevu':status,name:v('Nom').slice(0,80),amount,date,account:acc.id,note:v('Commentaire')};
    if(flow){t.toAccount=to.id;if(type==='epargne'){t.goal=isHistory(date)?'':find(get('goals'),v('Objectif'))?.id||'';t.withdraw=norm(v('Sens'))==='retrait'}}
    else Object.assign(t,{cat:c?.id||'',sub:v('Sous-catégorie'),method:v('Moyen de paiement')});
    /* doublons comparés à l'historique ; deux lignes identiques du fichier sont conservées */
    if(findDuplicate(t,existing))dup++;else ok.push(t);
  });
  return{ok,errors,dup};
}
const readFile=(el,then)=>{const f=el.files[0];el.value='';if(f)f.text().then(then).catch(e=>toast(e.message,'calcul'))};
CHANGE.importCsv=(d,el)=>readFile(el,text=>{
  const r=readImport(text);
  modal('Importer le CSV',`<p><b>${r.ok.length}</b> transaction(s) à importer · ${r.dup} doublon(s) ignoré(s) · ${r.errors.length} ligne(s) en erreur</p><div class="muted">${r.errors.slice(0,8).map(esc).join('<br>')}</div>`,r.ok.length?()=>{addMany(r.ok);toast('Import terminé')}:null);
});
CHANGE.restore=(d,el)=>readFile(el,text=>{
  let b;try{b=JSON.parse(text)}catch(e){}
  const okKey=k=>/^(accounts|categories|recurring|goals|settings|[bt]-\d{4}-\d{2})$/.test(k);
  if(b?.app!=='mlf'||!b.docs||!Object.entries(b.docs).every(([k,v])=>okKey(k)&&v&&v.v&&(!k.startsWith('t-')||(Array.isArray(v.v)&&v.v.every(t=>Number.isInteger(t.amount)&&validDate(t.date)&&TL[t.type])))))return toast('Ce fichier n’est pas une sauvegarde valide.','calcul');
  modal('Restaurer la sauvegarde','<p>Toutes les données actuelles seront <b>remplacées</b> par celles du fichier.</p>',()=>{
    Object.keys(S.docs).filter(k=>!(k in b.docs)).forEach(k=>put(k));
    for(const k in b.docs)put(k,b.docs[k].v);
    toast('Sauvegarde restaurée');
  });
});
