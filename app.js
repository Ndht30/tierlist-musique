{
const $=i=>document.getElementById(i);
const TIERS=[
 ['S+','Perfection','#ff4a36','#1c1018'],['S','Iconique','#ff8a1f','#1c1018'],
 ['A+',"C'est très fort",'#ffb91a','#1c1018'],['A',"C'est fort",'#ffe04a','#1c1018'],
 ['B','Bien','#7ad3f5','#1c1018'],['C',"C'est OK",'#5a9bff','#1c1018'],
 ['D','Une fois oui, mais pas deux','#7a4fa3','#fff8ef'],['E','Ça fait saigner les oreilles','#5c0f22','#fff8ef']];
const WAIT=['?','À classer','#4a3a43','#fff8ef'];
const ALL=[...TIERS,WAIT],PAS=40;
const S=window.stockage;
let vue='musiques',songs=[],pret=false,note='Chargement de la liste…';
let tier='A',edTier='A',editing=null,suite=false,passes=new Set(),pile=[];
let dragId=null,undoFn=null,timer,montre=PAS,son=null;

const estPl=()=>vue!=='musiques';
const fichier=()=>estPl()?'playlists':'musiques';
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const inTier=t=>songs.filter(s=>s.tier===t).sort((a,b)=>a.order-b.order||(a.id<b.id?-1:1));
const endOf=t=>{const l=inTier(t);return l.length?l[l.length-1].order+1:1};
const label=k=>k==='?'?'« À classer »':k;
const trouve=(s,q)=>{const t=norm(s.title+' '+(s.artist||''));return q.split(' ').every(m=>t.includes(m))};

function picker(box,get,set){
  box.replaceChildren(...ALL.map(([k,n,c,t])=>{
    const b=el('button','',k==='?'?'À classer':k);b.type='button';b.title=n;
    b.style.setProperty('--c',c);b.style.setProperty('--t',t);
    b.setAttribute('aria-pressed',get()===k);
    b.onclick=()=>{set(k);[...box.children].forEach((x,i)=>x.setAttribute('aria-pressed',ALL[i][0]===k))};
    return b}));
}
const drawPick=()=>picker($('pick'),()=>tier,k=>{tier=k});

function drawTabs(){
  const l=[{id:'musiques',nom:'Notre tierlist'},...S.playlists()];
  $('tabs').replaceChildren(...l.map(p=>{
    const b=el('button','',p.nom);b.type='button';b.setAttribute('aria-current',p.id===vue?'page':'false');
    b.onclick=()=>{location.hash=p.id==='musiques'?'':'playlist-'+p.id};return b}));
  const a=el('button','new','+ Playlist Deezer');a.type='button';a.onclick=()=>{$('perr').textContent='';$('pdlg').showModal()};
  $('tabs').append(a);
}
function draw(){
  if(dragId)return;
  const pl=estPl(),q=pl?norm($('title').value):'';
  const vus=q?songs.filter(s=>trouve(s,q)):songs;
  const reste=inTier('?').length,classes=songs.length-reste;
  $('count').textContent=note||(pl?`${classes} classées, ${reste} à classer`:songs.length+(songs.length>1?' musiques':' musique'));
  barre();
  const rows=reste?[...TIERS,WAIT]:TIERS;
  $('res').replaceChildren();
  $('board').replaceChildren(...rows.map(([k,n,c,t])=>{
    // Pendant une recherche, « À classer » ne montre que les résultats ; la tierlist reste entière
    let l=inTier(k);if(q&&k==='?'){l=l.filter(s=>vus.includes(s));if(!l.length)return null}
    const s=el('section','tier wrap');s.style.setProperty('--c',c);s.style.setProperty('--t',t);
    const h=el('div');h.append(el('h2','',k),el('p','',n));
    if(pl&&k==='?'&&!q){const b=el('button','suite','Trier une par une');b.type='button';b.onclick=()=>{suite=true;passes=new Set();pile=[];suivante()};const d=el('button','suite deux','Reprendre notre tierlist');d.type='button';d.onclick=relier;h.append(b,d)}
    const box=el('div',pl&&k==='?'?'songs long':'songs'),max=pl&&k==='?'?montre:Infinity;
    for(const m of l.slice(0,max)){
      const b=el('button',q&&k!=='?'?vus.includes(m)?'song hit':'song dim':'song');b.type='button';b.draggable=true;b.dataset.id=m.id;
      const x=el('span');x.append(...surligne(m.title,q));if(m.artist){const a=el('small');a.append(...surligne(m.artist,q));x.append(a)}b.append(x);
      b.onclick=()=>{suite=false;openEdit(m)};
      b.ondragstart=e=>{dragId=m.id;e.dataTransfer.setData('text/plain',m.title);e.dataTransfer.effectAllowed='move';b.classList.add('drag');setTimeout(()=>{if(dragId)$('dock').hidden=false})};
      b.ondragend=()=>{dragId=null;$('dock').hidden=true;draw()};
      box.append(b);
    }
    if(l.length>max){const b=el('button','plus more',`Afficher plus (${l.length-max})`);b.type='button';b.onclick=()=>{const y=box.scrollTop;montre+=PAS*3;draw();const z=document.querySelector('.long');if(z)z.scrollTop=y};box.append(b)}
    if(!pl){const p=el('button','plus','+');p.type='button';p.setAttribute('aria-label','Ajouter en '+k);p.onclick=()=>{tier=k;drawPick();$('title').focus()};box.append(p)}
    if(q&&k==='?'){$('res').append(el('p','',`${l.length} à classer`),box);return null}
    s.append(h,box);
    s.ondragover=e=>{if(dragId){e.preventDefault();s.classList.add('over')}};
    s.ondragleave=e=>{if(!s.contains(e.relatedTarget))s.classList.remove('over')};
    s.ondrop=e=>{e.preventDefault();const id=dragId;dragId=null;$('dock').hidden=true;if(id)drop(id,k,e.target.closest('.song')?.dataset.id)};
    return s}).filter(Boolean));
  if(pl){
    const c=vus.filter(s=>s.tier!=='?');
    $('hint').textContent=!q||note?'':!vus.length?'Aucun morceau trouvé dans cette playlist.':
      c.length?`Déjà classée${c.length>1?'s':''} : ${c.slice(0,4).map(s=>`${s.title} (${s.tier})`).join(', ')}${c.length>4?'…':''}`:'';
  }
  else match();
}
// Entoure de <mark> les mots cherchés, sans tenir compte des accents
function surligne(t,q){
  if(!q)return[t];
  const c=[...t],plat=c.map(x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()[0]||' ').join(''),on=[];
  for(const m of q.split(' '))for(let i=plat.indexOf(m);i>=0;i=plat.indexOf(m,i+1))for(let j=0;j<m.length;j++)on[i+j]=true;
  const o=[];
  for(let i=0;i<c.length;){let j=i;while(j<c.length&&!!on[j]===!!on[i])j++;const x=c.slice(i,j).join('');o.push(on[i]?el('mark','',x):x);i=j}
  return o;
}
// Barre des catégories, visible en bas de l'écran tant qu'on tient un morceau
$('dock').append(...TIERS.map(([k,n,c,t])=>{
  const d=el('div','',k);d.style.setProperty('--c',c);d.style.setProperty('--t',t);
  d.ondragover=e=>{e.preventDefault();d.classList.add('over')};d.ondragleave=()=>d.classList.remove('over');
  d.ondrop=e=>{e.preventDefault();const id=dragId;dragId=null;d.classList.remove('over');$('dock').hidden=true;if(id)drop(id,k)};
  return d}));
function match(){
  const q=norm($('title').value),hits=q.length>1?songs.filter(s=>trouve(s,q)):[];
  const ids=new Set(hits.map(s=>s.id));
  document.querySelectorAll('.song').forEach(b=>{b.classList.toggle('dim',ids.size>0&&!ids.has(b.dataset.id));b.classList.toggle('hit',ids.has(b.dataset.id))});
  const same=hits.find(s=>norm(s.title)===q);
  $('hint').textContent=same?`« ${same.title} » est déjà classée en ${label(same.tier)}.`:'';
  return same;
}
function toast(m,u){$('msg').textContent=m;undoFn=u||null;$('undo').hidden=!u;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,7000)}

// Remplace, ajoute (s) ou enlève (null) un morceau, puis enregistre
function ecrire(id,s){
  if(!pret){toast("La liste n'est pas encore chargée, rien n'a été enregistré.");return false}
  const avant=songs;songs=songs.filter(x=>x.id!==id);if(s)songs.push(s);
  try{S.enregistrer(vue,songs)}catch{songs=avant;toast('Enregistrement impossible dans ce navigateur.');draw();return false}
  draw();return true;
}
const annule=(id,s,v=vue)=>()=>{if(v===vue)ecrire(id,s);else toast("Reviens sur l'autre liste pour annuler.")};

function drop(id,k,beforeId){
  const old=songs.find(x=>x.id===id);if(!old||beforeId===id)return draw();
  const list=inTier(k).filter(x=>x.id!==id),i=list.findIndex(x=>x.id===beforeId);
  const order=i<0?(list.length?list[list.length-1].order+1:1):i?(list[i-1].order+list[i].order)/2:list[i].order-1;
  if(ecrire(id,{...old,tier:k,order})&&old.tier!==k)toast(`${old.title} passe en ${label(k)}`,annule(id,old));
}

function stopSon(){son?.pause();son=null;$('ext').textContent="Écouter l'extrait"}
function openEdit(m){
  stopSon();editing={...m};edTier=m.tier;
  const pl=estPl();
  $('dt').textContent=pl?m.title:'Modifier la musique';$('art').textContent=pl?m.artist:'';
  $('cov').hidden=!(pl&&m.cover);if(pl&&m.cover)$('cov').src=m.cover;
  $('name').hidden=pl;$('name').value=m.title;
  $('del').hidden=$('save').hidden=pl;$('ext').hidden=!pl;$('dz').hidden=!pl;if(pl)$('dz').href='https://www.deezer.com/track/'+m.id.slice(1);
  $('skip').hidden=!suite;$('back').hidden=!suite||!pile.length;
  $('left').textContent=suite?`Encore ${inTier('?').length} à classer`:'';
  picker($('pick2'),()=>edTier,k=>{edTier=k;if(pl)ranger(k)});
  if(!$('dlg').open)$('dlg').showModal();
}
// Dans une playlist, toucher une catégorie range tout de suite
function ranger(k){
  const old=editing;
  if(k!==old.tier){
    if(!ecrire(old.id,{...old,tier:k,order:endOf(k)}))return;
    if(suite)pile.push(old);else toast(`${old.title} passe en ${label(k)}`,annule(old.id,old));
  }else if(suite)passes.add(old.id);
  suite?suivante():$('dlg').close();
}
function suivante(){
  const m=inTier('?').find(s=>!passes.has(s.id));
  if(m)openEdit(m);else{$('dlg').close();toast(inTier('?').length?'Tu as fait le tour des morceaux restants.':'Tout est classé.')}
}
$('skip').onclick=()=>{passes.add(editing.id);suivante()};
$('back').onclick=()=>{const s=pile.pop();if(s&&ecrire(s.id,s))openEdit(s)};
$('ext').onclick=async()=>{
  if(son)return stopSon();
  const m=editing;$('ext').textContent='Chargement…';
  try{
    const u=await S.extrait(m);
    if(editing?.id!==m.id||!$('dlg').open)return;
    if(!u){$('ext').textContent="Pas d'extrait";return}
    son=new Audio(u);son.onended=stopSon;$('ext').textContent='Arrêter';await son.play();
  }catch{if(editing?.id===m.id){son=null;$('ext').textContent='Extrait indisponible'}}
};
$('dlg').onclose=stopSon;

$('add').onsubmit=e=>{
  e.preventDefault();const title=$('title').value.trim();
  if(!title){$('title').focus();return}
  if(estPl()){const q=norm(title),l=[WAIT,...TIERS].flatMap(t=>inTier(t[0])).filter(s=>trouve(s,q));if(q&&l.length){suite=false;openEdit(l[0])}return}
  if(match())return;
  const s={id:'m'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),title,tier,order:endOf(tier)};
  if(ecrire(s.id,s)){$('title').value='';match();toast(`${title} ajoutée en ${label(s.tier)}`,annule(s.id,null))}
  $('title').focus();
};
$('title').oninput=()=>{if(estPl()){montre=PAS;draw();const y=$('add').offsetTop;if($('board').getBoundingClientRect().top<0)scrollTo(0,y);$('res').scrollTop=0}else match()};
$('edit').onsubmit=e=>{
  e.preventDefault();if(estPl())return;
  const old=editing,title=$('name').value.trim();if(!title)return;
  $('dlg').close();
  if(title===old.title&&edTier===old.tier)return;
  if(ecrire(old.id,{...old,title,tier:edTier,order:edTier===old.tier?old.order:endOf(edTier)}))toast('Modification enregistrée',annule(old.id,old));
};
$('del').onclick=()=>{const old=editing;$('dlg').close();if(ecrire(old.id,null))toast(`${old.title} supprimée`,annule(old.id,old))};
$('cancel').onclick=()=>$('dlg').close();
$('undo').onclick=()=>{const f=undoFn;$('toast').hidden=true;f&&f()};
$('copy').onclick=async()=>{
  const l=estPl()?TIERS:ALL.filter(([k])=>k!=='?'||inTier('?').length);
  const txt=l.map(([k,n])=>[`${k} : ${n}`,...inTier(k).map(s=>'- '+s.title+(s.artist?' ('+s.artist+')':''))].join('\n')).join('\n\n');
  try{await navigator.clipboard.writeText(txt);toast(estPl()?'Morceaux classés copiés':'Liste copiée')}catch{toast('Copie refusée par le navigateur')}
};

// Retrouver dans la playlist les musiques de « Notre tierlist »
const paires=t=>{t=t.replace(/ /g,'');const o=new Set();for(let i=0;i<t.length-1;i++)o.add(t.slice(i,i+2));return o};
const proche=(a,b)=>{const x=paires(a),y=paires(b);let c=0;for(const k of x)if(y.has(k))c++;return 2*c/((x.size+y.size)||1)};
function candidats(titre,l){
  const q=norm(titre);
  return l.map(s=>{
    const t=norm(s.title),court=norm(s.title.replace(/\s*[([].*$/,'')),a=norm(s.artist);
    let n=Math.max(proche(q,t),proche(q,court),proche(q,court+' '+a));
    if(q.length>2&&(' '+t+' ').includes(' '+q+' '))n=Math.max(n,.85);
    if(q===t||q===court||q===court+' '+a)n=1;
    return{s,n}}).filter(x=>x.n>=.55).sort((x,y)=>y.n-x.n).slice(0,6);
}
function relier(){
  const attente=inTier('?'),faits=songs.filter(s=>s.tier!=='?'),lignes=[],absents=[],deja=[];
  for(const m of S.classes('musiques').filter(m=>m.tier!=='?')){
    if(candidats(m.title,faits).some(x=>x.n>=.95||x.s.tier===m.tier&&x.n>=.7)){deja.push(m.title);continue}
    const c=candidats(m.title,attente);
    c.length?lignes.push({m,c,sur:c[0].n>=.9&&!(c[1]?.n>=c[0].n-.02)}):absents.push(m.title);
  }
  // Un même morceau n'est proposé d'office qu'une fois : au titre le plus proche
  const pris=new Set();
  lignes.sort((a,b)=>b.c[0].n-a.c[0].n);
  for(const l of lignes)if(l.sur){const id=l.c[0].s.id;if(pris.has(id))l.sur=false;else pris.add(id)}
  lignes.sort((a,b)=>b.sur-a.sur);
  $('rlist').replaceChildren(...lignes.map(({m,c,sur},i)=>{
    const d=el('div','lien'),o=el('input'),sel=el('select'),a=el('a','','Écouter');
    o.type='checkbox';o.checked=sur;o.id='r'+i;
    const lab=el('label','',`${m.tier}  ${m.title}`);lab.htmlFor=o.id;
    sel.setAttribute('aria-label','Morceau pour '+m.title);
    sel.append(...c.map(({s})=>{const x=el('option','',`${s.title} (${s.artist})`);x.value=s.id;return x}));
    a.target='_blank';a.rel='noopener';
    const maj=()=>{a.href='https://www.deezer.com/track/'+sel.value.slice(1)};maj();
    sel.onchange=()=>{o.checked=true;maj();compte2()};o.onchange=compte2;
    d.dataset.tier=m.tier;d.append(o,lab,sel,a);return d}));
  $('rabs').textContent=(absents.length?'Pas trouvées dans la playlist : '+absents.join(', ')+'. ':'')+(deja.length?'Déjà classées ici : '+deja.join(', ')+'.':'');
  compte2();$('rdlg').showModal();
}
const coches=()=>[...document.querySelectorAll('.lien')].filter(d=>d.querySelector('input').checked);
function compte2(){const n=coches().length;$('rgo').textContent=`Classer ${n} morceau${n>1?'x':''}`;$('rgo').disabled=!n}
$('rclose').onclick=()=>$('rdlg').close();
$('rgo').onclick=()=>{
  const avant=songs.map(s=>({...s}));let n=0;
  for(const d of coches()){
    const id=d.querySelector('select').value,s=songs.find(x=>x.id===id);if(!s||s.tier!=='?')continue;
    const order=endOf(d.dataset.tier);songs=songs.map(x=>x===s?{...s,tier:d.dataset.tier,order}:x);n++;
  }
  try{S.enregistrer(vue,songs);toast(`${n} morceaux classés`)}catch{songs=avant;toast('Enregistrement impossible dans ce navigateur.')}
  $('rdlg').close();draw();
};

// Sauvegarde
let etat='',code=0;
function barre(){
  const auto=S.automatique(),mod=S.modifie(fichier());
  $('etat').textContent=!auto||etat==='erreur'?'':etat==='envoi'||mod?'Enregistrement…':'Enregistré en ligne';
  $('sync').hidden=auto?etat!=='erreur':!pret||!mod;
  $('syncmsg').textContent=!auto?"Cet appareil n'est pas encore relié à GitHub : tes changements restent ici.":
    [401,403,404].includes(code)?'GitHub refuse la clé (expirée ou mauvais droits). Tes changements sont gardés ici.':'Envoi impossible pour le moment. Tes changements sont gardés ici, nouvel essai automatique.';
  $('pub').textContent=!auto?'Relier cet appareil':[401,403,404].includes(code)?'Changer la clé':'Réessayer';
  $('reset').hidden=auto;$('stop').hidden=$('tel').hidden=!auto;$('lier').hidden=auto;
}
$('pub').onclick=()=>{
  if(S.automatique()&&![401,403,404].includes(code))return S.reessayer();
  $('kerr').textContent='';$('how').showModal();
};
$('kform').onsubmit=async e=>{
  e.preventDefault();$('kerr').textContent='Vérification…';$('kgo').disabled=true;
  try{
    etat='';code=0;const ok=await S.activer($('cle').value);
    $('cle').value='';$('how').close();toast(ok?'Appareil relié : tout se synchronise tout seul':'Clé enregistrée, mais le premier envoi a échoué');
  }catch(x){$('kerr').textContent=x.code===401?"Cette clé n'est pas valide.":[403,404].includes(x.code)?"Cette clé n'a pas le droit d'écrire dans le dépôt tierlist-musique (Contents : Read and write).":'GitHub ne répond pas. Réessaie.'}
  $('kgo').disabled=false;barre();
};
$('stop').onclick=()=>{if(confirm('Oublier la clé sur cet appareil ? Tes prochains changements ne seront plus envoyés en ligne.')){S.desactiver();etat='';barre()}};
$('lier').onclick=()=>{$('kerr').textContent='';$('how').showModal()};
// Relier un autre appareil avec un QR code
$('tel').onclick=()=>{
  const q=qrcode(0,'M');q.addData(S.lienAppareil());q.make();
  $('qr').innerHTML=q.createSvgTag({scalable:true,margin:4});$('teld').showModal();
};
$('telx').onclick=()=>$('teld').close();$('teld').onclose=()=>$('qr').replaceChildren();
// La clé reçue par QR code est retirée de l'adresse aussitôt lue
function cleRecue(){
  const m=location.hash.match(/^#appareil-(.+)$/);if(!m)return null;
  history.replaceState(null,'',location.pathname+location.search);return decodeURIComponent(m[1]);
}
async function relierAppareil(c){
  try{etat='';code=0;await S.activer(c);toast('Appareil relié : tout se synchronise tout seul')}
  catch(x){toast(x.code===401?"La clé du QR code n'est plus valide.":'Appareil non relié. Scanne à nouveau le QR code.')}
  barre();
}
$('howx').onclick=()=>$('how').close();
$('reset').onclick=()=>{
  if(!confirm(estPl()?'Effacer tes changements non mis en ligne sur toutes les playlists ?':'Effacer tes changements non mis en ligne ?'))return;
  S.annuler(fichier());$('toast').hidden=true;ouvrir();
};

// Playlists
$('padd').onsubmit=async e=>{
  e.preventDefault();$('perr').textContent='Recherche de la playlist…';$('pgo').disabled=true;
  try{
    const id=await S.ajouter($('plink').value);
    $('plink').value='';$('pdlg').close();location.hash='playlist-'+id;drawTabs();
  }catch(x){
    $('perr').textContent=x.message==='lien'?"Colle le lien complet de la playlist, avec /playlist/ suivi d'un numéro.":'Playlist introuvable. Vérifie le lien et que la playlist est publique sur Deezer.';
  }
  $('pgo').disabled=false;
};
$('pclose').onclick=()=>$('pdlg').close();
$('retire').onclick=()=>{
  if(!confirm('Retirer cette playlist et son classement ?'))return;
  S.retirer(vue);location.hash='';
};

// Des changements faits ailleurs viennent d'être récupérés
async function rafraichir(){
  const v=vue;if(!pret)return;
  if(estPl()&&!S.playlists().some(p=>p.id===v))return ouvrir();
  const l=estPl()?await S.aClasser(v).catch(()=>[]):[];
  if(vue!==v)return;songs=[...S.classes(v),...l];drawTabs();draw();
}
async function ouvrir(){
  const id=location.hash.replace('#playlist-','');
  const v=vue=S.playlists().some(p=>p.id===id)?id:'musiques',pl=estPl();
  if($('dlg').open)$('dlg').close();
  pret=!pl;note=pl?'Lecture de la playlist chez Deezer…':'';montre=PAS;songs=S.classes(v);
  $('title').value='';$('title').placeholder=pl?'Chercher un titre ou un artiste':'Ajouter une musique';
  $('title').setAttribute('aria-label',$('title').placeholder);
  $('go').hidden=$('pick').hidden=pl;$('retire').hidden=!pl;
  $('help').textContent=pl?'Glisse un morceau dans une catégorie, ou touche-le pour le ranger. Les nouveaux titres de la playlist Deezer arrivent seuls dans « À classer ».':'Glisse un morceau pour le changer de catégorie, ou touche-le pour le déplacer, le renommer ou le supprimer.';
  drawTabs();draw();
  if(!pl)return;
  try{
    const l=await S.aClasser(v,(a,t)=>{if(vue===v){note=`${a} titres lus sur ${t}…`;$('count').textContent=note}});
    if(vue!==v)return;
    songs=[...S.classes(v),...l];note='';
  }catch{if(vue!==v)return;note='Deezer ne répond pas : seuls les morceaux classés sont affichés.'}
  pret=true;draw();
}
const recue=cleRecue();
addEventListener('hashchange',()=>{const c=cleRecue();if(c)relierAppareil(c);else ouvrir()});
drawPick();draw();
S.demarrer((e,c)=>{etat=e;code=c||0;barre()},rafraichir).then(()=>{ouvrir();if(recue)relierAppareil(recue)},()=>{note='Impossible de charger la liste. Recharge la page.';draw()});
}
