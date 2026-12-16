"""Rattache chaque fiche aux collèges qui traitent son item : champ « colleges » de fiches/index.json.
« specialite » reste la matière principale (picto, dictionnaire, en-tête de fiche) et vient toujours en tête de « colleges ».
La table ci-dessous donne, par matière du site, les items annoncés au sommaire du référentiel (éditions relevées le 16/12/2026 dans les PDF, puis comparées le même jour aux sommaires en ligne des éditeurs et des collèges).
Un intervalle « 221-226 » vaut pour tous les items qu'il contient. À reprendre à chaque nouvelle édition.
Lance : python3 outils/colleges.py  (depuis la racine du dépôt). Avec --table : affiche la table à relire, sans rien écrire."""
import json, os, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TABLE = [
    ("Anatomie et cytologie pathologiques", "Anatomie pathologique, 4e éd.", "90 112 159 167 193-195 206 210 211 220 241 261 263 271-273 282 285 292 293 297-308 309-314 318-320"),
    ("Cancérologie", "Cancérologie, 5e éd.", "290-295 297-314"),
    ("Cardiologie", "Cardiologie, 2025", "152 153 203 221-226 230-238 330 331 339 342"),
    ("Médecine vasculaire", "Chirurgie vasculaire, 4e éd. 2025", "75 113 153 194 195 221-228 239 248 263 330 334 340"),
    ("Chirurgie viscérale et digestive", "Chirurgie viscérale et digestive, 4e éd. 2025", "44 201 241 253 273 276 277 280 282 287-289 294 295 301 303-305 308 334 354 356-358"),
    ("Dermatologie", "Dermatologie, 8e éd. 2022", "111-117 155 162 164 168 169 171 187 194 201 211 215 228 239 302 319 330 350"),
    ("Douleur et soins palliatifs", "Douleur, soins palliatifs, 6e éd. 2024", "40 72 94 95 99 100 134-143 199 330"),
    ("Endocrinologie", "Endocrinologie, 6e éd. 2024", "36 38 42 50 124 126 128 219 222-224 240-247 253 255 267 268 308"),
    ("Gynécologie-obstétrique", "Gynécologie-obstétrique, 6e éd. 2024", "9 12 23-31 33-44 49 58 69 124 162 247 254 255 290 300 306 312 344"),
    ("Gynécologie-obstétrique", "Gynécologie médicale, 2e éd. 2024", "12 24 25 35-44 49 58 124 125 162 290 300 306 312"),
    ("Gériatrie", "Gériatrie, 5e éd. 2021", "9 70 74 81 89 108 109 120 123 125 128-134 139-141 252 322 325 329 330 343 347"),
    ("Hépato-gastro-entérologie", "Hépato-gastro-entérologie, CDU 2022", "167 219 269 271-274 276-288 301 303-305 308 355 358"),
    ("Hématologie", "Hématologie, 5e éd. 2024", "202 212-218 220 226 275 296 315-320 329 330"),
    ("Immunologie", "Immunopathologie, 3e éd. 2022", "185-198 200-202 210-214 217 218 220"),
    ("Urgences et réanimation", "Médecine intensive, réanimation, urgences, 8e éd. 2024", "4 5 97 98 105 108 135 143 151 152 154 155 158 161 167 170 177 188 191 201 203 205 206 209 214 215 224 226 229 234 245 247 258 267 268 278-280 329-334 336-344 348 355 358-360"),
    ("Urgences et réanimation", "Urgences, 5e éd. 2024", "87 91 103 105 135 147 151 158 161 170 203 205 209 230 231 234 235 237 240 267 268 278 329 331-361 363 366"),
    ("Médecine interne", "Médecine interne, 5e éd. 2025", "1-3 22 59 72 152 185 189-195 202 210 211 213-215 217-220 224 226 239 251 257 268 275 324 330"),
    ("Médecine générale", "Médecine générale, CNGE 2024", "8 9 11 23 27 33 36 37 47 49 55 66 72 74-76 79 80 94 99 109-111 119 123 132 133 139 144-150 154 161 162 166 168 175 177 204 209 221-224 237 247-251 253 256 270 271 283 284 286 290 292 300 301 312 321 322 324 327 353"),
    ("Médecine légale et du travail", "Médecine légale et du travail, 3e éd. 2025", "5 7 9 11-14 29 57 180 182-184 186-188 290 291 367"),
    ("Médecine physique et réadaptation", "Médecine physique et de réadaptation, 8e éd. 2024", "9 21 56 93 94 104 106 109 118 120 122 125 129 196 197 199 249 256 273 328 340"),
    ("Neurochirurgie", "Neurochirurgie, 4e éd. 2025", "93 95 99 134 135 244 297 299 334 335 340 341"),
    ("Neurologie", "Neurologie, 7e éd. 2025", "72 76 82 88 91-93 95-110 118 131 132 134 151 168 299 336 340-343"),
    ("Nutrition", "Nutrition, 5e éd. 2024", "33 71 222 223 247-256 330"),
    ("Néphrologie", "Néphrologie, 11e éd. 2024", "23 24 161 193 194 201 224 247 257-268 320 330 344 348"),
    ("ORL", "ORL, 5e éd. 2022", "47 56 87-90 99 101 103 109 110 118 122 148-150 203 220 241 273 298 334 335 359"),
    ("Ophtalmologie", "Ophtalmologie, 6e éd. 2025", "47 52 81-86 102 104 187 201 224 247 335"),
    ("Orthopédie-traumatologie", "Orthopédie-traumatologie, 4e éd. 2024", "47 54 93-95 156 199 200 307 334 349 361-365"),
    ("Maladies infectieuses", "Pilly étudiant, 2e éd. 2023", "4 27 28 145-157 159-163 165-178 190 191 215 217 218 220 357 362 366"),
    ("Parasitologie", "Parasitoses et mycoses, 7e éd. 2022", "155 157 162 169-176 189-191"),
    ("Pédiatrie", "Pédiatrie, 9e éd. 2024", "13 27 30 32 33 45 47-57 59 71 89 100 105 110 137 142 146-151 154-157 159 161 163 164 168-170 174-177 186 188 189 203 204 207 212 213 215 216 219 220 224 238 240 243 245 247 249-251 253 255 256 258-260 264 269 271 274 278 283 285 286 289 297 315 329-332 334 337 343 345 346 348 353-357 359 364 365"),
    ("Pneumologie", "Pneumologie, 8e éd. 2023", "75 110 154 159 186 188 203-211 226 230 309 338 359 360"),
    ("Psychiatrie", "Psychiatrie et addictologie, 4e éd.", "1 15 55 58-80 110 121 138 144 351-353"),
    ("Rhumatologie", "Rhumatologie, 8e éd. 2024", "54 93-95 117 128 129 131 134 135 156 185 192-200 202 211 219 256 268 270 307 320 330 361"),
    ("Santé publique", "Santé publique, 6e éd.", "3-6 8 16-21 59 75-79 145 146 176 179 181 221 222 290 297 323 325 333 367"),
    ("Thérapeutique", "Thérapeutique, 6e éd. 2024", "321-330"),
    ("Urologie", "Urologie, 6e éd. 2024", "36 38 40 41 44 50 58 124-127 161 201 260 265 270 310 311 313 314 347 348"),
]
def items(s):
    r = set()
    for p in s.split():
        a, _, b = p.partition("-")
        r |= set(range(int(a), int(b or a) + 1))
    return r
par_item = {}
for matiere, _, s in TABLE:
    for i in items(s):
        par_item.setdefault(str(i), set()).add(matiere)
chemin = os.path.join(R, "fiches", "index.json")
ix = json.load(open(chemin))
if "--table" in sys.argv:
    titre = {str(f["item"]): f["titre"] for f in ix["fiches"]}
    for matiere, ref, s in TABLE:
        print("\n## %s - %s" % (matiere, ref))
        for i in sorted(items(s)):
            print("  %3d  %s" % (i, titre.get(str(i), "(pas de fiche à ce numéro)")[:90]))
    sys.exit()
n = 0
for f in ix["fiches"]:
    sp = f.get("specialite", "")
    autres = sorted(par_item.get(str(f["item"]), set()) - {sp})
    if autres:
        f["colleges"] = ([sp] if sp else []) + autres; n += 1
    else:
        f.pop("colleges", None)
open(chemin, "w").write(json.dumps(ix, indent=1, ensure_ascii=False) + "\n")
print("%d fiches rattachées à plusieurs matières sur %d" % (n, len(ix["fiches"])))
