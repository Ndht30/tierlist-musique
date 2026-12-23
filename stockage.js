// Deux fichiers en ligne, lus par tout le monde :
//   musiques.json  : notre tierlist
//   playlists.json : une tierlist par playlist Deezer (seuls les morceaux classés y sont ;
//                    les autres sont lus chez Deezer à chaque ouverture et vont dans « À classer »)
// Les changements faits sur la page restent dans le navigateur (localStorage)
// jusqu'à ce qu'on colle la nouvelle version du fichier sur GitHub.
{
const CLES={musiques:'tierlist-musique',playlists:'tierlist-playlists'};
const RANGS=['S+','S','A+','A','B','C','D','E'];
const enLigne={musiques:'',playlists:''};
let musiques=[],enLigneMusiques=[],playlists=[],enLignePlaylists=[];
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
  if(texte(f)===enLigne[f])localStorage.removeItem(CLES[f]);
  else localStorage.setItem(CLES[f],JSON.stringify(f==='musiques'?musiques:playlists));
};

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
  async demarrer(){
    const lire=async f=>{const r=await fetch(f+'.json',{cache:'no-store'});if(!r.ok)throw new Error(f);return r.json()};
    const [m,p]=await Promise.all([lire('musiques'),lire('playlists')]);
    enLigneMusiques=depuisMusiques(m);enLigne.musiques=texteMusiques(enLigneMusiques);
    enLignePlaylists=p;enLigne.playlists=textePlaylists(p);
    this.recharger();
    const lm=lireLocal(CLES.musiques),lp=lireLocal(CLES.playlists);
    if(Array.isArray(lm))musiques=lm;
    if(Array.isArray(lp))playlists=lp;
    try{garder('musiques');garder('playlists')}catch{}
  },
  recharger(){musiques=enLigneMusiques.map(s=>({...s}));playlists=JSON.parse(JSON.stringify(enLignePlaylists))},
  playlists:()=>playlists.map(p=>({id:p.id,nom:p.nom})),
  modifie:f=>texte(f)!==enLigne[f],
  texte,
  annuler(f){
    if(f==='musiques')musiques=enLigneMusiques.map(s=>({...s}));
    else playlists=JSON.parse(JSON.stringify(enLignePlaylists));
    garder(f);
  },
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
  },
  async ajouter(lien){
    const id=(lien.match(/playlist\/(\d+)/)||lien.trim().match(/^(\d+)$/)||[])[1];
    if(!id)throw new Error('lien');
    if(!playlists.some(p=>p.id===id)){
      const r=await deezer('playlist/'+id);
      playlists.push({id,nom:String(r.title),rangs:{}});garder('playlists');
    }
    return id;
  },
  retirer(id){playlists=playlists.filter(p=>p.id!==id);garder('playlists')},
  extrait:async s=>(await deezer('track/'+s.id.slice(1))).preview
};
}
