# Historique des commits

Journal des évolutions de Kankwaki, du plus récent au plus ancien. Les identifiants correspondent à `git log`.

| Commit | Date | Description |
| --- | --- | --- |
| `81c718a` | 2026-10-04 | **feat : compétences, difficulté, identifiants, espace membre à onglets et admin en liste** |
| `0eeef5f` | 2026-10-04 | docs : historique des commits et maintenance de la base |
| `bab597b` | 2026-10-04 | **feat : logo, Montserrat, icônes et backend renforcé** |
| `c33a005` | 2026-10-04 | **feat : refonte du front et système de tâches (équité, points, calendrier)** |
| `bccb652` | 2026-10-04 | update logic and front |
| `1ff2138` | 2026-10-04 | feat(page) : ajout de la date et du planning dans l'interface |
| `de5f61c` | 2026-10-04 | feat(page) : ajout de la mention de l'auteur dans le footer |
| `36b9d18` | 2026-10-04 | Prepare Kankwaki for deployment |
| `3e342d4` | 2026-10-04 | kankwaki v1 |
| `c46a0c9` | 2026-10-04 | docs : mise à jour du README avec des détails sur l'application |
| `059611f` | 2026-10-04 | docs : ajout du cahier des charges pour l'application |
| `479d532` | 2026-10-04 | Init commit |
| `84ce1fc` | 2026-10-04 | Initial commit from Create Next App |

## Détail des derniers commits

### `81c718a` — compétences, difficulté, identifiants, espace membre et admin

- **Compétences** (table `skills`) : chaque membre a une liste de tâches qu'il sait faire. Il ne reçoit et ne peut reprendre que celles-là ; une tâche active doit toujours avoir au moins une personne qualifiée (`assertCoverage`). Le responsable habituel du mode fixe et la réassignation manuelle sont aussi contrôlés.
- **Répartition pondérée par la difficulté** (`services/fairness.ts`) : jamais deux tâches lourdes (poids 4 ou 5) à la même personne le même jour, plafond souple de points par jour, charge des 28 derniers jours, rotation (on évite de redonner la même tâche que la veille).
- **Identifiants de connexion** (`members.username`) : créés avec le membre côté admin (générés depuis le prénom si vides), modifiables par le membre, connexion identifiant + code sur `/connexion`, changement de code avec l'ancien code.
- **Routes** : `/`, `/semaine`, `/classement`, `/connexion` et l'espace membre `/moi`, `/moi/semaine`, `/moi/stats`, `/moi/reglages` (onglets). Les anciennes adresses `/?view=…` sont redirigées.
- **Classement** : podium, MVP, plus longue série, tâche reine, tendance par rapport à la période précédente, équilibre de la charge, bascule semaine/mois.
- **Administration** : membres et tâches en liste + panneau de détail (`?edit=`, `?new=1`), planning en cockpit (équilibre, vue par jour ou par membre), configuration guidée (lancement, mode, rythme, responsables habituels).
- **Base de données** : migrations `0004` (`skills`) et `0005` (`username`). À appliquer sur Turso avec `db:push` avant le déploiement.

### `0eeef5f` — documentation

Historique des commits et section sur la maintenance de la base (`pnpm db:clean`).

### `bab597b` — logo, Montserrat, icônes et backend renforcé

- **Identité visuelle** : logo Kankwaki (une maison dont la porte est une coche) utilisé dans l'interface, la favicon, l'icône iOS et les icônes d'installation (PWA) ; police Montserrat auto-hébergée par `next/font`.
- **Icônes** : les emoji sont remplacés par des icônes `lucide-react` (profil des membres, flammes, médailles, difficulté, coches). Les icônes de profil sont stockées par clé dans la colonne historique `members.emoji` (propriété `icon` dans le schéma).
- **Synchronisation du planning à venir** (`services/sync.ts`) : un changement de tâche, de membre ou d'absence met à jour les jours à venir (créneaux ajoutés, retirés ou redistribués). Les tâches déjà faites ne sont jamais modifiées.
- **Fiabilité des actions membres** : mises à jour SQL conditionnelles (une tâche proposée ne peut être prise que par une personne), correction possible sur 7 jours seulement.
- **Sécurité** : limitation persistante des essais de connexion (table `throttle`), vérification du mot de passe à temps constant, en-têtes de sécurité HTTP.
- **Administration** : écran « Aperçu » (indicateurs, alertes, charge par membre), « Journal » d'activité (table `activity`), sélecteur d'icônes, bouton « Prolonger le planning », export JSON (`/api/admin/export`).
- **Outillage** : commande `pnpm db:clean` (aperçu par défaut, `--yes`, `--all`, `--remote`).
- **Base de données** : migration `0003` (tables `activity` et `throttle`). À appliquer sur Turso avec `db:push` avant le déploiement.
- **Tests** : le test d'intégration couvre la synchronisation, la limitation des essais et le journal.

### `c33a005` — refonte du front et système de tâches

- **Design** : thème nuit/lavande minimaliste (clair et sombre), calendrier mensuel avec bande de semaine, barre d'onglets sur mobile.
- **Vues** : Aujourd'hui, Semaine, Classement et Mon espace (tâches du jour, points, série, absences, flux calendrier).
- **Tâches** : cocher une tâche (réponse immédiate), points selon la difficulté, séries, « passer la main » et reprise par un autre membre.
- **Répartition équitable** (`services/fairness.ts`) : tient compte de la difficulté, de la charge des 28 derniers jours et des absences ; utilisée par la génération, le mélange et les absences.
- **Absences** en libre-service avec redistribution automatique.
- **Calendrier personnel** : flux iCalendar privé par membre (`/api/calendar/[token]`) pour Google Agenda, Apple Calendar ou Outlook.
- **Administration** : difficulté des tâches, suppression de membres et de tâches, mélange rapide, répartition automatique.
- **Base de données** : migrations `0001` (code personnel) et `0002` (points, absences, état « fait », tâches à reprendre).

## Mettre cette page à jour

Pour régénérer la liste brute des commits :

```bash
git log --format='| `%h` | %ad | %s |' --date=short
```
