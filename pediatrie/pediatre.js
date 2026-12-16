/* Pédiatre en ville (#pediatrie, 16/12/2026) : six ateliers sur les repères de l'enfant par âge.
   Module chargé à la demande par pedView() dans index.html. Contenu : pediatrie/contenu.json.
   Aucune question ne demande « est-ce normal ? » : l'étudiant produit toujours quelque chose (un âge, une prédiction, un réglage, un ordre, un cas, une réponse).
   Les scores restent sur l'appareil (localStorage), rien n'est envoyé. */
(function(){
"use strict";
var D=null,CLE="thalamus_ped_v1",vues={},etatCharge="";
var ATELIERS=[
  {id:"curseurs",groupe:0,t:"Deux curseurs",s:"L'âge habituel, et l'âge où l'on s'inquiète.",d:"3 min",ic:'<path d="M4 8h16M4 16h16"/><circle cx="9" cy="8" r="2.4" fill="var(--surface)"/><circle cx="15" cy="16" r="2.4" fill="var(--surface)"/>',f:curseurs},
  {id:"salle",groupe:0,t:"La salle d'attente",s:"Range les enfants par âge, puis compare-en deux.",d:"4 min",ic:'<circle cx="6" cy="9" r="2"/><circle cx="12" cy="7.5" r="2.5"/><circle cx="18" cy="9" r="2"/><path d="M3 18c0-2.5 1.5-4 3-4s3 1.5 3 4M8.5 18c0-3 1.6-5 3.5-5s3.5 2 3.5 5M15 18c0-2.5 1.5-4 3-4s3 1.5 3 4"/>',f:salle},
  {id:"age",groupe:1,t:"Quel âge a cet enfant ?",s:"Il entre sans âge. Estime-le, puis trouve l'intrus.",d:"6 min",ic:'<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.6a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.2 1-1.2 1.9"/><path d="M12 16.6v.1"/>',f:devine},
  {id:"grandit",groupe:1,t:"L'enfant qui grandit",s:"Inès revient à chaque révision. Annonce ce qui a changé.",d:"6 min",ic:'<path d="M4 19h16"/><path d="M5 16l4-4 4 2 6-8"/><path d="M15.5 6H19v3.5"/>',f:grandit},
  {id:"parent",groupe:2,t:"Réponds au parent",s:"Écris ta réponse, puis compare-la à la grille.",d:"5 min",ic:'<path d="M5 5h14a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 16h-6l-4.5 3.5V16H5a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 5 5z"/>',f:parent},
  {id:"fabrique",groupe:2,t:"Fabrique un enfant",s:"Compose un enfant qui va bien. Puis rends-le inquiétant.",d:"4 min",ic:'<path d="M12 4v16M4 12h16"/><circle cx="12" cy="12" r="8.5"/>',f:fabrique}
];
var GROUPES=[["Apprendre","Poser les repères"],["Consulter","Lire un enfant entier"],["Maîtriser","Expliquer et construire"]];

/* ---------- utilitaires ---------- */
function el(html){var t=document.createElement("template");t.innerHTML=html.trim();return t.content.firstChild}
function q(root,s){return root.querySelector(s)}
function qa(root,s){return Array.prototype.slice.call(root.querySelectorAll(s))}
function age(m){return m<24?m+" mois":(m%12?Math.floor(m/12)+" ans "+(m%12)+" mois":(m/12)+" ans")}
function nb(x){return String(x).replace(".",",")}
function lire(){try{return JSON.parse(localStorage.getItem(CLE)||"{}")}catch(e){return {}}}
function noter(id,pts,max){var s=lire();if(!s[id]||pts/max>=s[id][0]/s[id][1])s[id]=[pts,max];try{localStorage.setItem(CLE,JSON.stringify(s))}catch(e){}}
function icone(a,t){return '<svg width="'+t+'" height="'+t+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+a.ic+"</svg>"}
function bilan(cls,html){return '<div class="pv-bilan '+cls+'">'+html+"</div>"}
function fil(n,i){var h='<div class="pv-fil" aria-hidden="true">';for(var k=0;k<n;k++)h+='<i class="'+(k<i?"fait":k===i?"ici":"")+'"></i>';return h+"</div>"}

var CSS=".pv{max-width:860px;margin:0}.pv *{box-sizing:border-box}"
+".pv-grp{margin:26px 0 10px;display:flex;align-items:baseline;gap:10px}.pv-grp b{font-size:13px;letter-spacing:.06em;text-transform:uppercase;color:var(--lab)}.pv-grp span{font-size:13.5px;color:var(--ink-3)}"
+".pv-grille{display:grid;grid-template-columns:1fr 1fr;gap:12px}"
+".pv-tuile{display:flex;gap:14px;align-items:flex-start;text-decoration:none;color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:var(--r);padding:16px 18px;transition:border-color .15s,transform .15s}"
+".pv-tuile:hover{border-color:var(--blue);transform:translateY(-1px)}"
+".pv-pic{flex:none;width:44px;height:44px;border-radius:12px;background:var(--sky);color:var(--picto-ink);display:flex;align-items:center;justify-content:center}"
+".pv-tuile h3{margin:0 0 2px;font-size:16px;font-weight:700}.pv-tuile p{margin:0;font-size:13.5px;color:var(--ink-2);line-height:1.45}"
+".pv-meta{display:flex;gap:8px;margin-top:8px;font-size:12.5px;color:var(--ink-3);align-items:center}.pv-score{background:var(--ok-soft);color:var(--ok);border-radius:99px;padding:1px 9px;font-weight:700}"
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
+"@media(max-width:640px){.pv-grille{grid-template-columns:1fr}.pv-carte{padding:18px 16px}.pv-cur .l{grid-template-columns:1fr 70px}.pv-cur .l span{grid-column:1/3}.pv-deux{grid-template-columns:1fr}.pv-lien{margin-left:0;display:block}}";

/* ---------- accueil ---------- */
function accueil(root){
  var s=lire(),h='<div class="pv">';
  GROUPES.forEach(function(g,gi){
    h+='<div class="pv-grp"><b>'+g[0]+"</b><span>"+g[1]+'</span></div><div class="pv-grille">';
    ATELIERS.filter(function(a){return a.groupe===gi}).forEach(function(a){var sc=s[a.id];
      h+='<a class="pv-tuile" href="#pediatrie/'+a.id+'"><span class="pv-pic">'+icone(a,24)+"</span><span><h3>"+a.t+"</h3><p>"+a.s+'</p><span class="pv-meta"><span>'+a.d+"</span>"+(sc?'<span class="pv-score">Meilleur score : '+sc[0]+" / "+sc[1]+"</span>":"")+"</span></span></a>"});
    h+="</div>"});
  h+='<p class="pv-pied">Sources : '+D.sources+" Tes scores restent sur cet appareil.</p></div>";
  root.replaceChildren(el(h));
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
  if(!document.getElementById("pv-css")){var st=document.createElement("style");st.id="pv-css";st.textContent=CSS;document.head.appendChild(st)}
  fetch("pediatrie/contenu.json").then(function(r){if(!r.ok)throw new Error(r.status);return r.json()}).then(function(j){D=j;etatCharge="ok";apres()},function(){etatCharge="err";apres()});
}
/* Rend toujours le même nœud pour un même atelier : le site redessine souvent la page, la partie en cours ne doit pas repartir de zéro. */
function monter(arg,redessiner){
  arg=arg||"";
  if(etatCharge!=="ok"){
    var att=el('<div class="card empty" style="margin-top:16px"></div>');
    if(etatCharge==="err"){att.textContent="Le contenu n'a pas pu être chargé. ";var b=el('<button class="btn sm" type="button">Réessayer</button>');b.onclick=function(){etatCharge="";charger(redessiner);redessiner()};att.append(b)}
    else{att.textContent="Chargement…";charger(redessiner)}
    return att}
  if(!arg){var acc=document.createElement("div");accueil(acc);vues={};return acc}
  if(vues.arg===arg&&vues.node)return vues.node;
  var a=ATELIERS.filter(function(x){return x.id===arg})[0],n=document.createElement("div");
  if(!a){accueil(n);return n}
  a.f(n,a);vues={arg:arg,node:n};return n;
}
window.ThalamusPed={monter:monter,ateliers:ATELIERS.map(function(a){return {id:a.id,t:a.t}})};
})();
