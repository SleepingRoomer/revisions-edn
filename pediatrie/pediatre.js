/* Pedialogical (#pediatrie, 16/12/2026) : l'enfant par âge (22/12/2026), puis six ateliers sur ses repères.
   Module chargé à la demande par pedView() dans index.html. Contenu : pediatrie/contenu.json (ateliers), pediatrie/reperes.json (page par âge).
   Une case vide de reperes.json se dit à l'écran : la fiche ne donne rien à cet âge, on n'invente pas.
   Aucune question ne demande « est-ce normal ? » : l'étudiant produit toujours quelque chose (un âge, une prédiction, un réglage, un ordre, un cas, une réponse).
   Les scores restent sur l'appareil (localStorage), rien n'est envoyé. */
(function(){
"use strict";
var D=null,R=null,CLE="thalamus_ped_v1",vues={},etatCharge="";
var ATELIERS=[
  {id:"curseurs",t:"Deux curseurs",s:"L'âge habituel, et l'âge où l'on s'inquiète.",d:"3 min",f:curseurs},
  {id:"salle",t:"La salle d'attente",s:"Range les enfants par âge, puis compare-en deux.",d:"4 min",f:salle},
  {id:"age",t:"Quel âge a cet enfant ?",s:"Il entre sans âge. Estime-le, puis trouve l'intrus.",d:"6 min",f:devine},
  {id:"grandit",t:"L'enfant qui grandit",s:"Inès revient à chaque révision. Annonce ce qui a changé.",d:"6 min",f:grandit},
  {id:"parent",t:"Réponds au parent",s:"Écris ta réponse, puis compare-la à la grille.",d:"5 min",f:parent},
  {id:"fabrique",t:"Fabrique un enfant",s:"Compose un enfant qui va bien. Puis rends-le inquiétant.",d:"4 min",f:fabrique}
];

/* ---------- utilitaires ---------- */
function el(html){var t=document.createElement("template");t.innerHTML=html.trim();return t.content.firstChild}
function q(root,s){return root.querySelector(s)}
function qa(root,s){return Array.prototype.slice.call(root.querySelectorAll(s))}
function age(m){return m<24?m+" mois":(m%12?Math.floor(m/12)+" ans "+(m%12)+" mois":(m/12)+" ans")}
function nb(x){return String(x).replace(".",",")}
function lire(){try{return JSON.parse(localStorage.getItem(CLE)||"{}")}catch(e){return {}}}
function noter(id,pts,max){var s=lire();if(!s[id]||pts/max>=s[id][0]/s[id][1])s[id]=[pts,max];try{localStorage.setItem(CLE,JSON.stringify(s))}catch(e){}}
function bilan(cls,html){return '<div class="pv-bilan '+cls+'">'+html+"</div>"}
function fil(n,i){var h='<div class="pv-fil" aria-hidden="true">';for(var k=0;k<n;k++)h+='<i class="'+(k<i?"fait":k===i?"ici":"")+'"></i>';return h+"</div>"}

var CSS=".pv{max-width:860px;margin:0}.pv *{box-sizing:border-box}"
+".pv-tuile h3{margin:0 0 2px;font-size:16px;font-weight:700}.pv-tuile p{margin:0;font-size:13.5px;color:var(--ink-2);line-height:1.45}"
+".pv-carte{background:var(--surface);border:1px solid var(--line);border-radius:var(--r);padding:22px 24px;margin-top:14px}"
+".pv-carte h2{font-size:19px;margin:0 0 4px}.pv-principe{color:var(--ink-2);font-size:14.5px;margin:0 0 14px;line-height:1.5}"
+".pv-h{font-size:12.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--lab);font-weight:700;margin:20px 0 9px}"
+".pv-fil{display:flex;gap:5px;margin:0 0 16px}.pv-fil i{flex:1;height:5px;border-radius:99px;background:var(--surface-2)}.pv-fil i.fait{background:var(--st-ok)}.pv-fil i.ici{background:var(--blue)}"
+".pv-ind{display:block;width:100%;text-align:left;font:inherit;color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:11px 14px;margin-bottom:8px;line-height:1.45}"
+"button.pv-ind{cursor:pointer}button.pv-ind:hover:not(:disabled){border-color:var(--blue)}button.pv-ind:disabled{cursor:default}"
+".pv-ind.juste{border-color:var(--st-ok);background:var(--ok-soft)}.pv-ind.faux{border-color:var(--bad);background:var(--bad-soft)}.pv-ind.choisi{border-color:var(--blue);background:var(--sky);color:var(--sky-ink)}"
+".pv-rang{display:inline-flex;width:24px;height:24px;align-items:center;justify-content:center;border-radius:50%;background:var(--bar);color:var(--bar-ink);font-size:13px;font-weight:700;margin-right:9px}"
+".pv-go{font:inherit;font-weight:700;font-size:15px;background:var(--bar);color:var(--bar-ink);border:0;border-radius:12px;padding:12px 22px;cursor:pointer;margin-top:12px}.pv-go:disabled{opacity:.4;cursor:not-allowed}"
+".pv-lien{font:inherit;font-size:14px;background:none;border:0;color:var(--accent);text-decoration:underline;cursor:pointer;padding:8px 0;margin-left:14px}"
+".pv-lecture{font-size:28px;font-weight:800;letter-spacing:-.01em;margin:2px 0 6px}"
+".pv input[type=range]{width:100%;accent-color:var(--blue);height:28px}"
+".pv-bilan{border-radius:12px;padding:12px 15px;margin:10px 0;line-height:1.5;font-size:14.5px}.pv-bilan.ok{background:var(--ok-soft)}.pv-bilan.ko{background:var(--bad-soft)}.pv-bilan.info{background:var(--sky);color:var(--sky-ink)}.pv-bilan b{font-size:17px}"
+".pv-bulle{background:var(--sky);color:var(--sky-ink);border-radius:14px 14px 14px 3px;padding:12px 16px;margin:6px 0 12px;line-height:1.5}"
+".pv-ctx{font-size:14px;color:var(--ink-2);margin:0 0 6px}"
+".pv-etapes{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 14px}.pv-etapes span{font-size:12.5px;padding:3px 11px;border-radius:99px;border:1px solid var(--line);color:var(--ink-3)}.pv-etapes span.ici{border-color:var(--blue);background:var(--sky);color:var(--sky-ink);font-weight:700}.pv-etapes span.fait{color:var(--ok);border-color:var(--st-ok)}"
+".pv-case{display:flex;gap:10px;align-items:flex-start;border:1px solid var(--line);border-radius:12px;padding:10px 14px;margin-bottom:7px;cursor:pointer;line-height:1.45}.pv-case input{margin-top:4px;accent-color:var(--blue)}"
+".pv-case.juste{border-color:var(--st-ok);background:var(--ok-soft)}.pv-case.faux{border-color:var(--bad);background:var(--bad-soft)}.pv-case small{display:block;color:var(--ink-2);font-size:13px}"
+".pv-champ{margin-bottom:14px}.pv-champ>span{display:block;font-weight:700;margin-bottom:5px}.pv-champ small{display:block;color:var(--ink-2);font-size:13px;margin-top:4px}"
+".pv input[type=number],.pv select,.pv textarea{font:inherit;color:var(--ink);background:var(--surface);border:1px solid var(--line-strong);border-radius:10px;padding:9px 12px}"
+".pv select,.pv textarea{width:100%}.pv textarea{min-height:110px;line-height:1.5;resize:vertical}"
+".pv-cur{border:1px solid var(--line);border-radius:12px;padding:13px 15px;margin-bottom:10px}.pv-cur .quoi{font-weight:700;margin-bottom:4px}"
+".pv-cur .l{display:grid;grid-template-columns:170px 1fr 74px;gap:10px;align-items:center;font-size:14px}.pv-cur .l b{text-align:right;font-variant-numeric:tabular-nums}"
+".pv-cur .v{font-size:13.5px;color:var(--ink-2);margin-top:8px;line-height:1.5}"
+".pv-regle{position:relative;height:26px;margin:10px 0 2px;border-radius:8px;background:var(--surface-2)}.pv-regle i{position:absolute;top:0;bottom:0;border-radius:8px;background:var(--sky-2);opacity:.7}.pv-regle u{position:absolute;top:-3px;bottom:-3px;width:3px;background:var(--bad);border-radius:2px}"
+".pv-deux{display:grid;grid-template-columns:1fr 1fr;gap:10px}"
+".pv svg.pv-courbe{max-width:100%;height:auto;display:block;margin:6px 0}"
+".pv-pied{font-size:13px;color:var(--ink-3);margin-top:22px;line-height:1.5}"
+"@media(max-width:640px){.pv-carte{padding:18px 16px}.pv-cur .l{grid-template-columns:1fr 70px}.pv-cur .l span{grid-column:1/3}.pv-deux{grid-template-columns:1fr}.pv-lien{margin-left:0;display:block}}";

/* ---------- accueil : l'enfant par âge (22/12/2026) ----------
   Largeurs mesurées sur le bloc (container), pas sur l'écran : le dictionnaire peut être ouvert à côté. Le bloc bleu garde ses couleurs dans les deux thèmes. */
var CSSP=".pd{container-type:inline-size;--pd-doux:var(--u-soft,var(--surface-2));--pd-ciel:var(--u-sky,var(--sky));--pd-rose:#f3b6d3;--pd-bande:#6f8fcf}.pd *{box-sizing:border-box;min-width:0}.pd>*+*{margin-top:26px}.pd h1,.pd h2,.pd h3,.pd p{margin:0}.pd ul{list-style:none;margin:0;padding:0}.pd button{font:inherit;color:inherit;cursor:pointer}.pd svg{flex:none;display:block}.pd h1{font-size:clamp(28px,4vw,42px);line-height:1.1;letter-spacing:-.025em}.pd h2{font-size:21px;line-height:1.25;letter-spacing:-.01em}.pd .pd-s{color:var(--ink-2);font-size:14.5px}.pd .pd-lu{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.pd .pd-combien{border:0;background:none;padding:0;min-height:44px;font-weight:600;color:#fff;text-decoration:underline;text-underline-offset:3px}.pd .pd-id{display:flex;gap:18px;align-items:center;flex-wrap:wrap}.pd .pd-id .pd-mq{width:68px;height:68px;border-radius:22px;background:var(--pd-rose);color:#16213a;display:grid;place-items:center;flex:none}.pd .pd-id .pd-n{flex:1 1 300px}.pd .pd-id .pd-n p{margin-top:4px;font-size:16.5px;color:var(--ink-2)}.pd .pd-ch{position:relative;flex:0 1 370px}.pd .pd-ch svg{position:absolute;left:16px;top:17px;color:var(--ink-2);pointer-events:none}.pd .pd-ch input{width:100%;height:54px;border-radius:16px;border:0;background:var(--pd-doux);color:var(--ink);padding:0 16px 0 48px;font:500 16px var(--font)}.pd .pd-ch input::placeholder{color:var(--ink-2);opacity:1}"
+".pd .pd-res{background:var(--pd-doux);border-radius:20px;padding:10px}.pd .pd-res button{display:flex;gap:14px;align-items:center;width:100%;min-height:48px;padding:8px 12px;border:0;border-radius:12px;background:none;text-align:left}.pd .pd-res button:hover{background:var(--pd-ciel)}.pd .pd-res i{font-style:normal;font-weight:700;flex:none;width:86px}.pd .pd-res .pd-al{color:var(--bad)}.pd .pd-res p{padding:10px 12px}.pd .pd-enf h2{color:#fff}.pd .pd-enf{scroll-margin-top:84px;background:#1e3870;color:#fff;border-radius:28px;overflow:hidden}.pd .pd-enf :focus-visible{outline-color:#fff}"
+".pd .pd-ages{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));align-items:end;padding:22px 20px 0;border-bottom:1px solid #ffffff2e}.pd .pd-ages button{border:0;background:none;padding:0 0 11px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:9px;height:122px;font-weight:600;font-size:14px;color:#c9d6f0;position:relative;border-radius:12px 12px 0 0}.pd .pd-ages img{display:block;opacity:.62;transition:opacity .15s}.pd .pd-ages button:hover img,.pd .pd-ages [aria-selected=true] img{opacity:1}.pd .pd-ages button:hover{color:#fff}.pd .pd-ages [aria-selected=true]{color:#fff}.pd .pd-ages [aria-selected=true]:after{content:'';position:absolute;left:14%;right:14%;bottom:-1px;height:4px;border-radius:4px 4px 0 0;background:var(--pd-rose)}.pd .pd-fic{--H:325px;--W:380px;display:grid;grid-template-columns:minmax(0,390px) minmax(0,1fr);gap:12px 34px;padding:26px 34px 30px 26px}"
+".pd .pd-gr{display:flex;flex-direction:column;align-items:center}.pd .pd-gr .pd-im{height:330px;display:flex;align-items:flex-end;justify-content:center;width:100%}.pd .pd-gr img{height:min(calc(var(--H)*var(--f)),calc(var(--W)/var(--r)));width:auto;display:block;filter:drop-shadow(0 16px 12px #0c1a3a59)}.pd .pd-gr dl{margin:22px 0 0;display:flex;flex-wrap:wrap;gap:8px;justify-content:center}.pd .pd-gr dl div{background:#ffffff17;border-radius:14px;padding:9px 15px;text-align:center}.pd .pd-gr dt{font-size:13px;color:#c9d6f0}.pd .pd-gr dd{margin:0;font-weight:700;line-height:1.3}"
+".pd .pd-tt{display:flex;gap:10px 16px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap}.pd .pd-tt h2{font-size:clamp(28px,3.4vw,38px);line-height:1.1;letter-spacing:-.02em}.pd .pd-tt p{color:#c9d6f0;font-size:17px;margin-top:4px}.pd .pd-md{display:flex;padding:4px;border-radius:14px;background:#ffffff17}.pd .pd-md button{min-height:40px;border:0;border-radius:10px;background:none;padding:0 14px;font-weight:600;font-size:14.5px;color:#fff}.pd .pd-md [aria-pressed=true]{background:#fff;color:#16213a}"
+".pd .pd-dom{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:18px}.pd .pd-dom>*{background:#ffffff14;border-radius:18px;padding:14px 17px 15px;border:0;color:#fff;text-align:left;display:block;width:100%}.pd .pd-dom h3{font-size:14px;color:#c9d6f0;font-weight:600;margin-bottom:4px}.pd .pd-dom li{line-height:1.4;font-weight:500}.pd .pd-dom li+li{margin-top:5px}.pd .pd-dom .pd-vide{color:#c9d6f0}.pd .pd-dom .pd-vac{background:#fff;color:#16213a}.pd .pd-dom .pd-vac h3,.pd .pd-dom .pd-vac .pd-vide{color:#586277}.pd .pd-dom .pd-vac .pd-e{font-size:14px;color:#586277;margin-top:7px}.pd .pd-dom .pd-ale{background:#f9d6d6;color:#5d1714}.pd .pd-dom .pd-ale h3,.pd .pd-dom .pd-ale .pd-vide{color:#7d2420}.pd .pd-dom .pd-cache{min-height:84px;cursor:pointer;display:flex;flex-direction:column;justify-content:center}.pd .pd-dom .pd-cache:hover{filter:brightness(1.12)}.pd .pd-dom .pd-cache span{font-weight:600;text-decoration:underline;text-underline-offset:3px}.pd .pd-pn{display:flex;justify-content:space-between;gap:10px;margin-top:16px}.pd .pd-pn button{min-width:52px;white-space:nowrap;border:0;background:none;min-height:44px;font-weight:600;padding:0;text-decoration:underline;text-underline-offset:3px;text-decoration-color:#ffffff66}.pd .pd-pn button:disabled{visibility:hidden}.pd .pd-hd{display:flex;align-items:baseline;gap:4px 14px;flex-wrap:wrap}"
+".pd .pd-atl{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:14px}.pd .pd-atl a{display:flex;flex-direction:column;text-decoration:none;background:var(--pd-doux);border-radius:22px;overflow:hidden;transition:background .15s}.pd .pd-atl a:hover{background:var(--pd-ciel)}"
+".pd .pd-vi{height:138px;background:#1e3870;display:flex;align-items:flex-end;justify-content:center;gap:16px;padding:14px 16px 0;overflow:hidden;position:relative;color:#fff}.pd .pd-vi img{display:block}.pd .pd-vi .pd-q{font-weight:700;font-size:58px;line-height:1;align-self:center;color:var(--pd-rose)}.pd .pd-vi .pd-bu{align-self:flex-start;margin-top:8px;background:#fff;color:#16213a;border-radius:14px 14px 14px 3px;padding:9px 13px;font-weight:600;font-size:14px;line-height:1.35;max-width:190px}.pd .pd-vi .pd-cu{align-self:center;width:78%;display:grid;gap:24px;padding-bottom:14px}.pd .pd-vi .pd-cu i{height:6px;border-radius:9px;background:#ffffff3d;position:relative;display:block}.pd .pd-vi .pd-cu i:after{content:'';position:absolute;left:var(--x);top:-8px;width:22px;height:22px;border-radius:50%;background:var(--k)}.pd .pd-vi .pd-li{align-self:center;display:grid;gap:7px;width:120px;padding-bottom:14px}.pd .pd-vi .pd-li i{height:22px;border-radius:7px;background:#ffffff2e;display:block}.pd .pd-vi .pd-li i:nth-child(3){background:var(--pd-rose)}.pd .pd-atl .pd-x{padding:15px 18px 17px;display:flex;flex-direction:column;flex:1}.pd .pd-atl b{font-size:17px;line-height:1.3}.pd .pd-atl .pd-x span{color:var(--ink-2);margin-top:3px}.pd .pd-atl .pd-m{display:flex;gap:10px;margin-top:auto!important;padding-top:10px;font-size:14px}.pd .pd-atl .pd-m em{font-style:normal;color:var(--ok);font-weight:700}"
+".pd .pd-da{background:var(--pd-doux);border-radius:26px;padding:24px 26px}.pd .pd-leg{display:flex;flex-wrap:wrap;gap:6px 22px;margin:8px 0 12px;font-size:14.5px;color:var(--ink-2)}.pd .pd-leg span{display:flex;align-items:center;gap:8px}.pd .pd-leg i{width:26px;height:10px;border-radius:5px;background:var(--pd-bande)}.pd .pd-leg i.pd-r{width:4px;height:18px;border-radius:2px;background:var(--bad)}"
+".pd .pd-lg{display:grid;grid-template-columns:190px minmax(0,1fr) 210px;gap:0 18px;align-items:center;width:100%;min-height:46px;border:0;background:none;text-align:left;padding:4px 10px;margin:0 -10px;width:calc(100% + 20px);border-radius:12px}.pd button.pd-lg:hover{background:var(--pd-ciel)}.pd .pd-lg b{font-weight:600;line-height:1.3}.pd .pd-lg small{font-size:14px;color:var(--ink-2);line-height:1.35}"
+".pd .pd-ra{position:relative;height:26px;background:linear-gradient(var(--line-strong),var(--line-strong)) 0 50%/100% 1px no-repeat}.pd .pd-ra i{position:absolute;top:8px;height:10px;border-radius:5px;background:var(--pd-bande)}.pd .pd-ra u{position:absolute;top:1px;width:4px;height:24px;margin-left:-2px;border-radius:2px;background:var(--bad);box-shadow:0 0 0 2px var(--pd-doux)}.pd .pd-ax{min-height:26px}.pd .pd-ax .pd-ra{background:none;height:20px;font-size:13px;color:var(--ink-2)}.pd .pd-ax span{position:absolute;transform:translateX(-50%);white-space:nowrap}.pd .pd-ax span:first-child{transform:none}.pd .pd-ax span:last-child{transform:translateX(-100%)}.pd .pd-fis{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.pd .pd-fis a{display:inline-flex;gap:8px;align-items:center;min-height:44px;padding:8px 16px;border-radius:22px;background:var(--pd-doux);font-weight:600;text-decoration:none}.pd .pd-fis a:hover{background:var(--pd-ciel)}.pd .pd-fis small{font-size:14px;font-weight:500;color:var(--ink-2)}.pd .pd-src{font-size:14px;color:var(--ink-2)}"
+"@container (max-width:940px){.pd .pd-ch{flex:1 1 100%}.pd .pd-fic{grid-template-columns:minmax(0,260px) minmax(0,1fr);gap:12px 22px;padding:22px;--H:262px;--W:255px}.pd .pd-gr .pd-im{height:270px}"
+".pd .pd-dom{grid-template-columns:minmax(0,1fr)}"
+".pd .pd-atl{grid-template-columns:1fr 1fr}"
+".pd .pd-lg{grid-template-columns:150px minmax(0,1fr) 170px}"
+".pd .pd-ages{padding:16px 10px 0}.pd .pd-ages button{font-size:13px}}"
+"@container (max-width:700px){.pd .pd-id{gap:14px}.pd .pd-id .pd-mq{width:56px;height:56px;border-radius:18px}.pd .pd-id .pd-n{flex:1 1 200px}.pd .pd-id .pd-n p{font-size:15.5px}.pd .pd-ch{flex:1 1 100%}.pd .pd-enf h2{color:#fff}.pd .pd-enf{border-radius:24px}"
+".pd .pd-ages{display:flex;overflow-x:auto;scrollbar-width:none;padding:14px 10px 0;scroll-snap-type:x proximity}.pd .pd-ages::-webkit-scrollbar{display:none}.pd .pd-ages button{flex:0 0 76px;font-size:14px;height:116px}.pd .pd-fic{--H:225px;--W:300px;grid-template-columns:minmax(0,1fr);padding:18px 16px 20px}.pd .pd-gr .pd-im{height:230px}.pd .pd-gr dl{margin-top:16px}.pd .pd-md{width:100%}.pd .pd-md button{flex:1}"
+".pd .pd-atl{grid-template-columns:minmax(0,1fr);gap:10px}.pd .pd-atl a{flex-direction:row}"
+".pd .pd-vi{width:112px;flex:none;height:auto;min-height:112px;padding:10px 8px 0;gap:6px}.pd .pd-vi .pd-sec,.pd .pd-vi .pd-bu{display:none}.pd .pd-vi .pd-q{font-size:36px}.pd .pd-atl .pd-x{padding:13px 15px}"
+".pd .pd-da{padding:18px 16px;border-radius:22px}"
+".pd .pd-lg{grid-template-columns:minmax(0,1fr);padding:9px 10px;gap:3px}.pd .pd-ax{display:none}}"
+"@media(prefers-reduced-motion:reduce){.pd *{transition:none!important}}";
var CLEA="thalamus_ped_age",DOM=[["bouger","Bouger"],["mains","Ses mains"],["parler","Parler, comprendre"],["autres","Avec les autres"]];
/* Hauteur des vignettes : elles grandissent avec l'enfant. */
var HAUT={n0:34,m2:42,m4:38,m6:46,m9:50,m12:62,m18:64,a2:69,a3:72,a4:78,a5:82,a6:74};
var VIG={curseurs:function(){return '<span class="pd-cu"><i style="--x:34%;--k:#a9c2e6"></i><i style="--x:62%;--k:#ec9ba1"></i></span>'},
  salle:function(){return img("m9",74)+img("m4",56,"pd-sec")+img("a2",112,"pd-sec")},age:function(){return '<span class="pd-q">?</span>'+img("m6",98)},
  grandit:function(){return img("m4",44,"pd-sec")+img("m12",82)+img("a4",116,"pd-sec")},parent:function(){return '<span class="pd-bu">Sa cousine marchait à 11 mois. Elle, non.</span>'+img("m12",100)},
  fabrique:function(){return img("m18",106)+'<span class="pd-li pd-sec"><i></i><i></i><i></i></span>'}};
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function plat(s){return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim()}
function rang(id){for(var i=0;i<R.ages.length;i++)if(R.ages[i].id===id)return i;return 0}
function img(id,haut,cls){var t=R.ages[rang(id)].taille;return '<img src="images/pediatrie/'+id+'.webp" alt=""'+(cls?' class="'+cls+'"':"")+' height="'+haut+'" width="'+Math.round(haut*t[0]/t[1])+'">'}
/* Ramène l'âge choisi au milieu de la frise quand elle défile (téléphone), une fois la page posée. */
function centrer(n){requestAnimationFrame(function(){var f=q(n,".pd-ages"),b=q(n,'.pd-ages [aria-selected="true"]');if(f&&b)f.scrollLeft=b.offsetLeft-f.offsetLeft-f.clientWidth/2+b.offsetWidth/2})}
function accueil(){
  var A=R.ages,sc=lire(),vu={},mem={},cur,dev;
  try{mem=JSON.parse(localStorage.getItem(CLEA)||"{}")||{}}catch(e){}
  cur=mem.age?rang(mem.age):rang("m9");dev=mem.deviner===true;
  var mois=function(m){return m===24?"2 ans":m+" mois"};
  var n=el('<div class="pd"><div class="pd-id"><span class="pd-mq"><svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="13" r="7.5"/><path d="M12 5.5c-1.5-1.5-.5-3 1-2.5M9.3 12v.1M14.7 12v.1M9.5 15.5c1.5 1.4 3.5 1.4 5 0"/></svg></span>'
    +'<div class="pd-n"><h1>Pedialogical</h1><p>Ce que fait un enfant, âge par âge</p></div><div class="pd-ch"><label class="pd-lu" for="pd-q">Chercher un repère</label><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg><input id="pd-q" type="search" autocomplete="off" placeholder="Chercher : pince, marche, ROR"></div></div>'
    +'<div class="pd-res" role="status" hidden></div>'
    +'<section class="pd-enf" aria-label="L\'enfant par âge"><div class="pd-ages" role="tablist" aria-label="Âge">'+A.map(function(a){return '<button type="button" role="tab" data-age="'+a.id+'" aria-label="'+a.titre+'">'+img(a.id,HAUT[a.id])+a.court+"</button>"}).join("")+'</div><div class="pd-fic" role="tabpanel" aria-label="Repères à cet âge"></div></section>'
    +'<section><div class="pd-hd"><h2>À toi de jouer</h2><span class="pd-s">Six ateliers courts, du plus simple au plus exigeant</span></div><div class="pd-atl">'
    +ATELIERS.map(function(a){var s=sc[a.id];return '<a href="#pediatrie/'+a.id+'"><div class="pd-vi" aria-hidden="true">'+VIG[a.id]()+'</div><div class="pd-x"><b>'+a.t+"</b><span>"+a.s+'</span><span class="pd-m">'+a.d+(s?"<em>Meilleur score : "+s[0]+" sur "+s[1]+"</em>":"")+"</span></div></a>"}).join("")+"</div></section>"
    +'<section class="pd-da"><h2>Un repère, deux âges</h2><div class="pd-leg"><span><i></i>La plupart y arrivent</span><span><i class="pd-r"></i>Au-delà, on s\'inquiète</span></div>'
    +R.deux_ages.map(function(x){var a=x.habituel[0],b=x.habituel[1],p=function(m){return m/36*100+"%"};
      return '<button type="button" class="pd-lg" data-vers="'+x.age+'"><b>'+x.q+'</b><span class="pd-ra" aria-hidden="true"><i style="left:'+(a<b?p(a)+";width:"+p(b-a):"calc("+p(a)+" - 10px);width:20px")+'"></i><u style="left:'+p(x.alerte)+'"></u></span><small>'+(a<b?a+" à "+b+" mois":mois(a))+", alerte à "+mois(x.alerte)+"</small></button>"}).join("")
    +'<div class="pd-lg pd-ax" aria-hidden="true"><b></b><div class="pd-ra">'+[[0,"Naissance"],[12,"1 an"],[24,"2 ans"],[36,"3 ans"]].map(function(x){return '<span style="left:'+x[0]/36*100+'%">'+x[1]+"</span>"}).join("")+"</div><small></small></div></section>"
    +'<section><h2>Les fiches à lire</h2><div class="pd-fis">'+R.fiches.map(function(f){return '<a href="#fiches/'+f[0]+'">'+f[1]+" <small>"+f[2]+"</small></a>"}).join("")+"</div></section>"
    +'<p class="pd-src">'+R.sources+" Les âges sont ceux où la plupart des enfants y arrivent. Tes scores restent sur cet appareil. Illustration Thalamus.</p></div>");
  function garde(){try{localStorage.setItem(CLEA,JSON.stringify({age:A[cur].id,deviner:dev}))}catch(e){}}
  function bloc(k,t,cls){var a=A[cur],L=a[k];
    if(dev&&!vu[a.id+k]&&(L.length||k==="vaccins"))return '<button type="button" class="pd-cache '+cls+'" data-voir="'+k+'"><h3>'+t+"</h3><span>Dis-le, puis touche pour voir</span></button>";
    return '<div class="'+cls+'" data-bloc="'+k+'" tabindex="-1"><h3>'+t+"</h3>"+(L.length?"<ul>"+L.map(function(x){return "<li>"+esc(x)+"</li>"}).join("")+"</ul>":'<p class="pd-vide">'+(k==="vaccins"?"Aucun vaccin à cet âge si le carnet est à jour.":k==="alertes"?"Pas de borne d'alerte dans la fiche à cet âge.":"Rien de nouveau dans la fiche à cet âge.")+"</p>")+(k==="vaccins"&&a.ensuite?'<p class="pd-e">'+esc(a.ensuite)+"</p>":"")+"</div>"}
  function fiche(){var a=A[cur],av=A[cur-1],ap=A[cur+1];
    q(n,".pd-fic").innerHTML='<div class="pd-gr"><div class="pd-im"><img src="images/pediatrie/'+a.id+'.webp" alt="" width="'+a.taille[0]+'" height="'+a.taille[1]+'" style="--f:'+(.7+.3*cur/(A.length-1)).toFixed(2)+";--r:"+(a.taille[1]/a.taille[0]).toFixed(3)+'"></div><dl>'
      +(dev&&!vu[a.id+"mesures"]?'<div><dt>Croissance</dt><dd><button type="button" class="pd-combien" data-voir="mesures">Combien ? Voir</button></dd></div>':a.mesures.map(function(x){return "<div><dt>"+x[0]+"</dt><dd>"+esc(x[1])+"</dd></div>"}).join(""))+"</dl></div>"
      +'<div><div class="pd-tt"><div><h2>'+a.titre+"</h2><p>"+(dev?"Que sait-il faire ?":esc(a.phrase))+'</p></div><div class="pd-md" role="group" aria-label="Affichage"><button type="button" data-mode="lire" aria-pressed="'+!dev+'">Lire</button><button type="button" data-mode="deviner" aria-pressed="'+dev+'">Deviner</button></div></div>'
      +'<div class="pd-dom">'+DOM.map(function(m){return bloc(m[0],m[1],"")}).join("")+bloc("vaccins","Ses vaccins","pd-vac")+bloc("alertes","On s'inquiète si","pd-ale")+"</div>"
      +'<div class="pd-pn"><button type="button" data-pas="-1"'+(av?">‹ "+av.titre:" disabled>")+'</button><button type="button" data-pas="1"'+(ap?">"+ap.titre+" ›":" disabled>")+"</button></div></div>";
    qa(n,".pd-ages button").forEach(function(b,i){b.setAttribute("aria-selected",i===cur);b.tabIndex=i===cur?0:-1});centrer(n)}
  function va(i,monte){cur=Math.max(0,Math.min(A.length-1,i));garde();fiche();var e=q(n,".pd-enf");if(monte||e.getBoundingClientRect().top<-150)e.scrollIntoView({block:"start"})}
  /* Recherche : chaque mot tapé doit commencer un mot du repère. */
  var IX=[];A.forEach(function(a,i){function ajoute(t,al){IX.push({i:i,t:t,al:al,x:" "+plat(t)})}
    DOM.concat([["vaccins"]]).forEach(function(m){a[m[0]].forEach(function(x){ajoute(x)})});a.mesures.forEach(function(x){ajoute(x[0]+" : "+x[1])});a.alertes.forEach(function(x){ajoute(x,true)});if(a.ensuite)ajoute(a.ensuite)});
  q(n,"#pd-q").oninput=function(){var r=q(n,".pd-res"),v=plat(this.value),w=v.split(" ");r.hidden=v.length<2;if(r.hidden)return;
    var L=IX.filter(function(o){return w.every(function(m){return o.x.indexOf(" "+m)>=0})}).slice(0,12);
    r.innerHTML=L.length?L.map(function(o){return '<button type="button" data-vers="'+A[o.i].id+'"><i>'+A[o.i].titre+"</i><span"+(o.al?' class="pd-al"':"")+">"+(o.al?"Alerte : ":"")+esc(o.t)+"</span></button>"}).join(""):"<p>Aucun repère trouvé. Essaie un autre mot, par exemple « assis » ou « cubes ».</p>"};
  n.addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;var d=b.dataset,s;
    if(d.age)va(rang(d.age));else if(d.vers)va(rang(d.vers),true);
    else if(d.pas){va(cur+ +d.pas);s='[data-pas="'+d.pas+'"]'}
    else if(d.mode){dev=d.mode==="deviner";vu={};garde();fiche();s='[data-mode="'+d.mode+'"]'}
    else if(d.voir){vu[A[cur].id+d.voir]=true;fiche();s='[data-bloc="'+d.voir+'"]'}
    if(s&&(s=q(n,s)))s.focus({preventScroll:true})});
  q(n,".pd-ages").addEventListener("keydown",function(e){var k={ArrowRight:cur+1,ArrowLeft:cur-1,Home:0,End:A.length-1}[e.key];if(k===undefined)return;e.preventDefault();va(k);q(n,'.pd-ages [aria-selected="true"]').focus({preventScroll:true})});
  fiche();return n;
}
function cadre(root,a,corps){
  root.replaceChildren(el('<div class="pv"><div class="pv-carte">'+corps+"</div></div>"));
  return q(root,".pv-carte");
}
function fin(c,a,pts,max,relance){
  noter(a.id,pts,max);
  var z=el('<div><div class="pv-bilan info"><b>'+pts+" / "+max+'</b> sur cet atelier.</div><button class="pv-go" type="button">Recommencer</button><a class="pv-lien" href="#pediatrie">Retour aux ateliers</a></div>');
  q(z,".pv-go").onclick=relance;c.append(z);
}

/* ---------- 1. Deux curseurs ---------- */
function curseurs(root,a){
  var L=D.curseurs,c=cadre(root,a,'<p class="pv-principe">Pour chaque acquisition, deux réglages : l\'âge où la plupart des enfants y arrivent, et l\'âge à partir duquel tu t\'inquiètes. L\'écart entre les deux est la leçon.</p>'
    +L.map(function(x,i){return '<div class="pv-cur" data-i="'+i+'"><div class="quoi">'+x.q+'</div>'
      +'<div class="l"><span>La plupart le font à</span><input type="range" min="0" max="36" value="18" class="h" aria-label="Âge habituel : '+x.q+'"><b class="vh">18 mois</b></div>'
      +'<div class="l"><span>Je m\'inquiète à partir de</span><input type="range" min="0" max="36" value="18" class="a" aria-label="Borne d\'alerte : '+x.q+'"><b class="va">18 mois</b></div><div class="v" hidden></div></div>'}).join("")
    +'<button class="pv-go" type="button">Valider mes réglages</button>');
  qa(c,".pv-cur").forEach(function(d){
    q(d,".h").oninput=function(e){q(d,".vh").textContent=e.target.value+" mois"};
    q(d,".a").oninput=function(e){q(d,".va").textContent=e.target.value+" mois"}});
  q(c,".pv-go").onclick=function(){var pts=0;
    qa(c,".pv-cur").forEach(function(d){var x=L[+d.dataset.i],h=+q(d,".h").value,al=+q(d,".a").value;
      var okH=h>=x.h[0]-1&&h<=x.h[1]+1,okA=Math.abs(al-x.a)<=1;pts+=(okH?1:0)+(okA?1:0);
      qa(d,"input").forEach(function(i){i.disabled=true});d.style.borderColor=okH&&okA?"var(--st-ok)":"var(--bad)";
      var v=q(d,".v");v.hidden=false;
      v.innerHTML='<div class="pv-regle" aria-hidden="true"><i style="left:'+(x.h[0]/36*100)+"%;width:"+Math.max(1.5,(x.h[1]-x.h[0])/36*100)+'%"></i><u style="left:'+(x.a/36*100)+'%"></u></div>'
        +"Habituel : <strong>"+(x.h[0]===x.h[1]?x.h[0]:x.h[0]+" à "+x.h[1])+" mois</strong> "+(okH?"(juste)":"(tu as dit "+h+")")+". Alerte : <strong>"+x.a+" mois</strong> "+(okA?"(juste)":"(tu as dit "+al+")")+"."
        +(al<h?" Ta borne d'alerte est avant ton âge habituel : incohérent.":"")+"<br>"+x.src});
    this.remove();fin(c,a,pts,L.length*2,function(){curseurs(root,a)})};
}

/* ---------- 2. La salle d'attente ---------- */
function salle(root,a,k,pts){k=k||0;pts=pts||0;
  var S=D.salle[k],ordre=[];
  function dessine(){
    var c=cadre(root,a,'<p class="pv-principe">Cinq enfants jouent, sans étiquette. Touche-les du plus jeune au plus âgé. Puis deux enfants du même âge : lequel t\'inquiète ?</p>'+fil(D.salle.length,k)
      +'<div class="pv-h">'+S.titre+" : range-les par âge</div>"
      +S.enfants.map(function(e,i){var r=ordre.indexOf(i);return '<button type="button" class="pv-ind'+(r>=0?" choisi":"")+'" data-i="'+i+'">'+(r>=0?'<span class="pv-rang">'+(r+1)+"</span>":"")+e.t+"</button>"}).join("")
      +'<button class="pv-go" type="button" '+(ordre.length===S.enfants.length?"":"disabled")+'>Valider l\'ordre</button><button type="button" class="pv-lien" data-raz>Recommencer l\'ordre</button><div class="res"></div>');
    qa(c,".pv-ind").forEach(function(b){b.onclick=function(){var i=+b.dataset.i;ordre=ordre.indexOf(i)>=0?ordre.filter(function(x){return x!==i}):ordre.concat(i);dessine()}});
    q(c,"[data-raz]").onclick=function(){ordre=[];dessine()};
    q(c,".pv-go").onclick=function(){
      var bon=S.enfants.map(function(e,i){return i}).sort(function(x,y){return S.enfants[x].m-S.enfants[y].m}),places=0;
      qa(c,".pv-ind").forEach(function(b){var i=+b.dataset.i,juste=ordre.indexOf(i)===bon.indexOf(i);if(juste)places++;
        b.disabled=true;b.classList.remove("choisi");b.classList.add(juste?"juste":"faux");b.insertAdjacentHTML("beforeend"," <strong>("+age(S.enfants[i].m)+")</strong>")});
      this.remove();q(c,"[data-raz]").remove();pts+=places;
      var P=S.paire,res=q(c,".res");
      res.innerHTML=bilan(places===S.enfants.length?"ok":"ko","<b>"+places+" / "+S.enfants.length+"</b> à la bonne place. "+S.repere)
        +'<div class="pv-h">Deux enfants de '+P.age+' : lequel t\'inquiète ?</div><div class="pv-deux">'
        +["a","b"].map(function(x){return '<button type="button" class="pv-ind" data-c="'+x+'"><strong>'+P[x].nom+"</strong><br>"+P[x].t+"</button>"}).join("")+'</div><div class="res2"></div>';
      qa(res,"[data-c]").forEach(function(b){b.onclick=function(){var juste=b.dataset.c===P.bon;if(juste)pts++;
        qa(res,"[data-c]").forEach(function(x){x.disabled=true;if(x.dataset.c===P.bon)x.classList.add("juste");else if(x===b)x.classList.add("faux")});
        var r2=q(res,".res2");r2.innerHTML=bilan(juste?"ok":"ko",(juste?"Juste. ":"Raté. ")+P.expl);
        if(k<D.salle.length-1){var nx=el('<button class="pv-go" type="button">Salle suivante</button>');nx.onclick=function(){salle(root,a,k+1,pts)};r2.append(nx)}
        else fin(c,a,pts,D.salle.reduce(function(t,s){return t+s.enfants.length+1},0),function(){salle(root,a)})}});
    };
  }
  dessine();
}

/* ---------- 3. Quel âge a cet enfant ? ---------- */
function devine(root,a,k,pts){k=k||0;pts=pts||0;
  var L=D.devine,d=L[k];
  var c=cadre(root,a,'<p class="pv-principe">L\'enfant entre sans âge. Lis ce qu\'on observe, estime son âge, puis cherche le signe qui ne colle pas avec les autres.</p>'+fil(L.length,k)
    +'<div class="pv-h">Ce qu\'on observe</div><div class="ind">'+d.indices.map(function(x){return '<div class="pv-ind">'+x+"</div>"}).join("")+"</div>"
    +'<div class="etape"><div class="pv-h">Ton estimation</div><div class="pv-lecture">2 ans</div><input type="range" min="1" max="96" value="24" aria-label="Âge estimé"><button class="pv-go" type="button">Valider l\'âge</button></div>');
  q(c,"input").oninput=function(e){q(c,".pv-lecture").textContent=age(+e.target.value)};
  q(c,".pv-go").onclick=function(){
    var dit=+q(c,"input").value,juste=Math.abs(dit-d.age)<=d.tol;if(juste)pts++;
    q(c,".etape").innerHTML=bilan(juste?"ok":"ko","Tu as dit "+age(dit)+". "+d.nom+" a <strong>"+age(d.age)+"</strong>. "+(juste?"Dans la cible.":"Hors de la cible."))
      +'<div class="pv-h">Un signe ne colle pas avec les autres ?</div><p class="pv-ctx">Touche le signe intrus dans la liste ci-dessus, ou :</p><button type="button" class="pv-ind" data-aucun>Aucun intrus, tout colle</button><div class="suite"></div>';
    q(c,".ind").innerHTML=d.indices.map(function(x,i){return '<button type="button" class="pv-ind" data-i="'+i+'">'+x+"</button>"}).join("");
    function juge(choix){var bon=choix===d.intrus;if(bon)pts++;
      qa(c,".ind .pv-ind").forEach(function(b,i){b.disabled=true;if(i===d.intrus)b.classList.add("juste");else if(i===choix)b.classList.add("faux")});
      var au=q(c,"[data-aucun]");au.disabled=true;if(d.intrus===-1)au.classList.add("juste");else if(choix===-1)au.classList.add("faux");
      var s=q(c,".suite");s.innerHTML=bilan(bon?"ok":"ko",(bon?"Juste. ":"Raté. ")+d.expl);
      if(k<L.length-1){var nx=el('<button class="pv-go" type="button">Enfant suivant</button>');nx.onclick=function(){devine(root,a,k+1,pts)};s.append(nx)}
      else fin(c,a,pts,L.length*2,function(){devine(root,a)})}
    qa(c,".ind .pv-ind").forEach(function(b){b.onclick=function(){juge(+b.dataset.i)}});
    q(c,"[data-aucun]").onclick=function(){juge(-1)};
  };
}

/* ---------- 4. L'enfant qui grandit ---------- */
function courbe(points,predit){
  var X=function(m){return 40+m*5.4},Y=function(kg){return 190-(kg-2)*10.5},g="",k,m;
  var tr=points.map(function(p,i){return (i?"L":"M")+X(p[0])+" "+Y(p[1])}).join(" ");
  for(k=2;k<=18;k+=4)g+='<line x1="40" y1="'+Y(k)+'" x2="300" y2="'+Y(k)+'" stroke="var(--line)"/><text x="34" y="'+(Y(k)+4)+'" font-size="10" text-anchor="end" fill="var(--ink-3)">'+k+"</text>";
  for(m=0;m<=48;m+=12)g+='<text x="'+X(m)+'" y="206" font-size="10" text-anchor="middle" fill="var(--ink-3)">'+(m?m/12+" an"+(m>12?"s":""):"0")+"</text>";
  return '<svg class="pv-courbe" viewBox="0 0 320 215" role="img" aria-label="Courbe de poids">'+g+'<path d="'+tr+'" fill="none" stroke="var(--blue)" stroke-width="2"/>'
    +points.map(function(p){return '<circle cx="'+X(p[0])+'" cy="'+Y(p[1])+'" r="4" fill="var(--blue)"/>'}).join("")
    +(predit?'<circle cx="'+X(predit[0])+'" cy="'+Y(Math.max(2,Math.min(18,predit[1])))+'" r="5.5" fill="none" stroke="var(--bad)" stroke-width="2"/>':"")
    +'<text x="6" y="12" font-size="10" fill="var(--ink-3)">kg</text></svg>';
}
function grandit(root,a,k,hist,pts,max){k=k||0;var G=D.grandit;hist=hist||G.depart.slice();pts=pts||0;max=max||0;
  var v=G.visites[k];
  var c=cadre(root,a,'<p class="pv-principe">Un seul enfant, de la naissance à 4 ans. '+G.nom+' revient au rythme de tes révisions. Avant chaque visite, annonce ce qui a dû changer.</p>'
    +'<div class="pv-etapes"><span class="fait">J0 : 4 mois</span>'+G.visites.map(function(x,i){return '<span class="'+(i===k?"ici":i<k?"fait":"")+'">'+x.jour+" : "+age(x.mois)+"</span>"}).join("")+"</div>"
    +'<div class="pv-bulle">'+v.rappel+"</div><p><strong>"+G.nom+" revient. Elle a "+age(v.mois)+".</strong> Avant d'ouvrir la porte :</p>"
    +'<div class="pv-champ"><span>'+(v.mesure==="poids"?"Combien pèse-t-elle ?":"Combien mesure-t-elle ?")+'</span><input type="number" step="0.1" min="1" max="130" inputmode="decimal" aria-label="'+v.mesure+" en "+v.unite+'"> '+v.unite+"</div>"
    +'<div class="pv-champ"><span>Qu\'a-t-elle appris depuis la dernière fois ?</span>'+v.acquis.map(function(x,i){return '<label class="pv-case"><input type="checkbox" data-i="'+i+'"><span>'+x[0]+"<small hidden>"+x[2]+"</small></span></label>"}).join("")+"</div>"
    +'<div class="pv-champ"><span>Quels vaccins aujourd\'hui ?</span>'+v.vaccins.map(function(x,i){return '<label class="pv-case"><input type="radio" name="pvv" value="'+i+'"><span>'+x+"</span></label>"}).join("")+"</div>"
    +'<button class="pv-go" type="button">Ouvrir la porte</button><div class="res"></div>');
  q(c,".pv-go").onclick=function(){
    var dit=parseFloat(String(q(c,"input[type=number]").value).replace(",",".")),cv=q(c,"input[name=pvv]:checked"),res=q(c,".res");
    if(isNaN(dit)||!cv){res.innerHTML='<p class="pv-ctx">Donne une valeur et choisis une ligne de vaccins.</p>';return}
    var bons=0,total=v.acquis.length+2,okM=Math.abs(dit-v.valeur)<=v.tol;if(okM)bons++;
    qa(c,"input[type=checkbox]").forEach(function(x){var r=v.acquis[+x.dataset.i],juste=x.checked===!!r[1];if(juste)bons++;
      x.disabled=true;x.closest("label").classList.add(juste?"juste":"faux");q(x.closest("label"),"small").hidden=false});
    var okV=+cv.value===v.bonV;if(okV)bons++;
    qa(c,"input[name=pvv]").forEach(function(r){r.disabled=true;if(+r.value===v.bonV)r.closest("label").classList.add("juste");else if(r.checked)r.closest("label").classList.add("faux")});
    this.remove();q(c,"input[type=number]").disabled=true;pts+=bons;max+=total;
    var h2=v.mesure==="poids"?hist.concat([[v.mois,v.valeur]]):hist;
    res.innerHTML=bilan(bons/total>=.75?"ok":"ko","<b>"+bons+" / "+total+"</b> prédictions justes.")
      +bilan(okM?"ok":"ko",(v.mesure==="poids"?"Poids":"Taille")+" : tu as dit "+nb(dit)+" "+v.unite+", la mesure est <strong>"+nb(v.valeur)+" "+v.unite+"</strong>. "+v.repere+(v.mesure==="poids"?" Le cercle rouge est ta prédiction.":""))
      +(v.mesure==="poids"?courbe(h2,[v.mois,dit]):"")+bilan(okV?"ok":"ko",v.explV);
    if(k<G.visites.length-1){var n=G.visites[k+1],nx=el('<button class="pv-go" type="button">Plus tard : elle a '+age(n.mois)+"</button>");nx.onclick=function(){grandit(root,a,k+1,h2,pts,max)};res.append(nx)}
    else fin(c,a,pts,max,function(){grandit(root,a)});
  };
}

/* ---------- 5. Réponds au parent ---------- */
function parent(root,a,k,pts){k=k||0;pts=pts||0;
  var L=D.parent,p=L[k];
  var c=cadre(root,a,'<p class="pv-principe">Le parent pose sa question. Écris ta réponse en deux ou trois phrases, comme à l\'oral. Puis compare-la à la grille.</p>'+fil(L.length,k)
    +'<p class="pv-ctx">'+p.contexte+'</p><div class="pv-bulle">« '+p.question+' »</div>'
    +'<textarea placeholder="Ta réponse" aria-label="Ta réponse au parent"></textarea><button class="pv-go" type="button">Comparer à la grille</button><div class="res"></div>');
  q(c,".pv-go").onclick=function(){
    var t=q(c,"textarea").value.toLowerCase(),res=q(c,".res");
    if(t.trim().length<15){res.innerHTML='<p class="pv-ctx">Écris au moins une phrase.</p>';return}
    q(c,"textarea").disabled=true;this.remove();
    res.innerHTML='<div class="pv-h">La grille</div><p class="pv-ctx">Les cases sont pré-cochées par une recherche de mots. Corrige-les : c\'est toi qui juges.</p>'
      +p.grille.map(function(g){var ok=false;try{ok=new RegExp(g[1]).test(t)}catch(e){}return '<label class="pv-case"><input type="checkbox" '+(ok?"checked":"")+"><span>"+g[0]+"</span></label>"}).join("")
      +'<div class="pv-bilan info note"></div><div class="pv-h">Une réponse possible</div><div class="pv-bulle">« '+p.modele+' »</div><p class="pv-ctx">Repères : '+p.src+'</p><div class="suite"></div>';
    function note(){q(res,".note").innerHTML="<b>"+qa(res,"input:checked").length+" / "+p.grille.length+"</b> éléments de la grille."}
    qa(res,"input").forEach(function(x){x.onchange=note});note();
    var der=k===L.length-1,nx=el('<button class="pv-go" type="button">'+(der?"Terminer":"Parent suivant")+"</button>");
    nx.onclick=function(){var tot=pts+qa(res,"input:checked").length;
      if(!der)parent(root,a,k+1,tot);else{nx.remove();qa(res,"input").forEach(function(x){x.disabled=true});fin(c,a,tot,L.reduce(function(s,x){return s+x.grille.length},0),function(){parent(root,a)})}};
    q(res,".suite").append(nx);
  };
}

/* ---------- 6. Fabrique un enfant ---------- */
function fabrique(root,a,k,pts){k=k||0;pts=pts||0;
  var L=D.fabrique,F=L[k],essais=0;
  var c=cadre(root,a,'<p class="pv-principe">C\'est toi qui composes le patient. D\'abord un enfant qui va bien. Puis tu changes une seule ligne pour qu\'il faille l\'adresser.</p>'+fil(L.length,k)
    +'<div class="pv-h">Étape 1 : compose un enfant de '+F.age+" qui va bien</div>"
    +F.champs.map(function(x){return '<div class="pv-champ"><span>'+x.l+'</span><select data-id="'+x.id+'" aria-label="'+x.l+'"><option value="">Choisir</option>'+x.o.map(function(o,i){return '<option value="'+i+'">'+o+"</option>"}).join("")+"</select><small hidden></small></div>"}).join("")
    +'<button class="pv-go" type="button">Présenter mon enfant</button><div class="res"></div>');
  function sel(x){return q(c,'select[data-id="'+x.id+'"]')}
  q(c,".pv-go").onclick=function(){
    var vals=F.champs.map(function(x){return sel(x).value}),res=q(c,".res");
    if(vals.indexOf("")>=0){res.innerHTML='<p class="pv-ctx">Remplis toutes les lignes.</p>';return}
    var bons=0;essais++;
    F.champs.forEach(function(x,i){var juste=x.bon.indexOf(+vals[i])>=0;if(juste)bons++;var s=sel(x);s.style.borderColor=juste?"var(--st-ok)":"var(--bad)";
      var sm=q(s.parentElement,"small");sm.hidden=false;sm.textContent=(juste?"Cohérent. ":"Pas à "+F.age+". ")+x.msg});
    if(bons<F.champs.length){res.innerHTML=bilan("ko","<b>"+bons+" / "+F.champs.length+"</b>. Corrige les lignes rouges et présente-le de nouveau.");return}
    this.remove();if(essais===1)pts++;
    var base=vals.slice(),essais2=0;
    res.innerHTML=bilan("ok","Ton enfant de "+F.age+" va bien"+(essais===1?", du premier coup.":"."))
      +'<div class="pv-h">Étape 2 : change une seule ligne pour qu\'il faille l\'adresser</div><p class="pv-ctx">Modifie une des listes ci-dessus, puis valide.</p><button class="pv-go" type="button">Valider mon changement</button><div class="res2"></div>';
    F.champs.forEach(function(x){var s=sel(x);s.style.borderColor="";q(s.parentElement,"small").hidden=true});
    q(res,".pv-go").onclick=function(){
      var now=F.champs.map(function(x){return sel(x).value}),diff=[],r2=q(res,".res2");
      now.forEach(function(v,i){if(v!==base[i])diff.push(i)});
      if(diff.length!==1){r2.innerHTML=bilan("ko","Tu as changé "+diff.length+" ligne"+(diff.length>1?"s":"")+". Il en faut une seule.");return}
      var x=F.champs[diff[0]],v=+now[diff[0]];essais2++;
      if(x.alerte&&x.alerte.indexOf(v)>=0){this.remove();if(essais2===1)pts++;
        qa(c,"select").forEach(function(s){s.disabled=true});
        r2.innerHTML=bilan("ok","Juste. "+x.msgA);
        if(k<L.length-1){var nx=el('<button class="pv-go" type="button">Enfant suivant : '+L[k+1].age+"</button>");nx.onclick=function(){fabrique(root,a,k+1,pts)};r2.append(nx)}
        else fin(c,a,pts,L.length*2,function(){fabrique(root,a)})}
      else r2.innerHTML=bilan("ko","Pas encore. "+(x.msgB||"Ce changement rend l'enfant incohérent ou en avance, mais ne franchit aucune borne d'alerte à "+F.age+".")+" Remets la ligne et essaie autre chose.");
    };
  };
}

/* ---------- montage ---------- */
function charger(apres){
  if(etatCharge==="ok"){apres();return}
  if(etatCharge==="run")return;etatCharge="run";
  if(!document.getElementById("pv-css")){var st=document.createElement("style");st.id="pv-css";st.textContent=CSS+CSSP;document.head.appendChild(st)}
  Promise.all(["contenu","reperes"].map(function(f){return fetch("pediatrie/"+f+".json").then(function(r){if(!r.ok)throw new Error(r.status);return r.json()})})).then(function(j){D=j[0];R=j[1];etatCharge="ok";apres()},function(){etatCharge="err";apres()});
}
/* Rend toujours le même nœud pour un même atelier : le site redessine souvent la page, la partie en cours ne doit pas repartir de zéro. */
function monter(arg,redessiner){
  arg=arg||"";
  if(etatCharge!=="ok"){
    var att=el('<div class="card empty" style="margin-top:16px"></div>');
    if(etatCharge==="err"){att.textContent="Le contenu n'a pas pu être chargé. ";var b=el('<button class="btn sm" type="button">Réessayer</button>');b.onclick=function(){etatCharge="";charger(redessiner);redessiner()};att.append(b)}
    else{att.textContent="Chargement…";charger(redessiner)}
    return att}
  if(!arg){if(!vues.accueil)vues={accueil:accueil()};centrer(vues.accueil);return vues.accueil}
  if(vues.arg===arg&&vues.node)return vues.node;
  var a=ATELIERS.filter(function(x){return x.id===arg})[0],n=document.createElement("div");
  if(!a)return accueil();
  a.f(n,a);vues={arg:arg,node:n};return n;
}
window.ThalamusPed={monter:monter,ateliers:ATELIERS.map(function(a){return {id:a.id,t:a.t}})};
})();
