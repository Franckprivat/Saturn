# Comment je travaille sur Saturn

Cette page explique comment le projet avance : comment une modification est
préparée, vérifiée puis intégrée. Tout ce qui est décrit ici se vérifie dans
l'historique du dépôt (onglets *Pull requests* et *Actions*).

## En bref

- **Une modification = une branche = une pull request.** Rien n'arrive sur `main` sans passer par une PR.
- **Chaque PR est vérifiée automatiquement** (lint, typage, tests, build, migrations) sur les trois parties du projet.
- **Des audits réguliers** fixent les priorités : chaque audit liste les problèmes, puis une ou plusieurs PR les corrigent.
- **Un assistant de code IA (Claude Code)** prépare une partie des modifications. Je définis le besoin, je relis, je teste et je décide de fusionner.

## Le cycle d'une modification

1. **Le besoin.** Il vient d'un audit, d'un bug constaté ou d'une nouvelle fonctionnalité.
2. **La branche.** Le travail se fait sur une branche dédiée, jamais directement sur `main`.
3. **La pull request.** Sa description dit *pourquoi* la modification existe, *ce qu'elle change* et *comment elle a été vérifiée*. Exemple : [PR 14](https://github.com/Franckprivat/Saturn/pull/14).
4. **La CI.** GitHub Actions lance les vérifications ci-dessous. Une PR rouge n'est pas fusionnée.
5. **Le test à la main.** Je lance l'application (site et mobile dans Expo Go) pour vérifier le comportement réel.
6. **La fusion.** La branche est fusionnée dans `main`, puis supprimée.

## Ce que vérifie la CI

Fichier : [`.github/workflows/ci.yml`](../.github/workflows/ci.yml). Quatre jobs tournent à chaque PR :

| Job | Vérifications |
|---|---|
| Backend | ESLint, typage TypeScript, `npm audit`, tests unitaires (Jest) |
| Backend, intégration | Migrations Prisma sur une vraie base PostgreSQL, contrôle que le schéma correspond aux migrations, build, tests des règles d'accès |
| Site web | ESLint, `npm audit`, casse des fichiers statiques, build Next.js |
| Application mobile | Typage TypeScript, lint Expo |

## Les tests

- **Tests unitaires** du backend : validation des entrées (DTO), envoi des notifications, salons vocaux, compte de démonstration, etc.
- **Tests d'intégration** sur PostgreSQL : ils vérifient les règles d'accès, par exemple qu'un utilisateur ne lit pas les messages d'une conversation dont il n'est pas membre.
- Lancer les tests : voir la section *Tests* du [README](../README.md).

## La sécurité

- **Audits** : un audit complet en octobre 2026 (une faille critique, plusieurs fuites de données), corrigé dans les PR suivantes ; un second audit en décembre 2026 pour vérifier les correctifs et lister la suite.
- **Dépendances** surveillées par `npm audit` dans la CI.
- **Secrets** jamais versionnés : seuls des fichiers `.env.example` sont dans le dépôt.
- **Entrées validées** côté serveur (DTO `class-validator`), fichiers envoyés vérifiés sur leur contenu réel, routes protégées par défaut.

## Les conventions

- **Messages de commit** au format *Conventional Commits* : `feat:` (fonctionnalité), `fix:` (correction), `refactor:`, `chore:` (outillage, dépendances), `docs:`.
- **Une PR traite un seul sujet** : plus facile à relire, et à annuler si besoin.
- **Node 22** pour tout le projet (`.nvmrc`). `npm install` refuse une version trop ancienne.
- Code, commentaires et documentation en français.

## Travailler avec un assistant IA

J'utilise **Claude Code** comme un développeur de l'équipe : je lui confie une tâche précise (un audit, une correction, un écran), il prépare les modifications sur une branche à son nom (`claude/...`) et ouvre une PR. Les commits qu'il écrit portent la mention `Co-Authored-By: Claude`.

Mon rôle :
- **définir** le besoin et les priorités ;
- **relire** chaque PR et **tester** l'application moi-même ;
- **décider** de fusionner, de demander des changements ou de refuser.

Rien n'est fusionné sans mon accord, et la CI s'applique de la même façon à tout le monde.

## Les grandes étapes du projet

| PR | Sujet |
|---|---|
| [#2](https://github.com/Franckprivat/Saturn/pull/2) | Remettre la CI au vert |
| [#3](https://github.com/Franckprivat/Saturn/pull/3) | Corriger les points de l'audit d'octobre (sécurité, architecture, performance, déploiement) |
| [#4](https://github.com/Franckprivat/Saturn/pull/4) | Page d'accueil et compte de démonstration |
| [#5](https://github.com/Franckprivat/Saturn/pull/5) | Aligner la configuration locale et Docker |
| [#6](https://github.com/Franckprivat/Saturn/pull/6), [#7](https://github.com/Franckprivat/Saturn/pull/7) | Typographie et logo |
| [#8](https://github.com/Franckprivat/Saturn/pull/8) | Salons vocaux (LiveKit), Redis, notifications push, page de chat découpée en composants |
| [#9](https://github.com/Franckprivat/Saturn/pull/9), [#10](https://github.com/Franckprivat/Saturn/pull/10) | Version téléphone du site, page d'accueil comme point d'entrée |
| [#11](https://github.com/Franckprivat/Saturn/pull/11), [#12](https://github.com/Franckprivat/Saturn/pull/12) | Application mobile Expo branchée sur le backend |
| [#14](https://github.com/Franckprivat/Saturn/pull/14) | Correctifs de l'audit de décembre (notifications push, dépendances, Node 22) |
