# Double authentification (TOTP) — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 2FA TOTP facultative : activation dans Paramètres, code demandé à la connexion, codes de secours.

**Architecture:** `src/lib/totp.ts` (RFC 6238, base32, codes de secours — pur), `src/lib/data/deux-facteurs.ts` (activation, vérification, désactivation, avec chiffrement `encrypt`/`decrypt` existant), Auth.js `authorize` reçoit `code`, formulaire de connexion client en deux étapes, section Paramètres.

**Tech Stack:** Next 16, Auth.js v5 Credentials, Prisma 7, `node:crypto`, `qrcode`.

**Spec:** `docs/superpowers/specs/2026-12-09-deux-facteurs-design.md`

## Global Constraints

- Branche `deux-facteurs`. Pas de push ni de migration sans accord.
- TOTP : HMAC-SHA1, pas 30 s, 6 chiffres, ±1 pas, secret 20 octets base32 ; anti-rejeu par dernier pas.
- 10 codes de secours de 10 caractères (alphabet `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`), empreintes SHA-256, usage unique.
- Secret chiffré par `encrypt` (`src/lib/crypto.ts`). Seule nouvelle dépendance : `qrcode` (+ `@types/qrcode`).
- Chaque essai de connexion compte dans `limiteAtteinte`.

## Review Focus

1. Code du pas précédent ou suivant accepté, deux pas d'écart refusé — test tâche 1.
2. Même code présenté deux fois → refusé la seconde — test tâche 1.
3. Code de secours avec tirets, espaces ou minuscules → accepté puis épuisé — test tâche 2.
4. Activation non confirmée : la connexion ne demande pas de code — test tâche 2 (`exigeSecondFacteur`).
5. Mot de passe faux + code juste → refusé sans révéler que la 2FA existe — vérifié tâche 3.

---

### Task 1: TOTP pur

**Files:** Create `src/lib/totp.ts`, `src/lib/totp.test.ts`.

**Produces:** `base32Encode(b: Buffer): string`, `base32Decode(s: string): Buffer`, `codeTotp(secret: Buffer, pas: number): string`, `pasCourant(ms: number): number`, `verifierTotp(secret: Buffer, code: string, ms: number, dernierPas: number | null): number | null` (pas accepté ou null), `genererSecret(): Buffer`, `urlOtpauth(email: string, secretB32: string): string`, `genererCodesSecours(n = 10): string[]`, `empreinteCodeSecours(code: string): string` (normalise : majuscules, sans espaces ni tirets).

- [ ] Tests : vecteurs RFC 6238 (secret ASCII `12345678901234567890`, SHA1, 6 derniers chiffres) — T=59 → `287082`, T=1111111109 → `081804`, T=1111111111 → `050471`, T=1234567890 → `005924`, T=2000000000 → `279037` ; base32 aller-retour ; ±1 pas accepté, ±2 refusé ; rejeu refusé (`dernierPas` = pas du code) ; code non numérique refusé ; 10 codes distincts de 10 caractères de l'alphabet ; `empreinteCodeSecours("ab12-cd34 ef")` = `empreinteCodeSecours("AB12CD34EF")`. FAIL → implémenter → PASS → commit `feat(2fa): TOTP et codes de secours`.

### Task 2: Données

**Files:** `prisma/schema.prisma` (`AuthUser` : `totpSecret String?`, `totpActif Boolean @default(false)`, `totpDernierPas Int?`, `codesSecours String[] @default([])`), migration `20261209140000_deux_facteurs` (écrite), `src/lib/data/deux-facteurs.ts`, test.

**Produces:**
- pur : `exigeSecondFacteur(u: { totpActif: boolean; totpSecret: string | null }): boolean` ; `indexCodeSecours(code: string, empreintes: string[]): number`.
- `demarrerActivation(email)` → `{ cle: string; url: string; qr: string /* data URL SVG */ }` (secret en attente, `totpActif` false) ;
- `confirmerActivation(email, code)` → `string[]` (codes en clair) ou erreur `DeuxFacteursErreur` ;
- `verifierSecondFacteur(email, code)` → boolean (TOTP avec mise à jour de `totpDernierPas`, sinon code de secours retiré) ;
- `desactiver(email, code)` ; `regenererCodes(email, code)` → `string[]`.

- [ ] Tests purs (`exigeSecondFacteur` faux si secret sans `totpActif` ; `indexCodeSecours` normalise). FAIL → implémenter (+ `npm install qrcode @types/qrcode`) → tests, tsc → commit `feat(2fa): données et vérification`.

### Task 3: Connexion

**Files:** `src/lib/auth.ts` (credentials `code` ; classes `CodeRequis`, `CodeInvalide` étendant `CredentialsSignin` avec `code = "2fa_requis"` / `"2fa_invalide"` ; ordre : limite, utilisateur, mot de passe, puis 2FA), `src/app/connexion/actions.ts` (renvoie `{ etape: "code" }` ou `{ erreur }`, sinon redirige), `src/app/connexion/formulaire.tsx` (client, garde email et mot de passe, affiche le champ code), `src/app/connexion/page.tsx`.

- [ ] tsc, lint, build ; essai local en tâche 5 → commit `feat(2fa): code demandé à la connexion`.

### Task 4: Paramètres et secours

**Files:** `src/app/(app)/parametres/deux-facteurs.tsx`, `src/app/(app)/parametres/deux-facteurs-actions.ts`, `src/app/(app)/parametres/page.tsx`, `scripts/creer-compte.ts` (remet `totpSecret` null, `totpActif` false, `codesSecours` [], `totpDernierPas` null), `README.md` (section Sécurité).

- [ ] Section : état (activée / non) ; « Activer » → QR + clé + champ code → codes de secours affichés une fois ; si active : « Régénérer les codes de secours » et « Désactiver », chacun avec un code. tsc, lint, build → commit `feat(2fa): activation dans les paramètres`.

### Task 5: Vérification

- [ ] Demander l'accord pour la migration (additive). Essai local : activer avec une vraie appli ou un code calculé par script, se déconnecter, se reconnecter avec code, code de secours, désactiver.
