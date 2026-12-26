// Les données sont dans la branche « donnees » du dépôt, lues par tout le monde :
//   musiques.json  : notre tierlist
//   playlists.json : une tierlist par playlist Deezer (seuls les morceaux classés y sont ;
//                    les autres sont lus chez Deezer à chaque ouverture et vont dans « À classer »)
// Avec une clé GitHub enregistrée dans le navigateur, chaque changement est envoyé tout seul.
// Sans clé, les changements restent dans ce navigateur (localStorage).
// La clé ne doit JAMAIS être écrite dans ce dépôt, qui est public.
{
const CLES={musiques:'tierlist-musique',playlists:'tierlist-playlists'};
const RANGS=['S+','S','A+','A','B','C','D','E'];
const enLigne={musiques:'',playlists:''};
let musiques=[],enLigneMusiques=[],playlists=[],enLignePlaylists=[];
const local=/^(localhost|127\.)/.test(location.hostname);
const DEPOT=local?'Ndht30/tierlist-musique':location.hostname.split('.')[0]+'/'+location.pathname.split('/')[1];
const BRANCHE='donnees',CLE_API='tierlist-cle-github',sha={};
let cleApi=null,minuteur,envoiEnCours=null,surEtat=()=>{},surFusion=()=>{};
try{cleApi=localStorage.getItem(CLE_API)}catch{}
const cachePool=new Map();

const lireLocal=c=>{try{return JSON.parse(localStorage.getItem(c))}catch{return null}};
const trier=(l,r)=>l.filter(s=>s.tier===r).sort((a,b)=>a.order-b.order||(a.id<b.id?-1:1));
const cle=(t,a)=>(t+'|'+(a||'')).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();

const depuisMusiques=o=>[...RANGS,'?'].flatMap(r=>(o[r]||[]).map((title,i)=>({id:r+'-'+i,title:String(title),tier:r,order:i+1})));
const texteMusiques=l=>{
  const o={};
  for(const r of [...RANGS,'?']){const t=trier(l,r).map(s=>s.title);if(t.length||r!=='?')o[r]=t}
  return JSON.stringify(o,null,2)+'\n';
};
const textePlaylists=l=>JSON.stringify(l,null,2)+'\n';
const texte=f=>f==='musiques'?texteMusiques(musiques):textePlaylists(playlists);
const garder=f=>{
  const base=CLES[f]+'-base';
  if(texte(f)===enLigne[f]){localStorage.removeItem(CLES[f]);localStorage.removeItem(base)}
  else{localStorage.setItem(CLES[f],JSON.stringify(f==='musiques'?musiques:playlists));localStorage.setItem(base,enLigne[f])}
};
const poserEnLigne=(f,o)=>{
  if(f==='musiques'){enLigneMusiques=depuisMusiques(o);enLigne[f]=texteMusiques(enLigneMusiques)}
  else{enLignePlaylists=o;enLigne[f]=textePlaylists(o)}
};
const copieEnLigne=f=>{
  if(f==='musiques')musiques=enLigneMusiques.map(s=>({...s}));
  else playlists=JSON.parse(JSON.stringify(enLignePlaylists));
};

// Si le fichier en ligne a changé ailleurs : on part de la version en ligne et on y rejoue
// seulement ce qui a changé ici depuis « base ».
function rejouer(rangsBase,rangsIci,rangsLa,cleDe){
  const plat=o=>new Map(Object.entries(o||{}).flatMap(([r,l])=>l.map(x=>[cleDe(x),{r,x}])));
  const b=plat(rangsBase),i=plat(rangsIci),l=plat(rangsLa);
  for(const k of new Set([...b.keys(),...i.keys()])){
    if(b.get(k)?.r===i.get(k)?.r||l.get(k)?.r===i.get(k)?.r)continue;
    l.delete(k);if(i.has(k))l.set(k,i.get(k));
  }
  const o={};for(const {r,x} of l.values())(o[r]??=[]).push(x);
  return o;
}
function fusionner(f,base,ici,la){
  if(f==='musiques')return rejouer(base,ici,la,x=>x);
  const par=l=>new Map(l.map(p=>[p.id,p])),b=par(base),i=par(ici),l=par(la);
  for(const id of new Set([...b.keys(),...i.keys()])){
    if(!i.has(id)){l.delete(id);continue}
    if(!l.has(id)){if(!b.has(id))l.set(id,i.get(id));continue}
    l.set(id,{...l.get(id),rangs:rejouer(b.get(id)?.rangs,i.get(id).rangs,l.get(id).rangs,x=>x.id)});
  }
  return[...l.values()];
}
function appliquerFusion(f,base){
  const m=fusionner(f,JSON.parse(base),JSON.parse(texte(f)),JSON.parse(enLigne[f]));
  if(f==='musiques')musiques=depuisMusiques(m);else playlists=m;
}

const api=async(chemin,opt={})=>{
  const r=await fetch('https://api.github.com/repos/'+DEPOT+chemin,{cache:'no-store',...opt,headers:{...(cleApi&&{Authorization:'Bearer '+cleApi}),Accept:'application/vnd.github+json'}});
  if(!r.ok){const e=new Error('github');e.code=r.status;throw e}
  return r.json();
};
const versB64=t=>{let b='';for(const o of new TextEncoder().encode(t))b+=String.fromCharCode(o);return btoa(b)};
const deB64=t=>new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\s/g,'')),c=>c.charCodeAt(0)));
async function lire(f,ref=BRANCHE){
  try{
    const r=await api(`/contents/${f}.json?ref=${ref}`);sha[f]=r.sha;return JSON.parse(deB64(r.content));
  }catch(e){if(cleApi)surEtat('erreur',e.code)}
  // Secours (limite de GitHub atteinte sans clé) : copie publique, en retard de quelques minutes au plus
  const r=await fetch(`https://raw.githubusercontent.com/${DEPOT}/${BRANCHE}/${f}.json`,{cache:'no-store'});
  if(!r.ok)throw new Error(f);return r.json();
}
async function envoyer(f){
  for(let essai=0;essai<3;essai++){
    if(!sha[f]||essai){
      const base=enLigne[f];poserEnLigne(f,await lire(f));
      if(!sha[f])throw Object.assign(new Error('github'),{code:0});
      if(base!==enLigne[f]){appliquerFusion(f,base);garder(f);surFusion()}
    }
    const t=texte(f);if(t===enLigne[f])return;
    try{
      const r=await api('/contents/'+f+'.json',{method:'PUT',body:JSON.stringify({message:'Mise à jour de '+f,content:versB64(t),sha:sha[f],branch:BRANCHE})});
      sha[f]=r.content.sha;version=r.commit?.sha;poserEnLigne(f,JSON.parse(t));garder(f);return;
    }catch(e){if(e.code!==409&&e.code!==422)throw e;delete sha[f]}
  }
  throw new Error('conflit');
}
const enAttente=()=>['musiques','playlists'].filter(f=>texte(f)!==enLigne[f]);
function envoyerTout(){
  clearTimeout(minuteur);
  if(!cleApi||!enAttente().length)return envoiEnCours??Promise.resolve(true);
  return envoiEnCours??=(async()=>{
    surEtat('envoi');
    try{for(const f of enAttente())await envoyer(f);surEtat('ok');return true}
    catch(e){surEtat('erreur',e.code);return false}
    finally{envoiEnCours=null;if(enAttente().length&&cleApi)programmer(15000)}
  })();
}
function programmer(ms=1500){clearTimeout(minuteur);if(cleApi)minuteur=setTimeout(envoyerTout,ms)}
document.addEventListener('visibilitychange',()=>{if(document.hidden)envoyerTout()});
addEventListener('online',()=>envoyerTout().then(verifier));

// Reprend tout seul ce qui a été changé sur un autre appareil
let version=null,verif=false,derniere=0;
async function verifier(){
  if(verif||envoiEnCours||document.hidden||!navigator.onLine)return;
  verif=true;derniere=Date.now();
  try{
    const v=(await api('/git/ref/heads/'+BRANCHE)).object.sha;
    if(v!==version&&!envoiEnCours){
      let change=false;
      for(const f of ['musiques','playlists']){
        const o=await lire(f,v),base=enLigne[f],propre=texte(f)===base;
        poserEnLigne(f,o);if(enLigne[f]===base)continue;
        propre?copieEnLigne(f):appliquerFusion(f,base);garder(f);change=true;
      }
      version=v;if(change)surFusion();
    }
    if(cleApi)surEtat('ok');
  }catch(e){if(cleApi&&[401,403,404].includes(e.code))surEtat('erreur',e.code)}
  finally{verif=false}
}
// Avec la clé : toutes les 10 s. Sans clé, GitHub limite à 60 lectures par heure : toutes les 3 min.
setInterval(()=>{if(Date.now()-derniere>=(cleApi?9500:180000))verifier()},2000);
for(const x of ['focus','visibilitychange'])addEventListener(x,()=>{if(Date.now()-derniere>(cleApi?2000:60000))verifier()},true);

// Deezer n'autorise pas fetch() depuis un autre site, mais propose le JSONP.
let n=0;
const deezer=chemin=>new Promise((ok,non)=>{
  const nom='dz'+(++n),s=document.createElement('script');
  const fin=()=>{clearTimeout(t);s.remove();window[nom]=()=>{}};
  const t=setTimeout(()=>{fin();non(new Error('delai'))},15000);
  window[nom]=r=>{fin();r&&!r.error?ok(r):non(new Error(r?.error?.message||'deezer'))};
  s.onerror=()=>{fin();non(new Error('reseau'))};
  s.src='https://api.deezer.com/'+chemin+(chemin.includes('?')?'&':'?')+'output=jsonp&callback='+nom;
  document.head.append(s);
});
async function pool(id,avance){
  if(cachePool.has(id))return cachePool.get(id);
  const tout=[];
  for(;;){
    const r=await deezer(`playlist/${id}/tracks?limit=500&index=${tout.length}`);
    tout.push(...r.data);avance?.(tout.length,r.total);
    if(!r.data.length||tout.length>=r.total)break;
  }
  const l=tout.map((t,i)=>({id:'d'+t.id,title:String(t.title),artist:String(t.artist?.name??''),cover:t.album?.cover_medium,tier:'?',order:i+1}));
  cachePool.set(id,l);return l;
}

window.stockage={
  async demarrer(etat,fusion){
    surEtat=etat;surFusion=fusion;
    await this.charger();derniere=Date.now();
    // Un autre onglet vient d'enregistrer : on reprend sa version
    let t;addEventListener('storage',e=>{
      if(e.key===CLE_API)cleApi=e.newValue;
      else if(!Object.values(CLES).includes(e.key))return;
      clearTimeout(t);t=setTimeout(()=>this.charger().then(()=>surFusion(),()=>{}),400);
    });
  },
  async charger(){
    for(const f of ['musiques','playlists'])poserEnLigne(f,await lire(f)),copieEnLigne(f);
    for(const f of ['musiques','playlists']){
      const l=lireLocal(CLES[f]);if(!Array.isArray(l))continue;
      if(f==='musiques')musiques=l;else playlists=l;
      try{const base=localStorage.getItem(CLES[f]+'-base')||(f==='musiques'?'{}':'[]');if(base!==enLigne[f])appliquerFusion(f,base);garder(f)}catch{}
    }
    if(cleApi&&enAttente().length)programmer(500);
  },
  automatique:()=>!!cleApi,
  async activer(cle){
    const avant=cleApi;cleApi=cle.trim();
    try{
      await api('/git/blobs',{method:'POST',body:JSON.stringify({content:'test',encoding:'utf-8'})}); // vérifie le droit d'écriture
      localStorage.setItem(CLE_API,cleApi);
    }catch(e){cleApi=avant;throw e}
    delete sha.musiques;delete sha.playlists;derniere=0;
    return envoyerTout();
  },
  desactiver(){cleApi=null;clearTimeout(minuteur);localStorage.removeItem(CLE_API)},
  // Adresse à ouvrir sur un autre appareil pour le relier (la partie après # n'est envoyée à aucun serveur)
  lienAppareil:()=>location.origin+location.pathname+'#appareil-'+encodeURIComponent(cleApi),
  reessayer:envoyerTout,
  playlists:()=>playlists.map(p=>({id:p.id,nom:p.nom})),
  modifie:f=>texte(f)!==enLigne[f],
  annuler(f){copieEnLigne(f);garder(f)},
  // Morceaux d'une vue : 'musiques' ou l'identifiant d'une playlist
  classes(v){
    if(v==='musiques')return musiques.map(s=>({...s}));
    const p=playlists.find(x=>x.id===v);
    return RANGS.flatMap(r=>(p?.rangs[r]||[]).map((s,i)=>({id:'d'+s.id,title:s.titre,artist:s.artiste,tier:r,order:i+1})));
  },
  async aClasser(v,avance){
    const deja=this.classes(v),ids=new Set(deja.map(s=>s.id)),vus=new Set(deja.map(s=>cle(s.title,s.artist)));
    return(await pool(v,avance)).filter(s=>{
      const k=cle(s.title,s.artist);
      if(ids.has(s.id)||vus.has(k))return false;
      vus.add(k);return true}).map(s=>({...s}));
  },
  enregistrer(v,songs){
    if(v==='musiques'){
      const avant=musiques;musiques=songs.map(({id,title,tier,order})=>({id,title,tier,order}));
      try{garder('musiques')}catch(e){musiques=avant;throw e}
    }else{
      const p=playlists.find(x=>x.id===v),avant=p.rangs;p.rangs={};
      for(const r of RANGS){const l=trier(songs,r);if(l.length)p.rangs[r]=l.map(s=>({id:Number(s.id.slice(1)),titre:s.title,artiste:s.artist}))}
      try{garder('playlists')}catch(e){p.rangs=avant;throw e}
    }
    programmer();
  },
  async ajouter(lien){
    const id=(lien.match(/playlist\/(\d+)/)||lien.trim().match(/^(\d+)$/)||[])[1];
    if(!id)throw new Error('lien');
    if(!playlists.some(p=>p.id===id)){
      const r=await deezer('playlist/'+id);
      playlists.push({id,nom:String(r.title),rangs:{}});garder('playlists');programmer();
    }
    return id;
  },
  retirer(id){playlists=playlists.filter(p=>p.id!==id);garder('playlists');programmer()},
  extrait:async s=>(await deezer('track/'+s.id.slice(1))).preview
};
}
