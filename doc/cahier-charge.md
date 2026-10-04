# Cahier des charges — Gestionnaire de tâches ménagères

## 1. Présentation du projet

### 1.1 Contexte

Le projet consiste à développer une petite application web permettant d'organiser simplement la répartition des tâches ménagères entre les personnes vivant dans une même maison.

L'application n'a pas vocation à devenir une plateforme complexe de gestion de tâches. Elle doit rester simple, rapide à utiliser et adaptée à un usage familial ou domestique.

Une personne de la maison occupe le rôle d'**administrateur**. Elle configure les membres, les tâches ménagères et les règles de génération du planning.

Les autres membres n'ont pas besoin de compte. Ils consultent directement le planning depuis la page d'accueil.

---

## 2. Objectifs

L'application doit permettre de :

- définir les personnes vivant dans la maison ;
- définir les tâches ménagères ;
- définir combien de fois chaque tâche doit être effectuée par jour ;
- attribuer une ou plusieurs tâches à une même personne ;
- générer un planning sur plusieurs jours ;
- proposer une répartition fixe ou aléatoire ;
- générer automatiquement les prochains blocs de planning ;
- permettre à l'administrateur de modifier manuellement un planning généré ;
- rendre le planning consultable publiquement sans authentification.

L'objectif principal est qu'une personne puisse ouvrir l'application et comprendre immédiatement :

> **Qui doit faire quoi aujourd'hui ?**

---

# 3. Utilisateurs

## 3.1 Administrateur

Il existe un administrateur de la maison.

L'administrateur est le seul utilisateur devant s'authentifier.

Il possède les droits de modification de l'application.

Il peut notamment :

- gérer les membres ;
- gérer les tâches ;
- configurer le planning ;
- choisir le mode de répartition ;
- choisir la durée des blocs générés ;
- démarrer le planning ;
- consulter le calendrier ;
- modifier les assignations ;
- gérer les changements nécessaires en cas d'absence d'un membre.

---

## 3.2 Membres

Les membres représentent les personnes vivant dans la maison.

Exemples :

- Alice ;
- Bob ;
- Céline.

Un membre n'est **pas un compte utilisateur**.

Il ne possède :

- ni identifiant ;
- ni mot de passe ;
- ni session ;
- ni espace personnel authentifié.

Les membres sont simplement des personnes auxquelles des tâches peuvent être assignées.

Ils consultent le planning depuis la partie publique de l'application.

---

# 4. Accès à l'application

L'application comporte deux espaces distincts.

## 4.1 Espace public

Accessible sans authentification.

Il permet de consulter :

- le planning du jour ;
- les tâches de chaque personne ;
- les autres journées du bloc de planning disponible ;
- éventuellement une vue calendrier.

Aucune modification n'est possible depuis cet espace.

---

## 4.2 Espace administrateur

Accessible uniquement après authentification.

Exemples de routes :

```text
/admin/login
/admin
/admin/members
/admin/tasks
/admin/planning
/admin/settings
```

Toutes les opérations modifiant les données doivent être protégées côté serveur.

Masquer simplement les boutons dans l'interface publique n'est pas considéré comme une protection suffisante.

---

# 5. Membres de la maison

L'administrateur doit pouvoir gérer la liste des membres.

Pour chaque membre, le système doit au minimum enregistrer :

```text
id
name
active
createdAt
updatedAt
```

L'administrateur peut :

- ajouter un membre ;
- modifier son nom ;
- désactiver un membre ;
- réactiver un membre.

La désactivation est préférable à une suppression définitive lorsqu'un membre possède déjà des assignations historiques.

---

# 6. Gestion des tâches

L'administrateur doit pouvoir créer les tâches ménagères.

Exemples :

- nettoyer ;
- cuisiner ;
- faire la vaisselle ;
- nettoyer la salle de bain / les toilettes ;
- balayer.

Chaque tâche possède au minimum :

```text
id
name
occurrencesPerDay
active
createdAt
updatedAt
```

---

## 6.1 Occurrences quotidiennes

Une tâche peut devoir être effectuée plusieurs fois pendant une même journée.

Exemple :

```text
Nettoyer                    1 fois / jour
Cuisiner                    2 fois / jour
Faire la vaisselle          1 fois / jour
Salle de bain / toilettes   1 fois / jour
Balayer                     1 fois / jour
```

Cet exemple produit donc **6 occurrences de tâches par journée**.

Une occurrence constitue une tâche à attribuer.

---

## 6.2 Libellé des occurrences

Lorsque plusieurs occurrences existent, elles peuvent éventuellement recevoir un libellé permettant de les distinguer.

Exemple :

```text
Cuisiner — midi
Cuisiner — soir
```

À défaut de libellés spécifiques, le système peut utiliser :

```text
Cuisiner #1
Cuisiner #2
```

La gestion de ces libellés peut rester simple.

---

# 7. Configuration du planning

L'administrateur configure la manière dont le planning doit être généré.

La configuration contient au minimum :

```text
date de début
nombre de jours à générer
mode de répartition
répartition de référence
état du planning
```

---

## 7.1 Date de début

L'administrateur choisit la date à laquelle le planning commence.

Exemple :

```text
5 octobre 2026
```

Aucune journée antérieure n'a besoin d'être générée.

---

## 7.2 Durée d'un bloc

L'administrateur choisit librement le nombre de jours que doit contenir un bloc de planning.

Exemples :

```text
3 jours
5 jours
7 jours
14 jours
```

Une valeur de **7 jours** peut être proposée par défaut, sans être imposée.

Exemple :

```text
Date de début : 5 octobre
Durée : 7 jours
```

Le premier bloc couvre :

```text
5 octobre → 11 octobre
```

---

# 8. Répartition de référence

Lors de la configuration initiale, l'administrateur définit une répartition de référence.

Exemple avec Alice, Bob et Céline :

```text
Alice
- Cuisiner — occurrence 1
- Cuisiner — occurrence 2

Bob
- Faire la vaisselle
- Balayer

Céline
- Nettoyer
- Salle de bain / toilettes
```

Une personne peut recevoir :

- aucune tâche ;
- une tâche ;
- plusieurs tâches.

La répartition de référence sert principalement au mode fixe.

---

# 9. Modes de génération

L'application possède deux modes de génération :

```text
FIXED
RANDOM
```

Le mode ne détermine **pas quand** une génération doit avoir lieu.

Il détermine uniquement **comment les tâches sont attribuées lorsqu'une génération a été déclenchée**.

Cette distinction est fondamentale.

---

# 10. Mode fixe

En mode `FIXED`, chaque journée générée reprend la répartition de référence définie par l'administrateur.

Exemple :

```text
Alice
- Cuisiner midi
- Cuisiner soir

Bob
- Vaisselle
- Balayer

Céline
- Nettoyer
- Salle de bain
```

Pour un bloc de 7 jours, cette répartition est appliquée aux 7 journées.

Le mode fixe répond donc à la règle :

> Lorsqu'une journée est créée, copier la répartition de référence dans cette journée.

---

# 11. Mode aléatoire

En mode `RANDOM`, les occurrences nécessaires sont redistribuées entre les membres actifs.

Exemple pour une journée :

```text
Alice
- Cuisiner midi
- Balayer

Bob
- Cuisiner soir
- Nettoyer

Céline
- Vaisselle
- Salle de bain
```

La journée suivante peut avoir une répartition différente.

---

## 11.1 Principe de l'aléatoire

L'algorithme doit volontairement rester simple.

Son rôle est de :

1. récupérer les membres actifs ;
2. récupérer les occurrences de tâches nécessaires pour la journée ;
3. mélanger ou distribuer ces occurrences ;
4. attribuer chaque occurrence à un membre ;
5. enregistrer définitivement le résultat.

Il n'est pas nécessaire dans la première version de construire un système complexe de score, de priorité ou d'équité historique.

---

## 11.2 Persistance du tirage

Le tirage aléatoire intervient uniquement lors de la génération.

Une fois générée, la répartition est enregistrée en base.

Recharger la page ne doit jamais provoquer un nouveau tirage.

Par exemple :

```text
6 octobre
Balayer → Bob
```

doit rester ainsi jusqu'à une modification volontaire de l'administrateur.

---

# 12. Première génération

Lorsque l'administrateur termine la configuration et démarre le planning, la première génération est immédiate.

Exemple :

```text
Date de début : 5 octobre
Durée : 7 jours
Mode : FIXED
```

Le système génère immédiatement :

```text
5 octobre
6 octobre
7 octobre
8 octobre
9 octobre
10 octobre
11 octobre
```

Le mode sélectionné est utilisé pour remplir chacune de ces journées.

---

# 13. Génération automatique

La génération fonctionne par **blocs**, et non selon une fenêtre glissante quotidienne.

Pour un bloc :

```text
5 → 11 octobre
```

aucun nouveau jour n'est généré les 6, 7, 8, 9 ou 10 octobre simplement parce qu'une nouvelle journée commence.

La prochaine génération intervient **le dernier jour du bloc**, donc le 11 octobre.

Le système crée alors :

```text
12 → 18 octobre
```

Le 18 octobre, il créera :

```text
19 → 25 octobre
```

Et ainsi de suite.

---

# 14. Moment de la génération automatique

La vérification automatique doit être effectuée au début du dernier jour couvert par le planning.

Exemple :

```text
Bloc actuel :
5 octobre → 11 octobre

11 octobre à 00:00
↓
génération du prochain bloc
↓
12 octobre → 18 octobre
```

L'objectif est que, dès le matin du dernier jour, les membres puissent déjà consulter le prochain bloc.

La tâche automatique peut être exécutée quotidiennement.

Elle vérifie simplement si une génération est nécessaire.

Pseudo-logique :

```text
récupérer la configuration active

identifier le dernier jour actuellement généré

si aujourd'hui correspond au dernier jour du bloc :
    générer le prochain bloc
sinon :
    ne rien faire
```

---

# 15. Application du mode lors d'une génération automatique

Lorsqu'un nouveau bloc doit être généré, le système récupère le mode actuellement configuré.

### Si le mode est FIXED

```text
génération déclenchée
        ↓
récupérer la répartition de référence
        ↓
créer N journées
        ↓
copier la répartition sur chaque journée
```

### Si le mode est RANDOM

```text
génération déclenchée
        ↓
récupérer membres + tâches
        ↓
créer N journées
        ↓
effectuer une répartition pour chaque journée
        ↓
enregistrer les résultats
```

---

# 16. Modification de la configuration

L'administrateur peut modifier certains paramètres après le démarrage du planning.

Par exemple :

```text
FIXED → RANDOM
```

Une règle importante doit être respectée :

> **Une modification de configuration ne modifie jamais automatiquement les journées déjà générées.**

Exemple :

Le planning du :

```text
12 → 18 octobre
```

a déjà été généré en mode fixe.

Le 13 octobre, l'administrateur sélectionne :

```text
RANDOM
```

Les journées du 13 au 18 restent inchangées.

Lors de la prochaine génération, le 18 octobre :

```text
19 → 25 octobre
```

sera généré en mode aléatoire.

La configuration représente donc les règles des **générations futures**.

Le calendrier généré représente les décisions **déjà prises et enregistrées**.

---

# 17. Modification manuelle du calendrier

L'administrateur doit pouvoir modifier une journée déjà générée.

Exemple :

```text
14 octobre

Bob
- Balayer
```

Bob sera absent.

L'administrateur peut remplacer l'assignation par :

```text
14 octobre

Céline
- Balayer
```

Cette modification concerne uniquement l'assignation sélectionnée.

Elle ne modifie :

- ni la répartition de référence ;
- ni les autres journées ;
- ni le mode ;
- ni les générations futures.

---

# 18. Gestion des absences

Dans la première version, aucune gestion automatisée complexe des absences n'est nécessaire.

Une absence peut être gérée directement par l'administrateur grâce à la modification du planning.

Exemple :

```text
Bob absent le 14 octobre
```

L'administrateur consulte le 14 octobre et redistribue manuellement les tâches de Bob.

Cette approche évite d'introduire inutilement :

- calendrier d'absence ;
- règles de remplacement ;
- algorithme de compensation ;
- gestion automatique des congés.

Ces fonctionnalités pourront être envisagées ultérieurement si le besoin apparaît réellement.

---

# 19. Règle d'immutabilité automatique

Une journée déjà générée ne doit jamais être régénérée automatiquement.

Le générateur crée uniquement des journées inexistantes.

Cette règle évite :

- l'écrasement des modifications manuelles ;
- les nouveaux tirages aléatoires ;
- les changements inattendus dans le planning.

La génération doit donc être **idempotente** : son exécution répétée ne doit pas créer de doublons ni modifier un bloc déjà existant.

---

# 20. Page d'accueil

La page d'accueil est publique.

Elle doit être pensée en priorité pour un smartphone.

L'information principale est le planning du jour.

Exemple :

```text
Dimanche 11 octobre

Aujourd'hui

Alice
🍳 Cuisine — midi
🍳 Cuisine — soir

Bob
🍽️ Vaisselle
🧹 Balayer

Céline
🧽 Nettoyer
🚿 Salle de bain / toilettes
```

L'utilisateur doit comprendre la répartition sans avoir besoin de se connecter ni de naviguer dans plusieurs écrans.

---

# 21. Consultation des prochains jours

Les visiteurs doivent pouvoir consulter les autres journées déjà générées.

L'interface peut proposer :

- navigation jour précédent / suivant ;
- sélecteur de date ;
- petite vue calendrier ;
- vue du bloc complet.

Exemple :

```text
‹ 10 oct.    11 oct.    12 oct. ›
```

Seules les journées déjà générées sont affichées.

---

# 22. Interface administrateur

Le tableau de bord administrateur doit rester simple.

Il peut être organisé autour de quatre sections principales :

```text
Membres
Tâches
Planning
Configuration
```

---

## 22.1 Membres

Permet de :

- consulter les membres ;
- ajouter un membre ;
- modifier un membre ;
- activer/désactiver un membre.

---

## 22.2 Tâches

Permet de :

- consulter les tâches ;
- créer une tâche ;
- modifier son nom ;
- modifier son nombre d'occurrences quotidiennes ;
- activer/désactiver une tâche.

---

## 22.3 Planning

Permet de :

- consulter les journées générées ;
- sélectionner une date ;
- voir les assignations ;
- changer la personne responsable d'une occurrence ;
- visualiser le prochain bloc disponible.

---

## 22.4 Configuration

Permet de gérer :

```text
date de début
durée d'un bloc
mode FIXED / RANDOM
répartition de référence
```

L'interface doit indiquer clairement que les modifications de configuration concernent les prochaines générations et n'écrasent pas automatiquement le calendrier existant.

---

# 23. Authentification

Seul l'administrateur nécessite une authentification.

L'application n'a donc pas besoin :

- d'inscription publique ;
- de comptes pour les membres ;
- d'invitations ;
- de rôles multiples ;
- de profils utilisateurs complexes.

Une authentification simple par session sécurisée suffit.

Les mots de passe ne doivent jamais être enregistrés en clair.

Les cookies de session doivent utiliser les protections appropriées :

```text
HttpOnly
Secure en production
SameSite approprié
```

Toutes les actions d'administration doivent vérifier la session côté serveur.

---

# 24. Architecture technique

## 24.1 Stack

Stack retenue :

```text
Next.js
TypeScript
Tailwind CSS
shadcn/ui
Drizzle ORM
Turso / libSQL
Zod
Vercel
Vercel Cron
```

---

## 24.2 Architecture générale

L'application est développée comme une application **Next.js full-stack**.

```text
                  Vercel

        ┌─────────────────────┐
        │       Next.js       │
        │                     │
        │ React               │
        │ Server Components   │
        │ Server Actions      │
        │ Route Handlers      │
        │ Auth admin          │
        │ Planning Engine     │
        └──────────┬──────────┘
                   │
                Drizzle
                   │
                   ▼
              Turso/libSQL
```

Aucun backend séparé n'est nécessaire.

---

# 25. Frontend

Le frontend utilise :

```text
Next.js
React
TypeScript
Tailwind CSS
shadcn/ui
```

L'interface doit être :

- responsive ;
- mobile-first ;
- rapide ;
- claire ;
- peu chargée visuellement.

Le smartphone constitue le support principal de consultation.

---

# 26. Backend

La logique serveur reste dans le projet Next.js.

Les opérations internes peuvent principalement utiliser les **Server Actions**.

Les Route Handlers sont utilisés lorsque cela est pertinent, notamment pour :

```text
/api/cron/generate
```

qui permet le déclenchement de la génération automatique.

La logique métier ne doit pas être placée directement dans les composants d'interface.

Une organisation possible :

```text
src/
  app/
  components/

  db/
    schema.ts
    index.ts

  actions/
    members.ts
    tasks.ts
    planning.ts
    settings.ts

  services/
    planning/
      generate.ts
      fixed.ts
      random.ts

  lib/
    auth/
    validation/
```

---

# 27. Base de données

La base de données utilise **Turso/libSQL**, avec Drizzle ORM.

Les principales entités sont :

```text
Admin
House
Member
Task
TaskOccurrence
PlanningConfig
PlanningDay
Assignment
```

Le modèle exact pourra être ajusté pendant l'implémentation afin d'éviter les tables inutiles.

---

# 28. Modèle conceptuel

## House

Représente la maison.

Champs possibles :

```text
id
name
createdAt
updatedAt
```

Même si une seule maison est prévue initialement, cette entité permet d'organiser proprement les données.

---

## Admin

Représente l'administrateur authentifié.

```text
id
username ou email
passwordHash
createdAt
updatedAt
```

---

## Member

```text
id
houseId
name
active
createdAt
updatedAt
```

---

## Task

```text
id
houseId
name
occurrencesPerDay
active
createdAt
updatedAt
```

---

## TaskOccurrence

Permet éventuellement de définir les différentes occurrences d'une tâche.

Exemple :

```text
task: Cuisiner

occurrence 1 → midi
occurrence 2 → soir
```

Champs possibles :

```text
id
taskId
position
label
```

---

## PlanningConfig

```text
id
houseId
startDate
generationDays
mode
active
createdAt
updatedAt
```

`mode` :

```text
FIXED
RANDOM
```

---

## PlanningDay

Représente une journée réellement générée.

```text
id
houseId
date
createdAt
```

Une contrainte d'unicité doit empêcher plusieurs `PlanningDay` pour la même maison et la même date.

---

## Assignment

Représente l'attribution réelle d'une occurrence à une personne.

```text
id
planningDayId
taskId
taskOccurrenceId
memberId
createdAt
updatedAt
```

Exemple :

```text
14 octobre
Cuisiner
soir
Alice
```

---

# 29. Répartition fixe de référence

La répartition fixe doit être stockée séparément des assignations réellement générées.

Elle représente un **modèle**, et non le calendrier lui-même.

Conceptuellement :

```text
FixedAssignment

id
planningConfigId
taskOccurrenceId
memberId
```

Lors d'une génération en mode fixe :

```text
FixedAssignment
        ↓
copie
        ↓
Assignment
```

Modifier ensuite une `Assignment` ne modifie donc pas le modèle fixe.

---

# 30. Moteur de génération

Le moteur peut exposer conceptuellement une fonction :

```ts
generatePlanning(config, startDate, numberOfDays)
```

Elle délègue ensuite selon le mode :

```ts
if (config.mode === "FIXED") {
  generateFixedPlanning(...)
}

if (config.mode === "RANDOM") {
  generateRandomPlanning(...)
}
```

Le moteur doit être indépendant de l'interface utilisateur.

Il doit pouvoir être appelé :

- lors du démarrage initial ;
- par la génération automatique ;
- éventuellement par une action administrative future.

---

# 31. Cron

Vercel Cron déclenche périodiquement une route serveur.

Exemple :

```text
/api/cron/generate
```

Le cron ne décide pas directement ce qu'il faut générer.

Il déclenche uniquement une **vérification**.

La logique applicative détermine ensuite si le dernier jour d'un bloc est atteint.

Cela permet de garder la règle métier dans l'application.

---

# 32. Sécurité du cron

La route de génération automatique ne doit pas être utilisable librement pour provoquer des générations arbitraires.

Elle doit être protégée selon le mécanisme approprié au déploiement Vercel.

Même si le générateur est idempotent, la route doit rester protégée.

---

# 33. Dates et fuseau horaire

La notion de « journée » est centrale dans l'application.

Le système doit donc utiliser un fuseau horaire défini pour la maison.

Les comparaisons telles que :

```text
aujourd'hui
dernier jour du bloc
date de génération
```

doivent utiliser ce fuseau horaire et non dépendre implicitement du fuseau du serveur.

Les dates du planning représentent des **dates civiles** (`YYYY-MM-DD`) et non des instants arbitraires.

---

# 34. Contraintes fonctionnelles

Le système doit garantir que :

1. une journée générée n'est jamais automatiquement écrasée ;
2. un tirage aléatoire est persistant ;
3. une modification manuelle reste enregistrée ;
4. un changement de mode n'affecte pas rétroactivement le calendrier ;
5. chaque occurrence nécessaire peut être attribuée ;
6. seuls les membres actifs sont utilisés pour de nouvelles générations ;
7. seules les tâches actives sont utilisées pour de nouvelles générations ;
8. les actions administratives sont protégées ;
9. le public possède uniquement un accès en lecture ;
10. une génération répétée ne crée pas de doublons.

---

# 35. Gestion des erreurs

L'application doit gérer proprement les situations empêchant une génération.

Exemples :

```text
aucun membre actif
aucune tâche active
configuration incomplète
répartition fixe incomplète
date invalide
```

Dans ces situations, le système ne doit pas générer silencieusement un planning incorrect.

L'administrateur doit pouvoir comprendre ce qui empêche la génération.

---

# 36. Expérience utilisateur

L'application doit privilégier la simplicité.

Le membre de la maison ne doit pas avoir à comprendre le fonctionnement interne du planning.

Son expérience principale doit être :

```text
ouvrir l'application
        ↓
voir aujourd'hui
        ↓
voir qui fait quoi
```

L'administrateur doit pouvoir effectuer les opérations courantes en quelques interactions.

---

# 37. Responsive design

L'application doit être conçue en priorité pour les petits écrans.

Ordre de priorité :

```text
1. Smartphone
2. Tablette
3. Desktop
```

La version desktop peut exploiter davantage d'espace pour la vue calendrier et l'administration.

---

# 38. Déploiement

L'application est déployée sur **Vercel**.

La base de données est hébergée sur **Turso**.

Les secrets et informations sensibles doivent être stockés dans les variables d'environnement de Vercel.

Exemples :

```text
TURSO_DATABASE_URL
TURSO_AUTH_TOKEN
AUTH_SECRET
CRON_SECRET
```

Aucun secret ne doit être exposé au navigateur.

---

# 39. Coût recherché

L'application est destinée à un usage domestique avec un très faible volume.

L'objectif est de rester dans les offres gratuites des différents services lorsque leurs conditions et quotas le permettent.

Aucune infrastructure lourde ne doit être ajoutée sans nécessité.

---

# 40. Hors périmètre de la V1

La première version ne prévoit pas :

- comptes utilisateurs pour les membres ;
- notifications push ;
- emails ;
- SMS ;
- application mobile native ;
- chat ;
- commentaires ;
- système de points ;
- gamification ;
- classement ;
- intelligence artificielle ;
- algorithme complexe d'équité ;
- échange de tâches entre membres ;
- gestion automatique complexe des absences ;
- plusieurs niveaux de permissions ;
- historique analytique avancé.

Ces fonctionnalités ne doivent pas être développées tant qu'un besoin concret ne les justifie pas.

---

# 41. MVP

La V1 est considérée comme fonctionnelle lorsque le scénario suivant fonctionne entièrement :

1. l'administrateur se connecte ;
2. il crée Alice, Bob et Céline ;
3. il crée les tâches ;
4. il définit leurs occurrences quotidiennes ;
5. il choisit une date de début ;
6. il choisit une durée, par exemple 7 jours ;
7. il choisit `FIXED` ou `RANDOM` ;
8. si nécessaire, il configure la répartition fixe ;
9. il démarre le planning ;
10. les 7 premières journées sont générées ;
11. les membres consultent le résultat publiquement ;
12. l'administrateur peut modifier une assignation ;
13. la modification reste enregistrée ;
14. le dernier jour du bloc, le système génère automatiquement le bloc suivant ;
15. les journées déjà existantes ne sont pas modifiées.

---

# 42. Résumé du fonctionnement

```text
ADMIN
  │
  ├── Membres
  ├── Tâches + occurrences
  ├── Date de début
  ├── Nombre de jours
  ├── Mode
  │     ├── FIXED
  │     └── RANDOM
  │
  └── Démarrer
          │
          ▼
   PREMIÈRE GÉNÉRATION
          │
          ▼
    Bloc de N jours
          │
          ├───────────────┐
          │               │
          ▼               ▼
     Page publique   Modification admin
          │
          │
          ▼
   Dernier jour du bloc
          │
          ▼
     Vérification Cron
          │
          ▼
   Lire configuration
          │
       ┌──┴──┐
       ▼     ▼
     FIXED  RANDOM
       │     │
       └──┬──┘
          ▼
 Générer prochain bloc
          │
          ▼
       N jours
```

---

# 43. Principe directeur

Le système repose sur une séparation simple :

> **La configuration explique comment les prochains plannings doivent être créés.**

> **Le calendrier contient ce qui a réellement été généré et éventuellement modifié par l'administrateur.**

Le générateur intervient uniquement lorsqu'un nouveau bloc doit être créé.

Le mode `FIXED` ou `RANDOM` intervient uniquement pendant cette génération.

Une fois une journée créée, elle devient une donnée persistante du calendrier et n'est plus modifiée automatiquement.

Cette règle constitue le cœur fonctionnel de l'application.

# 44. Forme

L'application doit être développée comme une Progressive Web App (PWA) installable sur Android et iOS.
Elle reste avant tout une application web Next.js responsive et mobile-first, mais elle doit pouvoir être ajoutée à l'écran d'accueil d'un smartphone et se comporter visuellement comme une application lorsqu'elle est lancée depuis celui-ci.
Prévoir notamment :
- un Web App Manifest ;
- le nom et le nom court de l'application ;
- les icônes nécessaires aux différents formats ;
- une apple-touch-icon pour iOS ;
- display: standalone ;
- les métadonnées et couleurs nécessaires ;
- un start_url approprié ;
- le support HTTPS en production via Vercel ;
- un service worker si nécessaire aux fonctionnalités PWA retenues.
L'application doit rester une application Next.js unique. Ne pas créer d'application native Android ou iOS avec React Native, Flutter, Capacitor ou une autre technologie native.