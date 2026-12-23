// musiques.json est la liste en ligne, lue par tout le monde.
// Les changements faits sur la page restent dans le navigateur (localStorage)
// jusqu'à ce qu'on colle la nouvelle liste dans musiques.json sur GitHub.
{
const CLE='tierlist-musique';
const RANGS=['S+','S','A+','A','B','C','D','E','?'];
const $=i=>document.getElementById(i);
let enLigne=[],liste=new Map(),ecoute=()=>{};

// { "S+": ["titre", ...], ... } <-> liste de morceaux
const versListe=o=>RANGS.flatMap(r=>(o[r]||[]).map((title,i)=>({id:r+'-'+i,title:String(title),tier:r,order:i+1})));
const versTexte=l=>{
  const o={};
  for(const r of RANGS){
    const t=l.filter(s=>s.tier===r).sort((a,b)=>a.order-b.order||(a.id<b.id?-1:1)).map(s=>s.title);
    if(t.length||r!=='?')o[r]=t;
  }
  return JSON.stringify(o,null,2)+'\n';
};
const actuelle=()=>[...liste.values()];
const prevenir=()=>{
  $('sync').hidden=versTexte(actuelle())===versTexte(enLigne);
  ecoute({docs:actuelle().map(s=>({id:s.id,data:()=>s})),metadata:{fromCache:false}});
};
const charger=l=>{liste=new Map(l.map(s=>[s.id,s]))};
const garder=()=>{
  if(versTexte(actuelle())===versTexte(enLigne))localStorage.removeItem(CLE);
  else localStorage.setItem(CLE,JSON.stringify(actuelle()));
};
const changer=async f=>{
  const avant=new Map(liste);f();
  try{garder()}catch(e){liste=avant;throw e}
  prevenir();
};

window.stockage={async ouvrir(){
  try{
    const r=await fetch('musiques.json',{cache:'no-store'});
    if(!r.ok)throw 0;
    enLigne=versListe(await r.json());
  }catch{return null}
  charger(enLigne);
  try{const l=JSON.parse(localStorage.getItem(CLE));if(Array.isArray(l))charger(l);garder()}catch{}
  return{
    doc:p=>{const id=p.slice(6);return{
      set:v=>changer(()=>liste.set(id,{id,...v})),
      delete:()=>changer(()=>liste.delete(id))}},
    collection:()=>({onSnapshot:f=>{ecoute=f;prevenir()}})
  };
}};

const compte=location.hostname.split('.')[0],depot=location.pathname.split('/')[1];
$('gh').href=`https://github.com/${compte}/${depot}/edit/main/musiques.json`;
$('pub').onclick=async()=>{
  $('json').value=versTexte(actuelle());$('how').showModal();
  try{await navigator.clipboard.writeText($('json').value)}catch{$('json').select()}
};
$('howx').onclick=()=>$('how').close();
$('reset').onclick=()=>{
  if(confirm('Effacer tes changements non mis en ligne ?'))changer(()=>charger(enLigne)).catch(()=>{});
};
}
