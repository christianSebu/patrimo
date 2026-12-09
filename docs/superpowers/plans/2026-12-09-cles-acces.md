# Clés d'accès (empreinte, visage) — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** se connecter d'un toucher (WebAuthn), en plus du mot de passe (+ code TOTP).

**Architecture:** `src/lib/cles-acces.ts` (site WebAuthn depuis la config, nom d'appareil — pur), `src/lib/data/cles-acces.ts` (options et vérifications SimpleWebAuthn, défi en cookie, liste/retrait), second fournisseur Credentials `cle-acces` dans `auth.ts`, bouton sur la page de connexion, section dans l'onglet Double authentification.

**Tech Stack:** `@simplewebauthn/server` et `/browser` 14.2 (override de la dépendance facultative de next-auth), Auth.js v5, Prisma 7.

**Spec:** `docs/superpowers/specs/2026-12-09-cles-acces-design.md`

## Global Constraints

- Branche `cles-acces`. Pas de push ni de migration sans accord.
- `userVerification: "required"`, `residentKey: "required"`, `attestationType: "none"` ; défi en cookie `HttpOnly`, `Secure` (hors localhost), `SameSite=Strict`, 5 min, effacé après usage.
- `rpID`/origine depuis `AUTH_URL` ou `VERCEL_PROJECT_PRODUCTION_URL` ; en développement `http://localhost:3000` ; jamais depuis la requête.
- Connexion par clé : pas de code TOTP demandé ; essai compté dans `limiteAtteinte`.

## Review Focus

1. Pas d'adresse configurée en production → fonction indisponible (bouton masqué), pas d'erreur — test tâche 1.
2. Compteur renvoyé inférieur ou égal au compteur connu (hors 0) → refus (rejeu) — couvert par SimpleWebAuthn, vérifié tâche 2.
3. Clé retirée puis utilisée → refus — vérifié tâche 2 (recherche en base).
4. Enregistrement sans session → refus — action tâche 3.
5. Défi expiré ou absent → refus avec message — tâche 2.

---

### Task 1: Configuration pure

**Files:** Create `src/lib/cles-acces.ts`, test.

**Produces:** `siteWebAuthn(env?): { rpID: string; origine: string } | null` ; `nomAppareil(userAgent: string): string` (« iPhone », « iPad », « Android », « Mac », « Windows », « Linux », sinon « Appareil »).

- [ ] Tests : `AUTH_URL=https://patrimo.exemple.fr/` → `{ rpID: "patrimo.exemple.fr", origine: "https://patrimo.exemple.fr" }` ; `VERCEL_PROJECT_PRODUCTION_URL=patrimo.vercel.app` → https ; rien + `NODE_ENV=development` → localhost:3000 ; rien + production → null ; agents utilisateurs d'iPhone et de Windows. FAIL → implémenter → PASS → commit.

### Task 2: Données et vérifications

**Files:** `prisma/schema.prisma` (`CleAcces` : `id` String (identifiant base64url) @id, `userId` → AuthUser cascade, `clePublique` Bytes, `compteur` Int, `transports` String[], `nom` String, `createdAt`, `derniereUtilisation` DateTime?), migration `20261209160000_cles_acces`, `src/lib/data/cles-acces.ts`.

**Produces:** `optionsEnregistrement(email)`, `verifierEnregistrement(email, reponse, nom)`, `optionsConnexion()`, `verifierConnexion(reponse): Promise<{ id, email, name } | null>`, `listerCles(email)`, `retirerCle(email, id)`, `CleAccesErreur`.

- [ ] Implémenter (défi : cookie `patrimo-webauthn-defi`) ; tsc → commit.

### Task 3: Connexion et paramètres

**Files:** `src/lib/auth.ts` (fournisseur `Credentials({ id: "cle-acces", credentials: { reponse } })`), `src/app/connexion/cle-actions.ts`, `src/app/connexion/bouton-cle.tsx`, `src/app/connexion/page.tsx`, `src/app/(app)/parametres/cles-acces.tsx`, `src/app/(app)/parametres/cles-acces-actions.ts`, onglet Double authentification de `page.tsx`.

- [ ] Bouton « Se connecter avec l'empreinte ou le visage » (si `siteWebAuthn()` et navigateur compatible) ; section Clés d'accès (enregistrer cet appareil, liste, retirer, rappel TOTP). tsc, lint, build → commit.

### Task 4: Documentation et vérification

- [ ] README (Sécurité : clés d'accès, liées au domaine). Accord pour la migration ; essai local sur localhost (enregistrer, se déconnecter, se reconnecter d'un toucher, retirer).
