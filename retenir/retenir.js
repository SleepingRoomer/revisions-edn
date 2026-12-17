/* Pour retenir (#retenir, 17/12/2026, accès anticipé) : des schémas interactifs pour comprendre puis retenir les longues listes des fiches.
   Module chargé à la demande par rtScript() dans index.html. Contenu : retenir/contenu.json, une entrée par liste (item + section).
   La même entrée s'affiche dans sa fiche, en tête de section, et dans la rubrique #retenir.
   Notation : ↑ augmente, ↓ diminue, = entraîne. Une entrée peut avoir un schéma, une frise, une grille de pièges, des facteurs hors schéma.
   Rien n'est enregistré ni envoyé : l'état des volets et des facteurs touchés reste en mémoire le temps de la page. */
(function(){
"use strict";
var D=null,etat="",attente=[],ui={};
var CSS=[
".rt{border:1.5px solid var(--bar);border-radius:14px;overflow:hidden;margin:6px 0 18px;background:var(--surface)}",
".rt-h{background:var(--bar);color:var(--bar-ink);padding:9px 16px;display:flex;align-items:center;gap:12px;flex-wrap:wrap}",
".rt-h b{font-size:12px;letter-spacing:.08em;text-transform:uppercase}",
".rt-h span{font-size:13px;opacity:.8}",
".rt-h a{margin-left:auto;color:inherit;font-size:13px}",
".rt-c{padding:16px}",
".rt-regle{font-size:20px;font-weight:700;line-height:1.3;margin:0 0 2px;color:var(--accent)}",
".rt-code{display:flex;gap:16px;flex-wrap:wrap;font-size:13px;color:var(--ink-3);margin:4px 0 12px}",
".rt-code b{color:var(--accent);font-size:16px;margin-right:3px}",
".rt-schema{overflow-x:auto;margin:0 0 12px;border:1px solid var(--line);border-radius:12px;padding:10px}",
".rt-schema svg{display:block;width:100%;min-width:620px;height:auto;font-family:inherit}",
".rt-tr{fill:none;stroke:var(--accent);stroke-width:2}.rt-pt{fill:var(--accent)}",
".rt-bo{fill:var(--surface-2)}.rt-ti{fill:var(--accent);font-weight:700}.rt-so{fill:var(--ink-2)}",
".rt-up{fill:var(--bad);font-weight:600}.rt-dn{fill:var(--ok);font-weight:600}.rt-fr{stroke:var(--ok);stroke-width:4;stroke-linecap:round}",
".rt-pa rect{fill:var(--bar)}.rt-pt2{fill:var(--bar-ink)}",
".rt-or rect{fill:var(--surface);stroke:var(--accent);stroke-width:2}.rt-on{fill:var(--ink)}",
".rt-v{border:1px solid var(--line);border-radius:10px;margin-top:8px;padding:0 14px}",
".rt-v[open]{padding-bottom:14px}",
".rt-v>summary{cursor:pointer;font-weight:600;padding:11px 0;color:var(--accent)}",
".rt-v>summary small{font-weight:400;color:var(--ink-3);margin-left:8px;font-size:13px}",
".rt-f{display:grid;grid-template-columns:92px 1fr;gap:8px 10px;align-items:center;margin:6px 0 4px}",
".rt-f>b{font-size:14px;color:var(--accent)}",
".rt-reps{position:relative;height:20px}",
".rt-rep{position:absolute;top:0;font-size:12.5px;font-weight:600;color:var(--accent);transform:translateX(-50%);white-space:nowrap;transition:left .35s}",
".rt-rep::after{content:'';position:absolute;left:50%;top:20px;width:1.5px;height:76px;background:var(--accent);opacity:.55}",
".rt-voie{position:relative;height:26px;background:var(--surface-2);border-radius:13px;overflow:hidden}",
".rt-voie i{position:absolute;top:0;height:100%;opacity:0;transition:left .35s,width .35s,opacity .3s}",
".rt-voie i.rt-actif{opacity:1}",
".rt-seg,.rt-k1{background:var(--blue)}.rt-voie .rt-seg{border-radius:13px}",
".rt-ap,.rt-k4{background:repeating-linear-gradient(90deg,color-mix(in srgb,var(--blue) 50%,var(--surface-2)) 0 6px,color-mix(in srgb,var(--blue) 25%,var(--surface-2)) 6px 12px)}",
".rt-pl,.rt-k3{background:repeating-linear-gradient(135deg,var(--bar) 0 4px,var(--blue) 4px 8px)}",
".rt-pz,.rt-k2{background:var(--surface);box-shadow:inset 0 0 0 2px var(--ok);border-radius:5px}",
".rt-ages{position:relative;height:16px;font-size:11.5px;color:var(--ink-3)}",
".rt-ages span{position:absolute;transform:translateX(-50%)}",
".rt-cle{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12.5px;color:var(--ink-3);margin:6px 0 12px}",
".rt-cle i{display:inline-block;width:18px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}",
".rt-lev{display:flex;flex-wrap:wrap;gap:7px;margin-bottom:6px}",
".rt-lev button{font:inherit;color:var(--ink);border:1.5px solid var(--line);background:var(--surface);border-radius:999px;padding:6px 13px;font-size:14px;font-weight:500;cursor:pointer}",
".rt-lev button:hover{border-color:var(--blue)}",
".rt-lev button[aria-pressed=true]{background:var(--bar);border-color:var(--bar);color:var(--bar-ink)}",
".rt-effet{min-height:2.9em;font-size:14.5px;color:var(--ink-2);margin:8px 0 12px;padding:9px 12px;background:var(--sky);border-radius:9px}",
".rt-res{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}",
".rt-res>div{border:1px solid var(--line);border-radius:10px;padding:10px 12px}",
".rt-res b{display:block;font-size:15px}.rt-res small{display:block;font-size:12.5px;color:var(--ink-3)}",
".rt-fl{display:block;font-size:24px;font-weight:700;line-height:1.2;color:var(--ink-3);min-height:1.2em}",
".rt-fl.rt-plus{color:var(--bad)}.rt-fl.rt-moins{color:var(--ok)}",
".rt-raz,.rt-lien{background:none;border:0;color:var(--blue);text-decoration:underline;cursor:pointer;font:inherit;font-size:13.5px;padding:0;margin-top:8px}",
".rt-outil{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:6px;font-size:13px;color:var(--ink-3)}",
".rt-btn{font:inherit;border:1.5px solid var(--accent);background:var(--surface);color:var(--accent);border-radius:8px;padding:5px 12px;font-size:13.5px;font-weight:600;cursor:pointer}",
".rt-btn[aria-pressed=true]{background:var(--bar);border-color:var(--bar);color:var(--bar-ink)}",
".rt-puce{display:inline-block;border-radius:999px;padding:3px 11px;font-size:14px;background:var(--surface);border:1px solid var(--line)}",
".rt-puce.rt-plus{background:var(--bad-soft);border-color:transparent;color:var(--bad);font-weight:500}",
".rt-puce.rt-moins{background:var(--ok-soft);border-color:transparent;color:var(--ok);font-weight:500}",
".rt-mat{width:100%;border-collapse:separate;border-spacing:5px;table-layout:fixed}",
".rt-mat th{font-size:13px;font-weight:600;color:var(--ink-2);padding:2px 4px;text-align:center;border:0;background:none}",
".rt-mat th.rt-lg{text-align:left;font-size:14.5px;color:var(--ink);width:30%}",
".rt-mat td{display:table-cell;vertical-align:middle;height:42px;border:0;border-radius:9px;text-align:center;font-size:16px;font-weight:600;background:var(--surface-2);color:var(--ink-3);padding:2px 4px}",
".rt-mat td.rt-zero{font-size:13px}",
".rt-mat td.rt-plus{background:var(--bad-soft);color:var(--bad)}.rt-mat td.rt-moins{background:var(--ok-soft);color:var(--ok)}",
".rt-mat.rt-test td{cursor:pointer;background:var(--sky);color:var(--blue);font-size:16px}",
".rt-mat.rt-test td.rt-vu.rt-plus{background:var(--bad-soft);color:var(--bad)}.rt-mat.rt-test td.rt-vu.rt-moins{background:var(--ok-soft);color:var(--ok)}.rt-mat.rt-test td.rt-vu.rt-zero{background:var(--surface-2);color:var(--ink-3);font-size:13px}",
".rt-st{font-size:12.5px;text-transform:uppercase;letter-spacing:.06em;color:var(--blue);margin:12px 0 6px;font-weight:700}",
".rt-pq{list-style:none;margin:0;padding:0}",
".rt-pq li{display:grid;grid-template-columns:104px 1fr;gap:12px;padding:7px 0;border-bottom:1px solid var(--line)}",
".rt-pq li:last-child{border-bottom:0}",
".rt-org{font-size:12px;font-weight:600;color:var(--accent);background:var(--sky);border-radius:6px;padding:3px 8px;align-self:start;text-align:center}",
".rt-pq p{margin:2px 0 0;color:var(--ink-2);font-size:15px}",
".rt-tels{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px}",
".rt-tels>div{border:1px solid var(--line);border-radius:10px;padding:10px 12px}",
".rt-tels b{display:block;font-size:14.5px;margin-bottom:6px}",
".rt-tels span{margin:0 6px 6px 0}",
".rt-liste{display:grid;gap:12px}",
"@media(max-width:620px){.rt-regle{font-size:18px}.rt-f{grid-template-columns:1fr;gap:5px}.rt-f>span{display:none}.rt-rep::after{height:124px}.rt-res{grid-template-columns:1fr}.rt-pq li{grid-template-columns:1fr;gap:4px}.rt-org{justify-self:start}.rt-c{padding:12px 10px}.rt-v{padding:0 10px}.rt-grille{overflow-x:auto}.rt-mat{border-spacing:3px}.rt-mat th{font-size:10.5px;padding:2px 0}.rt-mat th.rt-lg{font-size:12.5px;width:27%}.rt-mat td{font-size:13px;padding:2px}}",
"@media print{.rt-v:not([open]){display:none}.rt-lev,.rt-raz,.rt-btn{display:none}}"
].join("\n");

function el(tag,attrs){var n=document.createElement(tag),k;attrs=attrs||{};
  for(k in attrs){if(attrs[k]==null||attrs[k]===false)continue;if(k==="class")n.className=attrs[k];else if(k.slice(0,2)==="on")n.addEventListener(k.slice(2),attrs[k]);else n.setAttribute(k,attrs[k])}
  for(var i=2;i<arguments.length;i++)ajoute(n,arguments[i]);return n}
function ajoute(n,c){if(c==null||c===false)return;if(Array.isArray(c)){c.forEach(function(x){ajoute(n,x)});return}n.appendChild(c instanceof Node?c:document.createTextNode(String(c)))}
function U(id){return ui[id]||(ui[id]={on:{},ouvert:{},dernier:"",test:false,vu:{}})}

function charger(cb){if(etat==="ok"||etat==="err"){if(cb)cb();return}if(cb)attente.push(cb);if(etat==="run")return;etat="run";
  if(!document.getElementById("rt-css")){var st=document.createElement("style");st.id="rt-css";st.textContent=CSS;document.head.appendChild(st)}
  fetch("retenir/contenu.json",{cache:"no-cache"}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json()})
    .then(function(j){D=j;etat="ok"},function(){etat="err"}).then(function(){var a=attente;attente=[];a.forEach(function(f){f()})})}
function liste(){return (D&&D.entrees)||[]}
function pour(item,section){return liste().filter(function(e){return String(e.item)===String(item)&&e.section===section})[0]||null}
function parId(id){return liste().filter(function(e){return e.id===id})[0]||null}

/* Volet repliable : son état ouvert/fermé survit aux réaffichages de la page. */
function volet(e,cle,titre,sous,contenu){var u=U(e.id);
  var d=el("details",{class:"rt-v",open:u.ouvert[cle]?"":null},el("summary",{},titre,sous?el("small",{},sous):null),contenu);
  d.addEventListener("toggle",function(){u.ouvert[cle]=d.open});return d}

/* Frise « vie génitale » : deux pistes alignées sur les âges. Les identifiants de facteurs (pub, men, gro, all, pil, obe, thm) pilotent le dessin. */
function frise(e){var F=e.frise,u=U(e.id),MIN=6,MAX=68;
  function pos(a){return (a-MIN)/(MAX-MIN)*100}
  function seg(c){return el("i",{class:c})}
  var rpub=el("div",{class:"rt-rep"},"Puberté"),rmen=el("div",{class:"rt-rep"},"Ménopause");
  var vE=el("div",{class:"rt-voie"},seg("rt-seg"),seg("rt-ap"),seg("rt-pl"),seg("rt-pz"),seg("rt-pz"));
  var vO=el("div",{class:"rt-voie"},seg("rt-seg"),seg("rt-pz"),seg("rt-pz"),seg("rt-pz"));
  var ages=el("div",{class:"rt-ages"},[10,20,30,40,50,60].map(function(a){return el("span",{style:"left:"+pos(a)+"%"},a===60?"60 ans":String(a))}));
  var effet=el("div",{class:"rt-effet","aria-live":"polite"});
  var res=F.organes.map(function(o){var fl=el("span",{class:"rt-fl"}),tx=el("small",{});return {n:el("div",{},el("b",{},o),fl,tx),fl:fl,tx:tx}});
  var boutons=F.facteurs.map(function(f){var b=el("button",{type:"button","aria-pressed":String(!!u.on[f.id]),onclick:function(){u.on[f.id]=!u.on[f.id];u.dernier=u.on[f.id]?f.id:"";b.setAttribute("aria-pressed",String(!!u.on[f.id]));dessine()}},f.t);return b});
  function place(n,a,b,on){n.style.left=pos(a)+"%";n.style.width=(pos(b)-pos(a))+"%";n.classList.toggle("rt-actif",on!==false)}
  function dessine(){var on=u.on,pub=on.pub?10:13,men=on.men?56:51,g=!!(on.gro||on.all),d=on.all?3.2:1.8;
    rpub.style.left=pos(pub)+"%";rmen.style.left=pos(men)+"%";
    var E=vE.children,O=vO.children;
    place(E[0],pub,men);place(E[1],men,MAX,!!(on.obe||on.thm));place(E[2],17,26,!!on.pil);place(E[3],28,28+d,g);place(E[4],32.5,32.5+d,g);
    place(O[0],pub,men);place(O[1],17,26,!!on.pil);place(O[2],28,28+d,g);place(O[3],32.5,32.5+d,g);
    var s=F.organes.map(function(){return 0});F.facteurs.forEach(function(f){if(on[f.id])f.e.forEach(function(v,i){s[i]+=v})});
    res.forEach(function(r,i){var v=s[i];r.fl.textContent=v>0?"↑↑↑".slice(0,Math.min(v,3)):v<0?"↓↓↓".slice(0,Math.min(-v,3)):"·";
      r.fl.className="rt-fl"+(v>0?" rt-plus":v<0?" rt-moins":"");r.tx.textContent=v>0?"risque plus élevé":v<0?"risque plus bas":"risque de départ"});
    var der=F.facteurs.filter(function(f){return f.id===u.dernier})[0];effet.textContent=der?der.m:"Touche un facteur pour voir ce qu'il change."}
  var box=el("div",{},
    el("div",{class:"rt-f"},el("span",{}),el("div",{class:"rt-reps"},rpub,rmen),el("b",{},"Estrogènes"),vE,el("b",{},"Ovulations"),vO,el("span",{}),ages),
    el("p",{class:"rt-cle"},el("span",{},el("i",{class:"rt-k1"}),"cycles"),el("span",{},el("i",{class:"rt-k2"}),"pause"),el("span",{},el("i",{class:"rt-k3"}),"hormones apportées"),el("span",{},el("i",{class:"rt-k4"}),"estrogènes après la ménopause")),
    el("div",{class:"rt-lev",role:"group","aria-label":"Facteurs"},boutons),effet,el("div",{class:"rt-res"},res.map(function(r){return r.n})),
    el("button",{type:"button",class:"rt-raz",onclick:function(){u.on={};u.dernier="";boutons.forEach(function(b){b.setAttribute("aria-pressed","false")});dessine()}},"Tout remettre à zéro"));
  dessine();return box}

/* Grille des pièges : "+" augmente, "-" diminue, "0" non cité ; un texte peut suivre le signe ("+ après 5 ans"). */
function pieges(e){var P=e.pieges,u=U(e.id);
  var tab=el("table",{class:"rt-mat"+(u.test?" rt-test":"")});
  var bt=el("button",{type:"button",class:"rt-btn","aria-pressed":String(!!u.test),onclick:function(){u.test=!u.test;u.vu={};peint()}});
  function peint(){tab.className="rt-mat"+(u.test?" rt-test":"");bt.textContent=u.test?"Voir les réponses":"Me tester";bt.setAttribute("aria-pressed",String(!!u.test));tab.replaceChildren();
    tab.appendChild(el("tr",{},el("th",{class:"rt-lg"}),P.colonnes.map(function(c){return el("th",{scope:"col"},c)})));
    P.lignes.forEach(function(l,li){tab.appendChild(el("tr",{},el("th",{class:"rt-lg",scope:"row"},l.t),l.c.map(function(c,ci){
      var s=c.charAt(0),reste=c.slice(1).trim(),cl=s==="+"?"rt-plus":s==="-"?"rt-moins":"rt-zero",txt=s==="+"?"↑":s==="-"?"↓":"non cité";if(reste&&s!=="0")txt+=" "+reste;
      var k=li+"-"+ci,cache=u.test&&!u.vu[k];
      return el("td",{class:cl+(u.test&&u.vu[k]?" rt-vu":""),onclick:function(){if(u.test&&!u.vu[k]){u.vu[k]=true;peint()}}},cache?"?":txt)})))})}
  peint();
  return el("div",{},el("div",{class:"rt-outil"},el("span",{},el("span",{class:"rt-puce rt-plus"},"↑ risque")," ",el("span",{class:"rt-puce rt-moins"},"↓ risque")," ",el("span",{class:"rt-puce"},"non cité")),bt),el("div",{class:"rt-grille"},tab))}

function hors(e){var H=e.hors,box=el("div",{});
  if(H.comprendre&&H.comprendre.length)ajoute(box,[el("div",{class:"rt-st"},"Ceux qu'on peut comprendre"),
    el("ul",{class:"rt-pq"},H.comprendre.map(function(x){return el("li",{},el("span",{class:"rt-org"},x.o),el("div",{},el("b",{},x.t),el("p",{},x.p)))}))]);
  if(H.tels&&H.tels.length)ajoute(box,[el("div",{class:"rt-st"},"Ceux qu'il faut apprendre tels quels"),
    el("div",{class:"rt-tels"},H.tels.map(function(x){return el("div",{},el("b",{},x.o),x.l.map(function(t){return el("span",{class:"rt-puce"},t)}))}))]);
  return box}
function nb(n,mot){return n+" "+mot+(n>1?"s":"")}

/* L'encart complet d'une entrée. lien : [href, libellé] facultatif, affiché dans le bandeau. */
function monter(e,lien){var c=el("div",{class:"rt-c"});
  if(e.regle)c.appendChild(el("p",{class:"rt-regle"},e.regle));
  c.appendChild(el("p",{class:"rt-code"},el("span",{},el("b",{},"↑"),"augmente"),el("span",{},el("b",{},"↓"),"diminue"),el("span",{},el("b",{},"="),"entraîne")));
  if(e.schema){var sc=el("div",{class:"rt-schema"});var t=document.createElement("template");t.innerHTML=e.schema.trim();sc.appendChild(t.content);c.appendChild(sc)}
  if(e.frise)c.appendChild(volet(e,"frise","Voir la frise bouger",nb(e.frise.facteurs.length,"facteur")+" à toucher",frise(e)));
  if(e.pieges)c.appendChild(volet(e,"pieges","Les "+e.pieges.lignes.length+" pièges","↑ ici, ↓ là",pieges(e)));
  if(e.hors){var a=(e.hors.comprendre||[]).length,b=(e.hors.tels||[]).reduce(function(n,x){return n+x.l.length},0);
    c.appendChild(volet(e,"hors","Hors schéma",a+" expliqués, "+b+" à apprendre",hors(e)))}
  return el("section",{class:"rt","aria-label":"Pour retenir"},
    el("header",{class:"rt-h"},el("b",{},"Pour retenir"),el("span",{},"Accès anticipé"),lien?el("a",{href:lien[0]},lien[1]):null),c)}

window.ThalamusRetenir={charger:charger,etat:function(){return etat},liste:liste,pour:pour,parId:parId,monter:monter};
})();
