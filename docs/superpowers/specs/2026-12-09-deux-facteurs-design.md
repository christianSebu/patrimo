# Double authentification (TOTP) — conception

**Date :** 09/12/2026 · **Décidé par Christian :** TOTP (code à 6 chiffres
d'une application d'authentification), **facultatif**, activé dans les
Paramètres.

## Pourquoi

Patrimo contient des données financières et bancaires ; un mot de passe seul
ne protège plus si il fuite (réutilisation, hameçonnage). Le dépôt étant
public, chaque installation doit pouvoir activer une seconde protection sans
service extérieur.

## Objectifs

- Activation dans Paramètres → « Double authentification » : QR code + clé en
  texte, confirmation par un premier code, puis **10 codes de secours** affichés
  une seule fois.
- Connexion : email + mot de passe, puis, si la 2FA est active, un code à 6
  chiffres (ou un code de secours) **sans ressaisir le mot de passe**.
- Désactivation dans Paramètres, en confirmant par un code (TOTP ou secours).
- Secours ultime : `npm run creer-compte -- <email>` réinitialise le mot de
  passe **et désactive la 2FA** (accès au serveur requis).

## Non-objectifs

- Clés d'accès (passkeys) — V2 éventuelle.
- Code par email ou SMS.
- 2FA sur le MCP (adresse secrète ; OAuth, ticket #41, passera par la
  connexion et donc par la 2FA).
- « Se souvenir de cet appareil ».

## Anti-objectifs

- Un code réutilisable deux fois (rejeu dans la même fenêtre de 30 s).
- Un secret TOTP lisible en base, ou des codes de secours en clair.
- Des essais de code illimités.
- Une 2FA active sans que l'utilisateur ait prouvé qu'il sait générer un code
  (activation confirmée seulement).

## Approches considérées

- **TOTP** — retenu : standard, hors ligne, sans service tiers.
- Passkeys — plus sûr mais plus complexe ; plus tard.
- Code par email — dépend de Resend (facultatif) et de la boîte mail ; écarté.

## Détails

- **Algorithme** : RFC 6238, HMAC-SHA1, pas de 30 s, 6 chiffres, tolérance
  ±1 pas ; secret de 20 octets, en base32 pour l'application. Écrit avec
  `node:crypto` (quelques lignes, testé contre les vecteurs de la RFC).
- **Anti-rejeu** : le dernier pas accepté est enregistré ; un code d'un pas
  inférieur ou égal est refusé.
- **Données** (`AuthUser`, migration additive) : `totpSecret` (chiffré
  AES-256-GCM avec `ENCRYPTION_KEY`, comme les IBAN), `totpActif` (booléen),
  `totpDernierPas` (entier), `codesSecours` (empreintes SHA-256, chacun retiré
  une fois utilisé). Le secret existe en attente (`totpActif = false`) entre la
  génération et la confirmation.
- **Connexion** : le champ `code` est ajouté aux identifiants d'Auth.js ; si la
  2FA est active et que le code manque → erreur « code requis » (le formulaire
  affiche le champ code et garde email et mot de passe côté navigateur) ; code
  faux → « code invalide ». Chaque essai compte dans la limite existante
  (20 / 15 min / IP).
- **Codes de secours** : 10 codes de 10 caractères (lettres et chiffres sans
  ambiguïté), affichés une fois, regénérables (ce qui invalide les anciens).
- **QR code** : `otpauth://totp/Patrimo:<email>?secret=…&issuer=Patrimo`, dessiné
  par la bibliothèque `qrcode` (seule nouvelle dépendance), la clé étant aussi
  affichée en texte.

## Laissé au constructeur

- La mise en page des écrans d'activation et de connexion.
- Le format exact des messages d'erreur.
