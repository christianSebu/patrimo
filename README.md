# Patrimo

Suivi de patrimoine personnel, à héberger soi-même : comptes bancaires
synchronisés, placements, crypto, immobilier et crédits réunis sur un seul
tableau de bord, avec budget et projections. Conçu pour la France (DSP2, PEA,
assurance-vie, SCI…), en euros, pour **une seule personne** par installation.

**[Voir la démo](https://christiansebu.github.io/patrimo/)** (chiffres d'exemple).

Stack : Next.js 16 (App Router), React 19, TypeScript, Prisma 7 + PostgreSQL,
Tailwind CSS 4, Recharts, Auth.js v5, Enable Banking (DSP2), Resend, Web Push.

## Fonctionnalités

- **Patrimoine personnel et professionnel** : déclarez vos sociétés (SCI, EURL,
  SARL, SASU, SAS, EI…) ; chaque compte, bien ou crédit appartient à vous ou à
  l'une d'elles. Vues Consolidé, Personnel et Professionnel (toutes les
  sociétés). **Détention** : associés et participations en cascade (holding, SCI détenue par
  une EURL…) : chaque société compte pour votre part réelle.
- **Comptes bancaires** synchronisés chaque jour via Enable Banking (DSP2), ou
  saisis à la main.
- **Placements** : PEA, PEA-PME, CTO, assurance-vie, PER ; positions par ISIN
  valorisées automatiquement (cours en euros, PRU, plus-values, frais courants).
- **Crypto** : wallets en self-custody (BTC, ETH, SOL, XRP) par adresse
  publique, et crypto détenue sur une plateforme.
- **Immobilier** : biens valorisés chaque mois via
  [Estima](https://github.com/christianSebu/Estima) (facultatif).
- **Crédits** : amortissable, in fine, paliers, différés, remboursements
  anticipés, révisions de taux ; tableau d'amortissement calculé.
- **Budget** : catégorisation par règles, virements internes, abonnements
  récurrents, plafonds mensuels, alertes (email, notification sur téléphone).
- **Projection** à 10 et 20 ans selon plusieurs scénarios, frais compris.
- **Marchés** : cartes de chaleur des grands indices.

## Installation

Trois façons d'installer Patrimo :

| | [**Bouton Vercel**](#installer-sur-vercel-en-un-clic) | [**Docker**](#installer-avec-docker) | **Manuelle** (étapes 1 à 5 ci-dessous) |
|---|---|---|---|
| Pour qui | Tout le monde, sans terminal | Auto-hébergement (serveur, NAS, autre hébergeur) | Développeurs |
| Ce qu'il faut | Comptes Vercel et GitHub | Docker | Node.js et une base Postgres (Neon…) |
| Base de données | Neon, créée par le bouton | Postgres inclus | À créer soi-même |
| Clés secrètes | À copier depuis le générateur Vercel | Générées toutes seules au premier démarrage | À générer avec une commande |
| Tables et données initiales | Au déploiement | À chaque démarrage | `prisma migrate deploy` puis `prisma db seed` |
| Compte | Page « Installation » | Page « Installation » ou commande | `npm run creer-compte` |
| Tâches planifiées | Crons Vercel | Service `taches` inclus | Crons Vercel si déployé sur Vercel |
| Accès depuis Internet | Immédiat, en HTTPS | Derrière un proxy HTTPS (Caddy, nginx…) | Selon l'hébergement |
| Mises à jour | [Récupérer le code](#mettre-à-jour) puis `git push` : Vercel redéploie et applique les migrations | `git pull` puis `docker compose up -d --build` | `git pull` puis `prisma migrate deploy` à la main |

Le **bouton Vercel** convient à la plupart des gens, **Docker** à ceux qui
veulent garder leurs données chez eux, l'installation **manuelle** à ceux qui
veulent modifier le code.

### 1. Prérequis

- Node.js 20 ou plus récent.
- Une base PostgreSQL. [Neon](https://neon.tech) (offre gratuite) convient ;
  tout Postgres 15+ aussi.
- Facultatif : un compte [Enable Banking](https://enablebanking.com) pour la
  synchronisation bancaire, [Resend](https://resend.com) pour les emails, une
  instance d'[Estima](https://github.com/christianSebu/Estima) pour
  l'immobilier.

### 2. Code et configuration

```bash
git clone https://github.com/christianSebu/patrimo.git
cd patrimo
npm install
cp .env.example .env
```

Remplir `.env` : chaque variable y est expliquée, avec la commande qui génère
les secrets. Seules `DATABASE_URL`, `AUTH_SECRET`, `AUTH_ALLOWED_EMAIL`,
`ENCRYPTION_KEY` et `CRON_SECRET` sont obligatoires.

### 3. Base de données et compte

```bash
npx prisma migrate deploy   # crée les tables
npx prisma db seed          # catégories, classes d'actifs, détenteur Personnel (sociétés : Paramètres → Mes sociétés)
npm run creer-compte -- moi@exemple.fr   # même adresse que AUTH_ALLOWED_EMAIL ; mot de passe demandé au clavier
```

### 4. Lancer

```bash
npm run dev    # http://localhost:3000
```

### 5. Déployer sur Vercel

1. Importer le dépôt dans Vercel.
2. Copier les variables de `.env` dans *Project Settings → Environment
   Variables*.
3. Déployer. Les tâches planifiées de `vercel.json` s'activent seules :
   synchronisation bancaire chaque jour à 6 h (UTC), valorisation immobilière
   le 1er du mois.
4. Quand une mise à jour du code ajoute une migration :
   `npx prisma migrate deploy` avec la `DATABASE_URL` de production.

La région de `vercel.json` (`lhr1`, Londres) est à rapprocher de celle de la
base de données.

### Installer sur Vercel en un clic

Sans terminal : un compte [Vercel](https://vercel.com) et un compte GitHub suffisent.

[![Déployer sur Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FchristianSebu%2Fpatrimo&project-name=patrimo&repository-name=patrimo&env=AUTH_ALLOWED_EMAIL,INSTALL_TOKEN,AUTH_SECRET,ENCRYPTION_KEY,CRON_SECRET&envDescription=Votre%20email%2C%20un%20jeton%20d'installation%20de%20votre%20choix%20(16%20caract%C3%A8res%20minimum)%20et%20trois%20cl%C3%A9s%20secr%C3%A8tes%20%3A%20ouvrez%20https%3A%2F%2Fgenerate-secret.vercel.app%2F32%20une%20fois%20par%20cl%C3%A9.&envLink=https%3A%2F%2Fgithub.com%2FchristianSebu%2Fpatrimo%23installer-sur-vercel-en-un-clic&products=%5B%7B%22type%22%3A%22integration%22%2C%22protocol%22%3A%22storage%22%2C%22productSlug%22%3A%22neon%22%2C%22integrationSlug%22%3A%22neon%22%7D%5D&build-command=npm%20run%20build%3Ainstallation)

1. Le bouton copie Patrimo sur votre GitHub et propose de créer la base
   **Neon** (offre gratuite).
2. Renseigner les variables demandées :
   - `AUTH_ALLOWED_EMAIL` : votre email, seul autorisé à se connecter ;
   - `INSTALL_TOKEN` : un mot de passe d'installation de votre choix
     (16 caractères minimum), demandé une seule fois à l'étape 4 ;
   - `AUTH_SECRET`, `ENCRYPTION_KEY`, `CRON_SECRET` : ouvrir
     https://generate-secret.vercel.app/32 une fois par clé et copier la valeur.
     **Ne jamais changer `ENCRYPTION_KEY` ensuite** : les IBAN et secrets
     enregistrés deviendraient illisibles.
3. Déployer. Les tables et les données initiales sont créées pendant le
   déploiement.
4. Ouvrir l'adresse de l'appli : la page **Installation** demande le jeton
   d'installation, l'email et un mot de passe. Elle disparaît dès que le
   compte existe.

Banque, emails, Estima et MCP se configurent ensuite dans *Project Settings →
Environment Variables*. Pour les mises à jour, voir
[Mettre à jour](#mettre-à-jour) : le bouton crée une copie indépendante du
dépôt, qui ne reçoit pas les nouvelles versions toute seule.

### Installer avec Docker

Pour héberger Patrimo chez soi (serveur, NAS) ou chez un autre hébergeur.
Seul [Docker](https://docs.docker.com/get-docker/) est nécessaire : ni Node.js,
ni base à créer à part.

```bash
git clone https://github.com/christianSebu/patrimo.git
cd patrimo
```

Créer un fichier `.env` avec au moins ces deux lignes :

```bash
AUTH_ALLOWED_EMAIL="moi@exemple.fr"
POSTGRES_PASSWORD="un-mot-de-passe-long"   # lettres, chiffres et tirets seulement
```

Puis :

```bash
docker compose up -d                                   # appli, base et tâches planifiées
docker compose exec app npm run creer-compte -- moi@exemple.fr
```

Ou, sans commande : ajouter `INSTALL_TOKEN="…"` (16 caractères minimum) dans
`.env` avant le premier démarrage, puis créer le compte sur la page
**Installation** qui s'ouvre à la première visite.

L'appli répond sur http://localhost:3000 (port modifiable avec `PORT` dans
`.env`). Pour y accéder depuis l'extérieur, la placer derrière un proxy HTTPS
(Caddy, Traefik, nginx) : les clés d'accès et les notifications exigent HTTPS,
et `AUTH_URL` doit alors contenir l'adresse publique.

- **Clés secrètes** : `AUTH_SECRET`, `ENCRYPTION_KEY` et `CRON_SECRET` sont
  tirées au hasard au premier démarrage et conservées dans le volume `cles`.
  Ne jamais supprimer ce volume : sans `ENCRYPTION_KEY`, les IBAN et secrets
  enregistrés deviennent illisibles. Une valeur fournie dans `.env` reste
  prioritaire.
- **Mises à jour** : `git pull` puis `docker compose up -d --build`. Les
  migrations et les données initiales s'appliquent à chaque démarrage, sans
  rien écraser.
- **Tâches planifiées** : le service `taches` lance la synchronisation
  bancaire chaque jour à 6 h et l'estimation immobilière le 1er du mois (UTC).
- **Sauvegarde** : `docker compose exec db pg_dump -U patrimo patrimo > sauvegarde.sql`.
- Banque, emails, Estima et MCP se configurent ensuite dans `.env`, comme pour
  une installation classique, puis `docker compose up -d`.

### Mettre à jour

Le bouton Vercel crée dans votre compte GitHub une **copie indépendante** du
dépôt, pas un fork : elle ne reçoit pas les nouvelles versions toute seule, et
« Redeploy » dans Vercel reconstruit l'ancienne version. Pour mettre à jour :

```bash
git clone https://github.com/<votre-compte>/patrimo.git   # votre copie, une seule fois
cd patrimo
git remote add upstream https://github.com/christianSebu/patrimo.git   # une seule fois
git pull upstream main
git push
```

Le `git push` lance un déploiement sur Vercel, et la commande de build
`npm run build:installation` (réglée par le bouton) applique les éventuelles
migrations de la base. Si vous avez créé un **fork** sur GitHub, le bouton
*Sync fork* remplace ces commandes.

Avec **Docker** : `git pull` puis `docker compose up -d --build`. Installation
**manuelle** : `git pull`, puis `npx prisma migrate deploy` avec la
`DATABASE_URL` de production.

## Estimation automatique de l'immobilier

Facultative. Sans `ESTIMA_API_URL` ni `ESTIMA_API_TOKEN`, la valeur des biens
se saisit à la main. Avec, chaque bien dont l'adresse, le type, la surface et
le nombre de pièces sont renseignés est estimé le 1er de chaque mois (et à la
demande, bouton « Estimer automatiquement »).

Le service par défaut est [Estima](https://github.com/christianSebu/Estima)
(ventes DVF, France entière, à héberger soi-même). **Tout autre estimateur
convient** s'il expose ce contrat, directement ou via un petit service
intermédiaire :

```http
POST {ESTIMA_API_URL}/api/valuations
Authorization: Bearer {ESTIMA_API_TOKEN}
Content-Type: application/json

{
  "address": "1 place de l'Hôtel de Ville 75004 Paris",
  "propertyType": "APPARTEMENT",      // ou "MAISON"
  "surface": 45,                      // m²
  "rooms": 2,                         // pièces principales
  "floor": 0,                         // facultatif, 0 = rez-de-chaussée
  "hasElevator": false,               // facultatif
  "hasOutdoor": false,                // facultatif (balcon, terrasse, jardin)
  "hasParking": true,                 // facultatif
  "condition": "BON_ETAT",            // facultatif : NEUF | BON_ETAT | A_RENOVER
  "dpeClass": "D",                    // facultatif : A à G
  "sourceApp": "patrimo",             // toujours "patrimo"
  "externalRef": "clx…"               // identifiant du bien dans Patrimo
}
```

Réponse attendue (HTTP 200 ou 201) :

```json
{
  "valuation": {
    "estimatedValue": 450000,     // valeur estimée en euros
    "pricePerSqm": 10000,          // prix au m² retenu
    "confidenceScore": 0.72,      // entre 0 et 1 (sous 0,2 : affichée « peu fiable »)
    "comparablesUsed": 24         // nombre de ventes de référence (0 si non applicable)
  }
}
```

En cas d'échec, répondre avec un statut d'erreur et `{ "error": "message" }` :
la dernière valeur du bien est conservée et le message apparaît dans le
résultat de la tâche mensuelle (`/api/cron/property-valuations`). Patrimo
attend la réponse 30 secondes au plus.

## Assistant Claude (MCP)

Patrimo peut se brancher sur Claude (claude.ai, appli Claude, Claude Code) par
le protocole MCP : vous posez vos questions en langage courant, Claude répond
avec les chiffres de Patrimo. Aucune clé d'API : c'est votre abonnement Claude
qui sert.

1. Générer un secret (32 caractères au moins) : `openssl rand -hex 32`, ou
   sous Windows `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`, et
   le mettre dans `MCP_SECRET` (`.env`, puis variables Vercel ; redéployer).
2. Dans Claude : *Paramètres → Connecteurs → Ajouter un connecteur
   personnalisé*, adresse `https://<votre-domaine>/api/mcp/<MCP_SECRET>`.
3. Exemples : « Quel est mon patrimoine net et comment a-t-il évolué cette
   année ? », « Combien ai-je dépensé en Uber depuis janvier ? », « Aide-moi à
   catégoriser mes transactions. »

Outils : `patrimoine`, `budget`, `rechercher_transactions`, `comptes`,
`credits`, `biens`, `a_categoriser` en lecture seule, et `categoriser`,
seule écriture possible (une catégorie existante sur un groupe de
transactions, avec règle facultative ; Claude doit vous demander votre accord
avant). Les IBAN, connexions bancaires et adresses de wallets ne sont jamais
transmis.

**L'adresse donne accès à vos données financières : gardez-la secrète.** En cas
de doute, changez `MCP_SECRET` et redéployez : l'ancienne adresse cesse de
fonctionner. Sans `MCP_SECRET`, le serveur est désactivé.

## Enable Banking

Enable Banking donne accès, via DSP2, aux comptes de la plupart des banques
européennes.

1. Créer un compte sur [enablebanking.com](https://enablebanking.com) et une
   application dans le *Control Panel*, environnement **Production**.
2. Garder la clé privée `.pem` générée : l'identifiant de l'application est
   `ENABLE_BANKING_APP_ID`, la clé encodée en base64 est
   `ENABLE_BANKING_PRIVATE_KEY_B64`.
3. URL de redirection à déclarer :
   `https://<votre-domaine>/comptes/connecter/callback` (et
   `http://localhost:3000/comptes/connecter/callback` pour le développement).
4. Pour un usage personnel, activer l'application en liant vos propres comptes
   depuis le Control Panel. Vérifiez les conditions d'Enable Banking : un
   service ouvert à d'autres personnes relève d'un autre cadre (statut de
   prestataire d'information sur les comptes).

Le consentement DSP2 dure 90 jours : Patrimo prévient par email avant
l'expiration et propose de reconnecter le compte.

## Sécurité

- Un seul compte, limité à `AUTH_ALLOWED_EMAIL`. Mot de passe haché (scrypt),
  tentatives de connexion limitées par adresse IP.
- Double authentification facultative (Paramètres) : code à 6 chiffres d'une
  application d'authentification, codes de secours à usage unique ; 5 codes
  faux bloquent l'étape du code 15 minutes. En cas de perte du téléphone et
  des codes, `npm run creer-compte -- <email>` réinitialise le mot de passe et
  désactive la double authentification.
- Connexion par clé d'accès (empreinte, visage, code de l'appareil), à
  enregistrer par appareil dans Paramètres → Double authentification. Une clé
  est liée au domaine de l'application (`AUTH_URL`, ou l'adresse de
  production Vercel) : changer de domaine oblige à réenregistrer les appareils.
- Mot de passe oublié : lien envoyé par email (valable 30 minutes, une seule
  fois ; nécessite Resend), la double authentification restant exigée. Sans
  Resend : `npm run creer-compte -- <email>`.
- Déconnexion après 15 minutes d'inactivité.
- Les IBAN sont chiffrés en base (AES-256-GCM, `ENCRYPTION_KEY`). Patrimo ne
  voit jamais vos identifiants bancaires : la connexion se fait chez la
  banque.
- Les tâches planifiées refusent toute requête sans `CRON_SECRET`.

## Développement

```bash
npm test          # tests unitaires
npm run lint
npx tsc --noEmit  # types
npm run build
```

Nouvelle migration : modifier `prisma/schema.prisma`, puis
`npx prisma migrate dev --name <nom>` sur une base de développement.

Notes d'architecture :

- Prisma 7 avec adaptateur `@prisma/adapter-pg` (`src/lib/db.ts`) ;
  configuration dans `prisma7.config.ts`, client généré dans
  `src/generated/prisma` (hors git, régénéré à l'installation).
- Chaque Server Action vérifie la session (`exigerSession()`).
- Spécification complète et décisions : [docs/spec-patrimo-v1.md](./docs/spec-patrimo-v1.md).

## Licence

[AGPL-3.0](./LICENSE) : libre d'utiliser, modifier et redistribuer ; toute version modifiée proposée comme service en ligne doit publier son code sous la même licence.
