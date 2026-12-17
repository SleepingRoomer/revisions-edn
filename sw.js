/* Thalamus : service worker du hors ligne (17/12/2026).
   But : que le site s'ouvre sans réseau, avec les fiches et les questions déjà consultées sur l'appareil.

   Règles (ne pas les inverser sans y réfléchir : un service worker mal réglé reste chez les étudiants) :
   - La page (index.html) et le contenu (programme, fiches, banque, dictionnaire, modules) : RÉSEAU D'ABORD.
     En ligne, l'étudiant a toujours la dernière version, comme sans service worker. La copie gardée ne sert que
     si le réseau ne répond pas (hors ligne, ou pas de réponse en TEMPS_MAX ms alors qu'une copie existe).
   - Polices, icônes, images, bibliothèques (vendor) : la copie gardée d'abord, mise à jour en arrière-plan.
   - Rien d'autre n'est touché : Supabase, Brevo, API GitHub (autres origines), annonce.json, envois (POST).
   - Le contenu gardé est limité à MAX_CONTENU fichiers (les plus anciens partent d'abord).

   En cas de problème : remplacer ce fichier par la version « arrêt » ci-dessous et publier. Le navigateur vérifie
   sw.js à chaque visite ; le service worker se désinscrit et vide ses copies.
     self.addEventListener("install",function(){self.skipWaiting()});
     self.addEventListener("activate",function(e){e.waitUntil(caches.keys().then(function(k){return Promise.all(k.map(function(n){return caches.delete(n)}))}).then(function(){return self.registration.unregister()}))});
   Pour un seul appareil : ouvrir thalamusedn.fr/?sans-hors-ligne (désinscrit et vide les copies de cet appareil). */
var VERSION = "1";
var STATIQUE = "thalamus-statique-v" + VERSION;
var CONTENU = "thalamus-contenu-v" + VERSION;
var TEMPS_MAX = 4000;
var MAX_CONTENU = 800;

/* Gardé dès l'installation : de quoi ouvrir l'app et ses listes sans réseau (environ 1,7 Mo). */
var PAGE = ["./"];
var PREMIER_CONTENU = ["programme.json", "fiches/index.json", "banque/index.json", "glossaire/glossaire.json"];
var PREMIER_STATIQUE = ["manifest.webmanifest", "favicon.svg", "favicon.ico", "accueil/icone-192.png",
  "polices/plus-jakarta-sans-latin-400-normal.woff2", "polices/plus-jakarta-sans-latin-500-normal.woff2",
  "polices/plus-jakarta-sans-latin-600-normal.woff2", "polices/plus-jakarta-sans-latin-700-normal.woff2"];

function garder(nom, urls) {
  /* Un fichier manquant ne doit pas empêcher l'installation : chacun est gardé à part. */
  return caches.open(nom).then(function (c) {
    return Promise.all(urls.map(function (u) {
      return fetch(u, { cache: "no-cache" }).then(function (r) { if (r.ok) return c.put(u, r) }).catch(function () {});
    }));
  });
}

self.addEventListener("install", function (e) {
  e.waitUntil(Promise.all([garder(CONTENU, PAGE.concat(PREMIER_CONTENU)), garder(STATIQUE, PREMIER_STATIQUE)]).then(function () { return self.skipWaiting() }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (noms) {
    return Promise.all(noms.filter(function (n) { return /^thalamus-/.test(n) && n !== STATIQUE && n !== CONTENU }).map(function (n) { return caches.delete(n) }));
  }).then(function () { return self.clients.claim() }));
});

function limiter() {
  return caches.open(CONTENU).then(function (c) {
    return c.keys().then(function (k) {
      if (k.length <= MAX_CONTENU) return;
      return Promise.all(k.slice(0, k.length - MAX_CONTENU).map(function (r) { return c.delete(r) }));
    });
  });
}

/* Réseau d'abord ; copie gardée si le réseau échoue, ou s'il tarde et qu'une copie existe. */
function reseauDabord(req, cle, attente) {
  var reseau = fetch(req).then(function (r) {
    if (r && r.ok && r.type === "basic") {
      var copie = r.clone();
      attente(caches.open(CONTENU).then(function (c) { return c.delete(cle).then(function () { return c.put(cle, copie) }) }).then(limiter));
    }
    return r;
  });
  var garde = caches.match(cle, { ignoreSearch: true });
  return new Promise(function (ok, ko) {
    var fini = false;
    function rendre(r) { if (!fini && r) { fini = true; ok(r) } }
    var minuterie = setTimeout(function () { garde.then(rendre) }, TEMPS_MAX);
    reseau.then(function (r) { clearTimeout(minuterie); rendre(r) }, function (err) {
      clearTimeout(minuterie);
      garde.then(function (g) { if (g) rendre(g); else if (!fini) { fini = true; ko(err) } });
    });
  });
}

/* Copie gardée d'abord, mise à jour en arrière-plan. */
function copieDabord(req, attente) {
  return caches.open(STATIQUE).then(function (c) {
    return c.match(req, { ignoreSearch: true }).then(function (g) {
      var reseau = fetch(req).then(function (r) { if (r && r.ok && r.type === "basic") return c.put(req, r.clone()).then(function () { return r }); return r });
      if (g) { attente(reseau.catch(function () {})); return g }
      return reseau;
    });
  });
}

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET" || req.headers.has("range")) return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  var p = url.pathname.replace(/^\//, "");
  var attente = function (pr) { e.waitUntil(pr) };

  /* La page : toutes les ouvertures de l'app (avec ou sans paramètres) partagent la même copie. */
  if (req.mode === "navigate") {
    if (p !== "" && p !== "index.html") return;
    e.respondWith(reseauDabord(req, "./", attente));
    return;
  }
  if (p === "sw.js" || p === "annonce.json") return;
  if (/^(programme\.json|fiches\/|banque\/|glossaire\/|retenir\/|pediatrie\/)/.test(p)) {
    e.respondWith(reseauDabord(req, url.origin + url.pathname, attente));
    return;
  }
  if (/^(polices\/|vendor\/|images\/|accueil\/|favicon\.|manifest\.webmanifest)/.test(p)) {
    e.respondWith(copieDabord(req, attente));
  }
});
