"""Construit glossaire/glossaire.json depuis glossaire/source.py et les fiches du site.
Pour chaque sens : ajoute « vu », les items dont la fiche contient le terme (dans le périmètre sp/it), au plus 12.
Lance : python3 outils/glossaire.py  (depuis la racine du dépôt). Avec --manquants : liste les sigles des fiches sans entrée."""
import json, glob, os, re, sys, runpy, collections
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = runpy.run_path(os.path.join(R, "glossaire", "source.py"))
ix = json.load(open(os.path.join(R, "fiches", "index.json")))
spec = {str(f["item"]): f.get("specialite", "") for f in ix["fiches"]}
def texts(o):
    if isinstance(o, str): yield o
    elif isinstance(o, dict):
        for v in o.values(): yield from texts(v)
    elif isinstance(o, list):
        for v in o: yield from texts(v)
corpus = {}
for p in glob.glob(os.path.join(R, "fiches", "[0-9]*.json")):
    it = os.path.basename(p)[:-5]; f = json.load(open(p))
    corpus[it] = " ".join(t.replace("**", "") for s in f.get("sections", []) if s.get("type") not in ("sources",) for t in texts(s.get("blocs", [])) )
def rx(forms, ci):
    alt = "|".join(re.escape(x) for x in sorted(forms, key=len, reverse=True))
    return re.compile(r"(?<![\w-])(?:" + alt + r")(?![\w-])", re.I if ci else 0)
def scope_ok(it, o):
    if it in o.get("ex", []): return False
    if o.get("it") or o.get("sp"): return it in o.get("it", []) or spec.get(it) in o.get("sp", [])
    return True
out = []
for kind, rows in (("sigle", src["A"]), ("terme", src["T"])):
    for r in rows:
        if kind == "sigle": t, l, d, x, o = r
        else:
            t, d, x, o = r; l = ""
            if not o.get("sp") and not o.get("it") and not o.get("g"): o = dict(o, sp=src["PSY"])
        forms = [t] + o.get("v", [])
        r_ = rx(forms, kind == "terme")
        vu = sorted([it for it, txt in corpus.items() if scope_ok(it, o) and r_.search(txt)], key=int)
        e = {"t": t, "k": kind, "d": d}
        if l: e["l"] = l
        if x: e["x"] = x
        if o.get("v"): e["v"] = o["v"]
        if o.get("sp"): e["sp"] = o["sp"]
        if o.get("it"): e["it"] = o["it"]
        if o.get("ex"): e["ex"] = o["ex"]
        e["vu"] = vu[:12]; e["n"] = len(vu)
        out.append(e)
doc = {"glossaire": 1, "maj": __import__("datetime").date.today().isoformat(), "relu": False, "entrees": out}
json.dump(doc, open(os.path.join(R, "glossaire", "glossaire.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print(len(out), "entrées ;", sum(1 for e in out if not e["n"]), "sans occurrence :", [e["t"] for e in out if not e["n"]])
if "--manquants" in sys.argv:
    have = set(); [have.update([e["t"]] + e.get("v", [])) for e in out]
    c = collections.Counter()
    for it, txt in corpus.items():
        for w in re.findall(r"(?<![\w-])[A-Z][A-Z0-9]{1,7}(?![\w-])", txt):
            if w not in have: c[w] += 1
    for w, n in c.most_common(150): print(w, n)
