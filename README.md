# Kankwaki

Application Next.js de répartition des tâches ménagères. Consultation publique, administration authentifiée, Drizzle/libSQL, modes fixe et aléatoire, génération par blocs, PWA.

## État du poste local

La base locale et le compte administrateur sont initialisés. Le serveur déjà actif est accessible à http://localhost:3000. Les identifiants se trouvent dans `.env.local` (`ADMIN_USERNAME` et `ADMIN_PASSWORD`). Aucun membre ni tâche de démonstration n’est ajouté.

## Démarrage sur un autre poste

1. Installer les dépendances avec `pnpm install`.
2. Copier `.env.example` vers `.env.local`. Remplacer les secrets et choisir un mot de passe administrateur d’au moins 4 caractères. Ne jamais committer `.env.local`.
3. Exécuter `pnpm db:push` pour créer les tables locales (`local.db`).
4. Exécuter `pnpm db:setup` pour initialiser la maison et l’administrateur. Cette commande remplace le mot de passe de l’administrateur si elle est relancée.
5. Exécuter `pnpm dev`, puis ouvrir `/admin/login`.
6. Ajouter les membres, les tâches et leurs occurrences, enregistrer la configuration, puis démarrer le planning.

## Espace membre

Chaque membre se connecte sur `/connexion` avec son identifiant (affiché dans l’administration, modifiable par le membre) et son code. Il y retrouve ses tâches du jour, sa semaine, ses statistiques et ses réglages (identifiant, code, absences, calendrier). L’administrateur indique, pour chaque membre, les tâches qu’il sait faire.

## Maintenance de la base

`pnpm db:clean` affiche ce qui serait supprimé ; `pnpm db:clean --yes` efface le planning, les absences et le journal ; `pnpm db:clean --all --yes` efface aussi membres, tâches et configuration. Une base Turso exige `--remote`.

## Vérifications

`node node_modules/typescript/bin/tsc --noEmit`, `pnpm lint`, `pnpm build` et `node scripts/test-planning.mjs`.

Le test d’intégration utilise une base en mémoire et vérifie les règles métier essentielles. Les migrations versionnées se trouvent dans `db/migrations`. Le contrôle HTTP `node --env-file=.env.local scripts/smoke-http.mjs` vérifie la connexion, les protections et les écrans sur le serveur local actif.

## Turso et Vercel

Configurer `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `AUTH_SECRET` (32 caractères minimum) et `CRON_SECRET` dans Vercel. Initialiser les tables avec `drizzle-kit push` en fournissant les variables Turso au processus, puis lancer le script d’initialisation contre cette même base. Les secrets restent côté serveur.

Le cron `vercel.json` s’exécute quotidiennement à 22:00 UTC, soit minuit en Afrique du Sud (`Africa/Johannesburg`, fuseau par défaut). Si le fuseau de la maison change, adapter l’expression UTC dans `vercel.json`. Vercel Hobby peut déclencher le cron entre 00:00 et 00:59 ; Pro et Enterprise offrent une précision à la minute. Voir [la documentation Vercel](https://vercel.com/docs/cron-jobs/usage-and-pricing). Le moteur rattrape les blocs manqués au prochain déclenchement.

La route `/api/cron/generate` exige `Authorization: Bearer <CRON_SECRET>`. Un passage avant le dernier jour ne crée rien. Le dernier jour déclenche le bloc suivant. Une transaction et des contraintes uniques empêchent les doublons ; aucune journée existante n’est écrasée. Une référence fixe devenue incomplète bloque la génération avec une erreur.

## Installation sur smartphone

Le manifest fournit les icônes PNG 192/512, le mode standalone et une icône iOS. En production HTTPS, utiliser l’installation du navigateur Android ou « Ajouter à l’écran d’accueil » sur iOS. Aucune fonctionnalité hors ligne ni notification n’est prévue ; aucun service worker ne conserve de planning potentiellement périmé.

## Historique

La liste des commits et le détail des évolutions se trouvent dans [doc/historique.md](doc/historique.md).
