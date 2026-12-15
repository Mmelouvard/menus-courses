# Mettre l'appli en ligne et sur les téléphones

Compter une demi-heure. Il y a deux comptes gratuits à créer : **Supabase** pour les données partagées et **GitHub** pour héberger l'appli. Tu crées les comptes et tu te connectes toi-même. Je m'occupe ensuite d'envoyer le code.

## 1. Supabase : les données partagées

1. Sur [supabase.com](https://supabase.com), clique sur **Start your project** et crée un compte. Le plus simple est de passer par le compte GitHub de l'étape 2, sinon un email suffit.
2. **New project** :
   - Name : `menus-courses`.
   - Database Password : clique sur **Generate a password**. L'appli ne s'en sert pas, pas besoin de le retenir.
   - Region : la plus proche, par exemple Europe (Paris).
   - Puis **Create new project**, et attends 1 à 2 minutes que le projet soit prêt.
3. **Créer la table** : menu de gauche **SQL Editor** → **New query**. Colle tout le contenu du fichier [supabase/schema.sql](supabase/schema.sql), puis clique sur **Run**. Le message attendu est *Success. No rows returned*.
4. **Créer le compte commun du foyer** : **Authentication** → **Users** → **Add user** → **Create new user**.
   - Email et mot de passe : ce sont ceux que vous taperez sur les deux téléphones.
   - Coche **Auto Confirm User**, puis **Create user**.
5. **Fermer les inscriptions**, pour que personne d'autre ne puisse se créer un compte : **Authentication** → **Sign In / Providers**. Désactive **Allow new users to sign up**, puis **Save**.
6. **Récupérer l'adresse et la clé** : bouton **Connect** en haut de la page du projet. Note deux valeurs :
   - la **Project URL** (`https://xxxx.supabase.co`) ;
   - la clé **publishable** (`sb_publishable_…`).

   Colle-les dans le fichier [.env](.env), ou envoie-les-moi dans la conversation : elles ne sont pas secrètes, elles sont faites pour être dans l'appli. **Ne jamais copier la clé « secret » (`sb_secret_…`).**

## 2. GitHub : l'hébergement de l'appli

1. Crée un compte sur [github.com](https://github.com).
2. **New repository** (bouton **+** en haut à droite) :
   - Repository name : `menus-courses`.
   - **Public**, c'est obligatoire pour l'hébergement gratuit. Le code ne contient ni tes données ni de mot de passe.
   - Ne coche rien d'autre (pas de README), puis **Create repository**.
3. Dans le dépôt : **Settings** → **Pages** → **Build and deployment** → **Source** : choisis **GitHub Actions**.
4. **Envoyer le code** : donne-moi ton nom d'utilisateur GitHub et je l'envoie depuis ce PC. La première fois, une fenêtre de connexion GitHub s'ouvre : c'est toi qui te connectes.
5. L'onglet **Actions** du dépôt montre la mise en ligne, qui prend environ une minute. L'appli est ensuite à l'adresse `https://<ton-compte>.github.io/menus-courses/`.

## 3. Sur chaque téléphone

**iPhone**
1. Ouvre l'adresse dans **Safari**. Ça ne marche pas depuis Chrome sur iPhone.
2. Bouton Partager (carré avec une flèche) → **Sur l'écran d'accueil**.
3. Ouvre l'appli depuis la nouvelle icône, puis **Réglages** → **Se connecter** avec le compte commun.

**Samsung**
1. Ouvre l'adresse dans **Chrome** ou **Samsung Internet**.
2. **Réglages** → **Installer**. Sinon : menu ⋮ → **Ajouter à l'écran d'accueil**.
3. Ouvre l'appli depuis l'icône, puis **Réglages** → **Se connecter**.

Ce qui se passe à la connexion :
- Le premier téléphone connecté envoie ses données sur le compte.
- Le second reprend celles du compte. S'il avait déjà des menus, ils sont réunis avec ceux du compte, rien n'est perdu.
- Ensuite, tout est partagé en temps réel : menus, liste de courses et coches, notes, favoris, réglages.

## Bon à savoir

- **Au magasin sans réseau** : l'appli s'ouvre et la liste reste utilisable. Les coches sont gardées sur le téléphone et partent dès que le réseau revient. Si les deux cochent en même temps, les deux coches sont gardées.
- **Mises à jour** : quand je modifie l'appli et que le code est envoyé sur GitHub, la nouvelle version arrive toute seule à la prochaine ouverture avec du réseau.
- **Pause de Supabase** : un projet gratuit inutilisé pendant 7 jours est mis en pause. Un usage chaque semaine suffit à l'éviter. Si l'appli affiche une erreur de synchronisation au retour de vacances, rouvre le projet depuis le tableau de bord de Supabase. Pendant ce temps, l'appli continue de marcher avec les données du téléphone.
- **Sauvegarde** : **Réglages** → **Exporter une sauvegarde**, à faire de temps en temps.
- **Se déconnecter** sur un téléphone ne déconnecte pas l'autre.
