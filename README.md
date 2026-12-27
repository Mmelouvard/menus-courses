# Menus & Courses

Appli perso de menus de la semaine et de liste de courses (web app installable). Cahier des charges : [CAHIER-DES-CHARGES.md](CAHIER-DES-CHARGES.md).

## Lancer l'appli sur le PC

```powershell
npm install
npm run dev
```

Puis ouvrir http://localhost:5173 (en mode « téléphone » dans les outils du navigateur pour voir le rendu mobile).

## Vérifier

```powershell
npm test
npm run build
```

`npm test` contrôle aussi les recettes : ingrédients connus, unités valides, cohérence viande / poisson, au moins 80 recettes dont la moitié sans viande.

## Où est quoi

| Dossier | Contenu |
|---|---|
| `src/data/` | Modèle de données, rayons, référentiel d'ingrédients (`ingredients.ts`), recettes de départ (`recettes/lot*.ts`), valeurs nutritionnelles (`nutrition.ts`, `aliments.ts` et leurs fichiers JSON) |
| `src/logique/` | Suggestions et règles, répartition sur la semaine, liste de courses, quantités, stockage sur l'appareil (`magasin.ts`), fusion et moteur de synchro (`fusion.ts`, `synchro.ts`), recettes et ingrédients créés dans l'appli (`recettesPerso.ts`), budget courses et tickets de caisse (`budget.ts`), calories et journal (`nutrition.ts`, `journal.ts`, `openfoodfacts.ts`), recherche de recettes par nom ou ingrédient et filtres (`recherche.ts`), lecture d'une recette dictée ou collée (`dictee.ts`), photo d'une recette : lecture du texte (`lecturePhoto.ts`) et remise en ordre de la page (`scan.ts`) |
| `src/synchro/` | Branchement sur Supabase : connexion au compte commun, temps réel |
| `src/ui/` | Écrans : Menu, Courses, Recettes, Calories, Réglages, fiche recette, saisie d'une recette (`EditeurRecette.tsx`), son scan (`ScanRecette.tsx`) et sa dictée (`Dictee.tsx`), ajout d'un aliment et scan (`AjoutAliment.tsx`, `Scanner.tsx`) |
| `scripts/extraire-ciqual.py` | Extrait de la table Ciqual les fichiers JSON des aliments |
| `public/` | Icônes, manifeste et `sw.js` (copie de l'appli sur le téléphone pour l'usage hors ligne) |
| `supabase/schema.sql` | Table et règles d'accès à créer dans Supabase |
| `.github/workflows/deploy.yml` | Tests puis mise en ligne sur GitHub Pages à chaque envoi sur `main` |

## Calories

- Aliments courants : table Ciqual de l'ANSES (Licence Ouverte). La table elle-même n'est pas gardée dans le projet, seulement ce qu'en extrait le script :

  ```powershell
  python -I scripts/extraire-ciqual.py "chemin\vers\table-ciqual.xlsx"
  ```

  Il écrit `src/data/aliments.json` (tous les aliments, chargé à la première recherche) et `src/data/nutrition-valeurs.json` (les aliments cités dans `src/data/nutrition.ts`). L'option `--chercher "mots"` affiche les codes des aliments, pour compléter `nutrition.ts`.
- Table utilisée : Ciqual 2025 (édition du 03/11/2025, entrepôt Recherche Data Gouv, doi:10.57745/RDMHWY).
- Calories des recettes : chaque ingrédient est relié à un aliment Ciqual dans `src/data/nutrition.ts` (avec le poids d'une pièce). Un lot de recettes qui ajoute des ingrédients exporte aussi leurs `correspondances` ; le script relève les codes dans tout `src/data/`. Un ingrédient sans correspondance, par exemple un ingrédient créé dans l'appli, est signalé sur la fiche (« sans … »). L'huile marquée « pour la friture » compte pour 15 %. `npm test` vérifie que chaque ingrédient du référentiel a sa correspondance et que chaque recette reste entre 300 et 1 500 kcal par part.
- Produits emballés : Open Food Facts, interrogé avec le seul numéro du code-barres. Le lecteur de code-barres est celui du téléphone (Android), sinon la bibliothèque `barcode-detector`, dont le fichier `.wasm` est servi par l'appli.
- Objectif du jour : formule de Mifflin-St Jeor × activité, −15 % pour perdre, +10 % pour prendre, jamais sous 1 200 kcal (femme) ou 1 500 kcal (homme). Macros : 20 % protéines, 45 % glucides, 35 % lipides.
- Le journal garde 60 jours, synchronisé avec le reste.

## Scan des recettes

- Le texte des photos est lu sur le téléphone par [Tesseract.js](https://github.com/naptha/tesseract.js), sans service extérieur ni clé. Le moteur et le français (`@tesseract.js-data/fra`) sont servis par l'appli : environ 2,3 Mo, chargés à la première photo puis gardés hors ligne par `sw.js`.
- `lecturePhoto.ts` efface les ombres, remet la photo droite (couchée ou à l'envers) et relit séparément deux colonnes lues d'un bloc.
- `scan.ts` remet la page dans l'ordre d'une recette collée (nom, temps, « Ingrédients », « Préparation »), que `dictee.ts` sait lire.
- Dans `vite.config.ts`, le fichier de langue garde son nom exact : Tesseract le cherche sous ce nom.

## Synchro et mise en ligne

Les données sont enregistrées sur l'appareil, puis partagées par Supabase quand le fichier `.env` contient l'adresse du projet et sa clé publique (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`). Vide, l'appli reste locale.

Le serveur garde un seul document par compte, avec un numéro de version. Un téléphone n'écrit que si personne n'a écrit depuis sa dernière lecture, sinon il fusionne les deux versions et réessaie. Résultat : deux coches faites en même temps sont toutes les deux gardées.

Mise en place des comptes et installation sur les téléphones : [GUIDE-MISE-EN-LIGNE.md](GUIDE-MISE-EN-LIGNE.md).

Pour essayer la version de production sur le PC (avec la copie hors ligne) :

```powershell
npm run build
npm run preview
```
