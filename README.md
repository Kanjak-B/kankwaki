# Kankwaki

Application web de gestion et de répartition des tâches ménagères au sein d'une maison.

Kankwaki permet à un administrateur de définir les membres de la maison, les tâches à effectuer et les règles de répartition. L'application génère ensuite un planning consultable directement par tous les membres, sans authentification.

## Fonctionnement

L'administrateur peut :

- gérer les membres de la maison ;
- créer et configurer les tâches ménagères ;
- définir le nombre d'occurrences quotidiennes d'une tâche ;
- choisir la durée des blocs de planning ;
- choisir une répartition fixe ou aléatoire ;
- définir une répartition de référence ;
- modifier manuellement les assignations générées.

Les membres de la maison peuvent consulter librement :

- le planning du jour ;
- les tâches attribuées à chaque personne ;
- les prochains jours déjà générés.

Seul l'administrateur doit s'authentifier.

## Génération du planning

Le planning est généré par blocs d'un nombre de jours défini par l'administrateur.

Deux modes de génération sont disponibles :

### Fixe

La répartition de référence définie par l'administrateur est reproduite pour chaque journée générée.

### Aléatoire

Les occurrences des tâches sont redistribuées entre les membres actifs lors de la génération de chaque journée.

Une fois une journée générée, son planning est enregistré et n'est jamais redistribué automatiquement.

Le dernier jour d'un bloc, le prochain bloc est généré automatiquement.

## PWA

Kankwaki est conçue comme une **Progressive Web App (PWA)**.

L'application peut être utilisée directement depuis un navigateur ou ajoutée à l'écran d'accueil d'un appareil compatible pour une expérience proche d'une application installée.

Aucune application Android ou iOS distincte n'est nécessaire.

## Stack technique

- Next.js
- React
- TypeScript
- Tailwind CSS
- shadcn/ui
- Drizzle ORM
- Turso / libSQL
- Vercel
- Vercel Cron

## Développement

Installer les dépendances :

```bash
pnpm install
```

Lancer le serveur de développement :

```bash
pnpm dev
```

L'application est ensuite disponible sur :

```text
http://localhost:3000
```

## Build

Créer un build de production :

```bash
pnpm build
```

Lancer le build localement :

```bash
pnpm start
```

## Structure générale

```text
app/
  admin/
  api/
  ...

components/

db/

lib/

public/
```

La partie publique de l'application est accessible sans authentification.

Les routes d'administration et toutes les opérations de modification sont protégées côté serveur.

## Déploiement

L'application est prévue pour être déployée sur **Vercel**.

La base de données utilise **Turso/libSQL**.

Les informations sensibles telles que les identifiants de base de données, secrets d'authentification et secrets utilisés par les tâches automatiques doivent être configurées avec des variables d'environnement et ne doivent pas être versionnées dans le dépôt.

## Philosophie du projet

Kankwaki est volontairement une application simple.

Son objectif principal est de répondre rapidement à une question :

> **Qui doit faire quoi aujourd'hui ?**

Les fonctionnalités qui n'améliorent pas directement l'organisation quotidienne de la maison doivent rester hors du cœur de l'application.