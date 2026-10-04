# Commandes utiles

## Changer le mot de passe administrateur en local

1. Ouvre `.env.local`, à la racine du projet.
2. Modifie `ADMIN_PASSWORD` avec ton nouveau mot de passe : **4 caractères minimum**. Conserve `ADMIN_USERNAME` inchangé.
3. Dans PowerShell, à la racine du projet, exécute :

```powershell
node --env-file=.env.local scripts/setup.mjs
```

4. Attends le message `Maison et administrateur initialisés.`, puis déconnecte-toi et reconnecte-toi avec le nouveau mot de passe.

**Modifier le fichier seul ne suffit pas** : la commande remplace le mot de passe enregistré en base. Elle conserve les membres, les tâches et les plannings.

## Changer le mot de passe de l’application en ligne

1. Ouvre `.env.production.local`, créé lors du [déploiement](deploiement.md).
2. Vérifie que `TURSO_DATABASE_URL` et `TURSO_AUTH_TOKEN` correspondent à la base Turso utilisée par ton site Vercel.
3. Modifie `ADMIN_PASSWORD` avec ton nouveau mot de passe, de **4 caractères minimum**. Conserve `ADMIN_USERNAME` inchangé.
4. À la racine du projet, exécute :

```powershell
node --env-file=.env.production.local scripts/setup.mjs
```

5. Après le message de succès, déconnecte-toi du site et reconnecte-toi avec le nouveau mot de passe.

Aucun redéploiement Vercel n’est nécessaire : le changement est enregistré directement dans Turso. Garde les fichiers `.env` privés.

ok