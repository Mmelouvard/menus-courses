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
| `src/data/` | Modèle de données, rayons, référentiel d'ingrédients (`ingredients.ts`), recettes de départ (`recettes/lot*.ts`) |
| `src/logique/` | Suggestions et règles, répartition sur la semaine, liste de courses, quantités, stockage sur l'appareil (`magasin.ts`), fusion et moteur de synchro (`fusion.ts`, `synchro.ts`), recettes et ingrédients créés dans l'appli (`recettesPerso.ts`) |
| `src/synchro/` | Branchement sur Supabase : connexion au compte commun, temps réel |
| `src/ui/` | Écrans : Menu, Courses, Recettes, Réglages, fiche recette, saisie d'une recette (`EditeurRecette.tsx`) |
| `public/` | Icônes, manifeste et `sw.js` (copie de l'appli sur le téléphone pour l'usage hors ligne) |
| `supabase/schema.sql` | Table et règles d'accès à créer dans Supabase |
| `.github/workflows/deploy.yml` | Tests puis mise en ligne sur GitHub Pages à chaque envoi sur `main` |

## Synchro et mise en ligne

Les données sont enregistrées sur l'appareil, puis partagées par Supabase quand le fichier `.env` contient l'adresse du projet et sa clé publique (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`). Vide, l'appli reste locale.

Le serveur garde un seul document par compte, avec un numéro de version. Un téléphone n'écrit que si personne n'a écrit depuis sa dernière lecture, sinon il fusionne les deux versions et réessaie. Résultat : deux coches faites en même temps sont toutes les deux gardées.

Mise en place des comptes et installation sur les téléphones : [GUIDE-MISE-EN-LIGNE.md](GUIDE-MISE-EN-LIGNE.md).

Pour essayer la version de production sur le PC (avec la copie hors ligne) :

```powershell
npm run build
npm run preview
```
