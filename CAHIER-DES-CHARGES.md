# Appli Menus & Courses : cahier des charges

*Version 1 du 15/12/2026. Appli personnelle inspirée de Jow.*

## 1. Objectif

Chaque semaine, choisir en quelques minutes ses repas parmi des suggestions adaptées, puis obtenir automatiquement la liste de courses, partagée en temps réel entre les téléphones du foyer.

## 2. Décisions prises

| Sujet | Choix |
|---|---|
| Téléphones | Android et iPhone |
| Type d'appli | Web app installable (PWA) : icône sur l'écran d'accueil, fonctionne hors connexion |
| Foyer | 2 personnes par défaut (modifiable repas par repas) |
| Repas | Nombre choisi chaque semaine |
| Création du menu | L'appli propose 12 à 15 recettes, on coche celles qu'on veut (comme Jow) |
| Recettes | Base de départ fournie + import depuis les sites (Marmiton, 750g…) |
| IA | Aucune en v1 (ajout possible plus tard pour inventer des recettes) |
| Synchronisation | Temps réel entre les téléphones, avec un compte commun au foyer |
| Hébergement | GitHub Pages pour l'appli (compte à créer), Supabase gratuit pour les données |
| Budget | Indicateur € / €€ / €€€ par recette |
| Temps de préparation | 45 min au maximum en semaine, libre le week-end |

## 3. Fonctionnalités

### 3.1 Suggestions et choix des repas

1. On indique le nombre de repas de la semaine (et le nombre de couverts s'il change).
2. L'appli propose 12 à 15 recettes et on coche celles qu'on veut. Un bouton « Autres suggestions » en propose d'autres, et une barre de recherche (nom ou ingrédient, avec filtres) permet d'ajouter une recette précise.
3. Pendant la sélection, des compteurs montrent où on en est : viande x/3, poisson, budget, repas longs.
4. Une fois la sélection validée, l'appli répartit les repas sur les jours, les recettes longues allant au week-end. On peut changer la répartition par glisser-déposer.

Règles appliquées aux suggestions :

| Règle | Type |
|---|---|
| Viande 3 fois par semaine au maximum | Bloquante : une fois la limite atteinte, les recettes avec viande sont grisées |
| Plus de 45 min de préparation : recette réservée au week-end (2 par semaine au maximum, réglable) | Bloquante |
| Pas de recette déjà cuisinée dans les 4 dernières semaines (réglable) | Bloquante |
| Recettes notées 1 ou 2 étoiles exclues | Bloquante |
| Aliments exclus dans les réglages | Bloquante |
| Saison : légumes et fruits du mois privilégiés | Préférence |
| Équilibre : au moins un repas de poisson, des féculents variés (pas 3 fois des pâtes), des légumes à chaque repas | Préférence |
| Budget : pas plus de 2 recettes €€€ dans la semaine | Préférence |
| Favoris et recettes bien notées proposés plus souvent | Préférence |

### 3.2 Liste de courses

- Générée à partir des recettes choisies : quantités additionnées, converties (g/kg, cl/l, cuillères…) et ajustées au nombre de couverts.
- Rangée par rayon, dans l'ordre de ton magasin (ordre réglable).
- Conditionnements réels : arrondi à ce qui se vend (1 pot de crème de 20 cl, 1 botte de persil, 1 barquette de lardons de 200 g).
- Placard : les produits toujours en stock (sel, huile, épices, riz…) ne sont pas ajoutés. Ils restent visibles dans une rubrique « À vérifier dans le placard ».
- Ajouts manuels (café, lessive, yaourts…), avec mémoire des produits habituels.
- Cases à cocher synchronisées : ce que l'un coche au magasin est coché aussi chez l'autre.
- Fonctionne sans réseau dans le magasin et se resynchronise ensuite.

### 3.3 Recettes

- Base de départ : environ 80 recettes du quotidien rédigées pour l'appli, avec ingrédients, quantités pour 2, étapes, temps, prix, saison et type de protéine. Au moins la moitié sans viande, pour laisser du choix malgré la règle des 3 fois.
- Import depuis un site : on colle le lien, ou sur Android on partage la page directement vers l'appli. L'appli lit la recette dans le format standard publié par le site (schema.org/Recipe) et découpe les ingrédients. Un écran de vérification s'affiche avant l'enregistrement.
- Création et modification manuelles.
- Favoris et notes de 1 à 5 étoiles.
- Historique des recettes cuisinées, qui sert à éviter les répétitions.

### 3.4 Mode cuisine

- Ingrédients puis étapes en gros caractères, une étape par écran.
- L'écran reste allumé.
- Minuteur lancé d'un appui quand une étape indique une durée (« cuire 12 min »).

### 3.5 Réglages

Couverts par défaut, temps maximum en semaine et le week-end, nombre maximum de repas avec viande, délai sans répétition, aliments exclus, produits du placard, ordre des rayons.

## 4. Architecture technique

| Élément | Choix | Pourquoi |
|---|---|---|
| Appli | Vite + React + TypeScript, avec le plugin PWA | Une seule appli pour Android et iPhone, installable et utilisable hors ligne |
| Données et synchro | Supabase gratuit (base PostgreSQL, connexion, temps réel) | Synchro instantanée entre les téléphones, données sauvegardées |
| Hors connexion | Copie locale sur le téléphone (IndexedDB) | Liste utilisable au magasin sans réseau |
| Import de recettes | Petite fonction côté Supabase qui récupère la page du site | Le navigateur du téléphone ne peut pas lire directement les pages d'autres sites |
| Hébergement | GitHub Pages | Gratuit, mis à jour à chaque envoi du code |

Données principales : recettes, ingrédients de chaque recette, référentiel d'ingrédients (rayon, conditionnement, placard, saison), menus de la semaine, liste de courses, historique, réglages du foyer.

Points de vigilance :

- **GitHub Pages n'est gratuit que pour un dépôt public.** Le code ne contient ni donnée personnelle ni mot de passe (les données sont dans Supabase, protégées par le compte), donc un dépôt public convient. Si tu préfères un dépôt privé : hébergement sur Cloudflare Pages, gratuit aussi, mais c'est un compte de plus.
- **Supabase gratuit met en pause un projet resté 7 jours sans activité.** Un usage chaque semaine suffit à l'éviter, et la copie locale permet de continuer à consulter l'appli.
- **Sur iPhone**, on installe l'appli depuis Safari (Partager puis « Sur l'écran d'accueil »). Partager une page vers l'appli ne marche que sur Android : sur iPhone, on colle le lien.

## 5. Étapes de réalisation

1. **Cœur de l'appli** : base de recettes, suggestions et sélection avec les règles, répartition sur les jours, liste de courses complète, favoris et notes, historique, réglages. Dans un premier temps sans serveur (données stockées localement), pour pouvoir tester tout de suite sur le PC.
2. **Synchro et mise en ligne** : branchement de Supabase (compte commun, temps réel, hors ligne), hébergement sur GitHub Pages, installation sur les deux téléphones.
3. **Import et mode cuisine** : import depuis les sites, mode cuisine.
4. **Plus tard (optionnel)** : IA pour inventer une recette avec les restes, menu préparé automatiquement le samedi avec notification, coût estimé en euros.

## 6. À faire de ton côté (étape 2)

Tout est détaillé pas à pas dans [GUIDE-MISE-EN-LIGNE.md](GUIDE-MISE-EN-LIGNE.md) :
- Créer un compte Supabase et un projet, lancer le script `supabase/schema.sql`, créer le compte commun du foyer, fermer les inscriptions.
- Mettre l'adresse du projet et sa clé publique dans le fichier `.env` (ou me les donner : elles ne sont pas secrètes).
- Créer un compte GitHub et un dépôt public `menus-courses`, activer Pages avec GitHub Actions. J'envoie ensuite le code.
- Installer l'appli sur les deux téléphones et s'y connecter.

## 7. Avancement

**Étape 1 réalisée le 15/12/2026** : 80 recettes (40 sans viande), suggestions et règles, répartition sur les jours, liste de courses complète, favoris et notes, historique, réglages, sauvegarde et restauration. Données stockées sur l'appareil.

Écarts avec ce document :
- Déplacer un repas se fait en touchant ⇅ puis le créneau voulu, plutôt que par glisser-déposer (plus fiable sur téléphone).
- La création et la modification manuelles de recettes passent à l'étape 3, avec l'import : c'est le même écran. (Finalement avancées : voir plus bas.)
- Ajouté : « Envoyer la liste vers Notes » en haut de la liste de courses. Il ouvre le menu de partage du téléphone (Notes sur iPhone, Samsung Notes sur Samsung) avec les articles pas encore cochés, rangés par rayon, un par ligne (convertibles en cases à cocher dans la note). Sur ordinateur, la liste est copiée. Le menu de partage ne fonctionne sur téléphone qu'une fois l'appli en ligne en HTTPS (étape 2).

**Étape 2 réalisée le 15/12/2026** : appli en ligne sur https://mmelouvard.github.io/menus-courses/, projet Supabase « menus-courses » (Paris), inscriptions fermées, compte commun créé et connexion vérifiée sur le PC. Reste à installer l'appli sur les deux téléphones (GUIDE-MISE-EN-LIGNE.md).
- Synchro : connexion au compte commun dans Réglages, temps réel, fonctionnement hors ligne avec envoi au retour du réseau. Quand les deux téléphones modifient en même temps, les deux versions sont fusionnées : deux coches faites en même temps sont toutes les deux gardées. Un réglage changé des deux côtés garde la dernière valeur envoyée.
- Appli installable (icône, écran d'accueil) et utilisable sans réseau une fois ouverte une première fois.
- Mise en ligne automatique sur GitHub Pages à chaque envoi du code, après passage des tests.

Écarts avec la section 4 :
- Copie locale dans le stockage du navigateur (localStorage) plutôt qu'IndexedDB : les données tiennent en quelques dizaines de Ko, c'est plus simple et aussi fiable.
- Copie hors ligne de l'appli par un petit fichier écrit pour l'appli (`public/sw.js`) plutôt que par le plugin PWA : moins de dépendances, même résultat.

**Étape 3, première partie (15/12/2026)** : recettes perso.
- Onglet Recettes, « ＋ Nouvelle recette » : nom, image, nombre de personnes, temps, prix, ingrédients (cherchés dans la liste, avec quantité, unité et précision), type de plat, accompagnement, étapes (une par ligne).
- Un ingrédient absent de la liste se crée sur place : rayon (deviné d'après le nom), comptage (pièce, grammes, millilitres), « toujours au placard ». Il rejoint la liste de courses au bon rayon.
- Le type de plat et l'accompagnement sont devinés d'après les ingrédients tant qu'on ne les a pas choisis. Une recette qui contient de la viande ne peut pas être enregistrée comme végétarienne, pour garder juste la limite de viande dans la semaine.
- Sur la fiche d'une recette perso : « Modifier » et « Supprimer » (elle est alors retirée des menus où elle était prévue). Sur une recette de départ : « Faire ma version », qui crée une copie modifiable ; l'originale reste.
- Filtre « Mes recettes ». Les recettes perso sont proposées dans les suggestions comme les autres et partagées entre les téléphones.
- 14 recettes asiatiques ajoutées (phở bò traditionnel, nems, sautés au wok, currys, teriyaki, aigre-doux…), dont 8 sans viande. L'ancien « Bouillon de bœuf façon phở » s'appelle maintenant « Phở express » pour le distinguer.
- 12 recettes au blender ajoutées (veloutés d'hiver complets, gaspacho, pesto d'épinards maison, crème de poivron, sauce satay, crêpes salées, clafoutis salé…), dont 10 sans viande, et filtre « 🥣 Au blender » (15 recettes avec les 3 existantes qui demandent un mixeur). Une recette perso peut être cochée « Se prépare au blender ».
- Base de départ : 106 recettes.

**Étape 3, deuxième partie (15/12/2026)** : onglet Calories, façon MyFitnessPal.
- Un profil par personne (prénom, sexe, année de naissance, taille, poids, activité, objectif perdre / garder / prendre). Objectif calculé (formule de Mifflin-St Jeor), modifiable à la main ; protéines, glucides et lipides en découlent.
- Journal du jour par personne : petit-déjeuner, déjeuner, dîner, collations. Résumé objectif − mangé = restant, avec jauges des calories et des macros. Jours précédents consultables (60 jours gardés).
- Ajout : plats du menu du jour (« J'ai mangé ça », en parts), recherche dans les recettes et dans les aliments courants (table Ciqual), aliments récents, scan d'un code-barres (Open Food Facts, numéro tapé à la main possible). Chaque entrée se modifie (quantité, repas) ou se supprime.
- Calories par part affichées sur la fiche des recettes : chacun des 176 ingrédients est relié à un aliment de la table Ciqual 2025 (3 304 aliments), avec le poids moyen d'une pièce. Les 106 recettes de départ donnent entre 420 et 1 490 kcal par part environ (une recette pour 2 avec un poulet entier ou un reblochon entier compte le tout).
- Approximations : ricotta comptée comme de la brousse et galettes de riz comme des vermicelles de riz (absentes de Ciqual), pâte de curry, sel, poivre, laurier et badiane négligés, huile de friture comptée à 15 % (la part absorbée), magret compté cuit (sa graisse fond).

**Étape 3, troisième partie (15/12/2026)** : nouvelles recettes et recherche dans le menu.
- 11 recettes du quotidien : galettes de sarrasin jambon-beurre, tarte aux lardons et oignons fondus, saucisses-purée maison, salade d'endives pomme-noix-graines-comté, 4 tartes (courgettes-chèvre-menthe, saumon-épinards, champignons-ricotta, butternut-feta-noix) et 3 pinsas (jambon cru-mozzarella, ricotta-courgette-citron, mortadelle-burrata-pistaches). 5 contiennent de la viande.
- 15 recettes originales et faciles, 45 min au plus : pâtes à la feta rôtie, orzo crémeux au citron, gnocchis gratinés façon pizza, poulet aux corn flakes, poulet miel-soja-sésame, butter chicken express, quesadillas, riz crémeux saumon-poireaux, cacio e pepe, œufs cocotte, röstis, bowl thon-mayo épicée, ramen express, patates douces farcies, mac and cheese au brocoli. 3 contiennent de la viande.
- 9 ingrédients ajoutés : galette de sarrasin, mélange de graines, base de pinsa, mortadelle, burrata, pistaches, orzo, corn flakes, mayonnaise. Approximations Ciqual : base de pinsa comptée comme du pain blanc précuit, mélange de graines comme des graines de courge.
- Choix des repas : une barre de recherche au-dessus des suggestions trouve une recette par nom ou par ingrédient (plusieurs mots possibles), avec les mêmes filtres que l'onglet Recettes ; « ＋ » l'ajoute à la semaine. Elle remplace l'ancienne fenêtre « Chercher ».
- Base de départ : 132 recettes, dont 77 sans viande ; entre 420 et 1 420 kcal par part environ.

**Étape 3, quatrième partie (15/12/2026)** : dictée des recettes, recettes incomplètes.
- « 🎤 Dicter ou coller la recette » en haut de l'éditeur (ouvert d'office pour une nouvelle recette). On dit le nom, pour combien, les temps, puis « ingrédients » et la liste, puis « étapes ». « Remplir la recette » remplit les champs ; on vérifie avant d'enregistrer.
- Micro : reconnaissance vocale du navigateur (Chrome sur Android, Safari sur iPhone) ; sinon, ou si elle est refusée, le micro du clavier dans la zone de texte. Le texte se corrige à la main avant de remplir.
- La lecture se fait sur le téléphone, par règles simples, sans service d'IA : nombres en chiffres ou en lettres, g / kg / cl / l, cuillères, pincées, boîtes, gousses, tranches ; « 1 boîte de lait de coco » devient 400 ml d'après le conditionnement, « 3 pommes de terre » 450 g. Les ingrédients sont retrouvés dans la liste (« poulet » → blanc de poulet, « cabillaud » → poisson blanc), les inconnus sont créés avec un rayon deviné. Sans ponctuation, les étapes se coupent à « ensuite », « puis », « enfin ».
- Une recette copiée d'un site se colle dans la même zone (titre, « Ingrédients », une ligne par ingrédient, « Préparation », étapes numérotées).
- Seul le nom est obligatoire pour enregistrer. Quantité non précisée : l'ingrédient apparaît sans quantité dans la recette et dans la liste de courses (un conditionnement s'il en a un). Temps inconnu : « ⏱ ? », hors du filtre « Rapide ». La fiche d'une recette perso affiche ce qui reste « À compléter ».

**Étape 3, cinquième partie (22/12/2026)** : budget courses de la semaine.
- En haut de l'onglet Courses : ce qui reste sur le budget de la semaine, et un champ pour noter le total du ticket de caisse. Le détail des tickets se déplie ; un ticket se supprime.
- Budget réglable de 50 à 400 € dans les réglages (200 € par défaut), ou « Pas de suivi » pour masquer le bloc.
- Un ticket compte pour la semaine affichée : des courses faites le samedi pour le menu suivant se notent sur la semaine prochaine. Supprimer un menu ne supprime pas ses tickets.
- Tickets et budget sont partagés entre les téléphones. Deux tickets notés en même temps sont gardés tous les deux.

**Étape 3, sixième partie (27/12/2026)** : scan des recettes.
- En haut de l'éditeur : « 📷 Photo » ouvre l'appareil photo, « 🖼️ Galerie » prend une ou plusieurs images (photo, capture d'écran). Le texte lu arrive dans la même zone que la dictée ; on le relit, puis « Remplir la recette ».
- La lecture se fait sur le téléphone, sans service d'IA : la photo n'est envoyée nulle part et n'est pas gardée. La première lecture demande du réseau (2,3 Mo à charger), les suivantes non.
- Une recette sur deux pages : la deuxième photo complète la première, ingrédients avec ingrédients et étapes avec étapes.
- Limites : texte imprimé seulement (pas l'écriture à la main) ; deux colonnes au plus ; les petites fractions (½) sont parfois mal lues, d'où la relecture avant de remplir.
- Corrigé au passage : « 1 c. à café de… » dans une recette collée n'était pas compris.

Reste pour l'étape 3 : import direct depuis l'adresse d'un site, mode cuisine.

## 8. Encore à préciser (pas bloquant)

- Ton magasin habituel, pour l'ordre des rayons par défaut (modifiable dans l'appli).
- Le nom de l'appli et son icône.
