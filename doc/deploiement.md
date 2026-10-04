# Mettre Kankwaki en ligne

**Application : Vercel. Base de données : Turso/libSQL. Code : GitHub.**
Le lien HTTPS fourni par Vercel suffit pour utiliser l’application ; aucun domaine à acheter.

## 1. Créer la base sur Turso

1. Crée un compte sur [Turso](https://turso.tech), puis ouvre son tableau de bord.
2. Crée une base nommée `kankwaki`, avec le moteur **libSQL**, compatible avec le code actuel. Choisis une région proche des utilisateurs.
3. Copie l’URL de connexion, qui commence par `libsql://`.
4. Crée un token de base avec accès **lecture et écriture**, puis conserve-le. Choisis une expiration adaptée ; s’il expire, il faudra le remplacer dans Vercel.

Ces deux valeurs serviront à connecter l’application à la base. Ne mets pas `file:local.db` en production. [Compatibilité libSQL](https://docs.turso.tech/sdk/ts/quickstart).

## 2. Préparer les secrets sur ton ordinateur

Dans `C:\CODE MOOD\PROJETS\kankwaki`, crée un fichier **`.env.production.local`**. Garde `.env.local` intact.

```dotenv
TURSO_DATABASE_URL=libsql://URL_COPIEE_DEPUIS_TURSO
TURSO_AUTH_TOKEN=TOKEN_COPIE_DEPUIS_TURSO
AUTH_SECRET=SECRET_AUTH_A_GENERER
CRON_SECRET=SECRET_CRON_A_GENERER
ADMIN_USERNAME=admin
ADMIN_PASSWORD=TON_MOT_DE_PASSE_ADMIN
HOUSE_TIMEZONE=Africa/Johannesburg
```

Remplace toutes les valeurs d’exemple. Choisis un mot de passe administrateur d’au moins **4 caractères**.

Dans PowerShell, lance cette commande **deux fois**, pour obtenir deux secrets différents. Colle le premier dans `AUTH_SECRET`, le second dans `CRON_SECRET` :

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Le fichier `.env.production.local` est déjà exclu de Git. Conserve le mot de passe dans ton gestionnaire de mots de passe.

## 3. Créer les tables et le compte administrateur

Dans PowerShell, à la racine du projet, exécute ces commandes **l’une après l’autre** :

```powershell
node --env-file=.env.production.local node_modules/drizzle-kit/bin.cjs push
node --env-file=.env.production.local scripts/setup.mjs
```

La première crée les tables dans Turso. La seconde initialise la maison et enregistre le mot de passe administrateur sous forme de hash.

Attends le succès de chaque commande avant de continuer. Pour cette étape, n’utilise pas `pnpm db:setup` : il lit la configuration locale. Relancer `setup.mjs` remplacera le mot de passe administrateur.

La base en ligne démarre vide : les membres et les plannings de `local.db` ne sont pas transférés.

## 4. Envoyer le code sur GitHub

Le projet est déjà relié à [Kanjak-B/kankwaki](https://github.com/Kanjak-B/kankwaki), sur la branche `main`.

Avant l’envoi, dans `pnpm-workspace.yaml`, remplace la valeur provisoire `esbuild: set this to true or false` par `esbuild: true`. Conserve les autres lignes. Cela évite le blocage d’installation déjà rencontré.

Puis exécute :

```powershell
pnpm install
pnpm build
git status
```

Vérifie que les fichiers `.env.local`, `.env.production.local` et `local.db` ne sont pas dans les fichiers à publier. Si l’installation et la compilation réussissent :

```powershell
git add .
git commit -m "Prepare Kankwaki for deployment"
git push origin main
```

## 5. Déployer sur Vercel

1. Crée un compte sur [Vercel](https://vercel.com), connecté à ton GitHub.
2. Clique **New Project**, puis importe `Kanjak-B/kankwaki`.
3. Choisis **Next.js**, la racine du dépôt et **Node.js 22.x**. Garde les commandes d’installation et de compilation automatiques.
4. Ajoute les variables ci-dessous pour l’environnement **Production** :

| Variable | Valeur |
| --- | --- |
| `TURSO_DATABASE_URL` | La même URL que dans `.env.production.local` |
| `TURSO_AUTH_TOKEN` | Le même token Turso |
| `AUTH_SECRET` | Le même secret d’authentification |
| `CRON_SECRET` | Le même secret du cron |
| `ENABLE_EXPERIMENTAL_COREPACK` | `1` |

La dernière variable permet d’utiliser la version de pnpm indiquée dans `package.json`. [Configuration Vercel](https://vercel.com/docs/builds/configure-a-build).

`ADMIN_USERNAME`, `ADMIN_PASSWORD` et `HOUSE_TIMEZONE` servent à l’initialisation de la base : ils ne sont pas nécessaires dans Vercel.

5. Clique **Deploy**. Une fois le déploiement terminé, ouvre l’URL HTTPS fournie.

Si tu modifies ensuite une variable dans Vercel, fais un **Redeploy** pour l’appliquer. Ne connecte pas les déploiements Preview à la base de production.

## 6. Configurer la maison en ligne

1. Ouvre `https://TON-SITE.vercel.app/admin/login`.
2. Connecte-toi avec les identifiants définis à l’étape 2.
3. Ajoute les membres, puis les tâches et leurs occurrences.
4. Dans **Configuration**, choisis la date de début, la durée du bloc et le mode. Pour le mode fixe, attribue chaque occurrence.
5. Enregistre, puis clique **Démarrer le planning**.
6. Ouvre la page d’accueil dans une fenêtre privée : le planning doit être visible sans connexion.

## 7. Vérifier le renouvellement automatique

Dans Vercel, ouvre le projet → **Settings → Cron Jobs**. Vérifie la présence de `/api/cron/generate` et lance **Run** pour tester. Consulte les logs : la réponse doit être `200`. `generated: 0` est normal avant le dernier jour du bloc.

Le fichier `vercel.json` prévoit une exécution quotidienne à **22:00 UTC**, soit minuit en `Africa/Johannesburg`. Vercel envoie automatiquement le secret au cron. [Fonctionnement du cron](https://vercel.com/docs/cron-jobs/manage-cron-jobs).

Sur l’offre Hobby, le déclenchement peut arriver entre **00:00 et 00:59**. Une précision à la minute nécessite Pro ou Enterprise. Si tu changes le fuseau de la maison, adapte aussi l’horaire UTC dans `vercel.json`, puis redéploie. [Limites horaires](https://vercel.com/docs/cron-jobs/usage-and-pricing).

## 8. Partager l’application

Envoie le lien de la page d’accueil aux membres de la maison. Sur smartphone, utilise **Installer l’application** sur Android ou **Partager → Ajouter à l’écran d’accueil** sur iPhone.

L’application est utilisable en ligne dès que le planning public s’affiche, que les modifications administrateur restent enregistrées et que le test du cron réussit.



Migrate en ligne 

node --env-file=.env.production.local node_modules/drizzle-kit/bin.cjs migrate

Pour **nettoyer le planning sur Turso** :

```bash
node --env-file=.env.production.local scripts/clean-db.mjs --remote --yes
```

Pour supprimer aussi les membres, tâches et configurations :

```bash
node --env-file=.env.production.local scripts/clean-db.mjs --remote --all --yes
```

Sans `--yes`, le script affiche seulement un aperçu. Je n’ai pas exécuté le nettoyage distant.


ddd