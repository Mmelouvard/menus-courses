"""Extrait de la table Ciqual (ANSES, Licence Ouverte) les données dont l'appli a besoin.

Usage (depuis le dossier du projet) :
    python -I scripts/extraire-ciqual.py <table Ciqual .xlsx ou .xls>
    python -I scripts/extraire-ciqual.py <table> --chercher "pomme crue"

Produit :
- src/data/aliments.json : tous les aliments (code, nom, kcal, protéines, glucides, lipides pour 100 g),
  pour la recherche du journal des calories ;
- src/data/nutrition-valeurs.json : les seuls aliments cités dans src/data (nutrition.ts et lots de recettes),
  pour calculer les calories des recettes.

Les valeurs « < 0,5 » comptent pour la moitié du seuil, « traces » pour 0 ; un aliment sans calories est ignoré.
Les aliments infantiles sont écartés.
"""

import argparse
import json
import re
import sys
import unicodedata
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
DONNEES = RACINE / "src" / "data"


def lire_lignes(chemin: Path) -> list[list]:
    if chemin.suffix.lower() == ".xls":
        import xlrd

        feuille = xlrd.open_workbook(chemin).sheet_by_index(0)
        return [feuille.row_values(i) for i in range(feuille.nrows)]
    import openpyxl

    classeur = openpyxl.load_workbook(chemin, read_only=True, data_only=True)
    return [list(l) for l in classeur.worksheets[0].iter_rows(values_only=True)]


def sans_accents(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn").lower()


def trouver_colonnes(entete: list) -> dict[str, int]:
    # Les en-têtes de la table 2025 sont coupés par des retours à la ligne (« Glucides\n(g\n100 g) ») : on les recolle.
    noms = [" ".join(sans_accents(str(h or "")).replace("/", " ").split()) for h in entete]

    def premiere(*tests) -> int:
        for test in tests:
            for i, n in enumerate(noms):
                if test(n):
                    return i
        raise SystemExit(f"Colonne introuvable dans l'en-tête : {tests}")

    return {
        "code": premiere(lambda n: n == "alim_code"),
        "nom": premiere(lambda n: n == "alim_nom_fr"),
        "groupe": premiere(lambda n: n == "alim_grp_nom_fr"),
        "kcal": premiere(lambda n: "(kcal" in n and "1169" in n, lambda n: "(kcal" in n),
        "proteines": premiere(lambda n: n.startswith("proteines") and "jones" in n, lambda n: n.startswith("proteines")),
        "glucides": premiere(lambda n: n.startswith("glucides (g")),
        "lipides": premiere(lambda n: n.startswith("lipides (g")),
    }


def valeur(v) -> float | None:
    if v is None:
        return None
    if isinstance(v, (int, float)):
        return float(v)
    s = str(v).strip().replace(",", ".").replace(" ", "")
    if s in ("", "-"):
        return None
    if s.lower() == "traces":
        return 0.0
    m = re.fullmatch(r"<\s*([0-9.]+)", s)
    if m:
        return float(m.group(1)) / 2
    try:
        return float(s)
    except ValueError:
        return None


def ecrire(chemin: Path, donnees) -> None:
    texte = json.dumps(donnees, ensure_ascii=False, separators=(",", ":"))
    chemin.write_text(texte + "\n", encoding="utf-8")
    print(f"  {chemin.relative_to(RACINE)} : {len(texte) // 1024} Ko")


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("table", type=Path)
    p.add_argument("--chercher", help="affiche les aliments dont le nom contient ces mots, sans rien écrire")
    args = p.parse_args()

    lignes = lire_lignes(args.table)
    i_entete = next(i for i, l in enumerate(lignes) if any(sans_accents(str(c or "")).strip() == "alim_code" for c in l))
    col = trouver_colonnes(lignes[i_entete])
    print("Colonnes utilisées :")
    for cle in ("kcal", "proteines", "glucides", "lipides"):
        print(f"  {cle:9} ← {' '.join(str(lignes[i_entete][col[cle]]).split())}")

    aliments = []
    for l in lignes[i_entete + 1 :]:
        if len(l) <= max(col.values()) or l[col["code"]] in (None, ""):
            continue
        if "infantile" in sans_accents(str(l[col["groupe"]] or "")):
            continue
        kcal = valeur(l[col["kcal"]])
        if kcal is None:
            continue
        code = str(l[col["code"]]).strip().removesuffix(".0")
        nom = " ".join(str(l[col["nom"]]).split())
        macros = [round(valeur(l[col[c]]) or 0.0, 1) for c in ("proteines", "glucides", "lipides")]
        aliments.append([code, nom, round(kcal), *macros])
    aliments.sort(key=lambda a: sans_accents(a[1]))
    print(f"{len(aliments)} aliments avec des calories.")

    if args.chercher:
        mots = sans_accents(args.chercher).split()
        for a in aliments:
            if all(m in sans_accents(a[1]) for m in mots):
                print(f"  {a[0]:>6}  {a[2]:>4} kcal  P{a[3]:>5} G{a[4]:>5} L{a[5]:>5}  {a[1]}")
        return

    par_code = {a[0]: a[2:] for a in aliments}
    sources = "".join(f.read_text(encoding="utf-8") for f in sorted(DONNEES.rglob("*.ts")))
    cites = sorted(set(re.findall(r"ciqual:\s*'(\d+)'", sources)), key=int)
    absents = [c for c in cites if c not in par_code]
    ecrire(DONNEES / "aliments.json", aliments)
    ecrire(DONNEES / "nutrition-valeurs.json", {c: par_code[c] for c in cites if c in par_code})
    if absents:
        print(f"ATTENTION : codes cités dans src/data mais absents de la table : {', '.join(absents)}")
        sys.exit(1)


if __name__ == "__main__":
    main()
