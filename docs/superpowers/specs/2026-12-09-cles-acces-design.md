# Connexion par empreinte ou visage (clés d'accès) — conception

**Date :** 09/12/2026 · **Décidé par Christian :** option A — la clé d'accès
remplace toute la connexion (un toucher, sans email, mot de passe ni code) ;
le chemin email + mot de passe (+ code TOTP si actif) reste disponible ;
clés d'accès et TOTP sont deux protections indépendantes.

## Pourquoi

Avec la déconnexion après 15 minutes d'inactivité, l'utilisateur se reconnecte
souvent ; taper email, mot de passe et code à chaque fois est pénible. Une clé
d'accès (passkey, norme WebAuthn) est à la fois plus pratique et plus sûre :
elle résiste à l'hameçonnage et l'empreinte ne quitte jamais l'appareil.

## Objectifs

- Paramètres → « Double authentification » : section « Clés d'accès » —
  enregistrer cet appareil (nom libre proposé : type d'appareil), liste des
  appareils (nom, ajouté le, dernière utilisation), retrait d'un appareil.
- Page de connexion : bouton « Se connecter avec l'empreinte ou le visage »
  au-dessus du formulaire ; un toucher ouvre la session (pas de code TOTP
  demandé : la clé d'accès vaut à elle seule deux facteurs).
- Rappel dans l'écran : garder la 2FA par code pour protéger le chemin
  « mot de passe » depuis un appareil non enregistré.

## Non-objectifs

- Supprimer le mot de passe ou interdire la connexion par mot de passe.
- Clés d'accès pour le MCP (adresse secrète ; OAuth #41 plus tard).
- Clés physiques gérées à part (elles marchent comme les autres si le
  navigateur les propose).

## Anti-objectifs

- Une connexion acceptée sans vérification de l'utilisateur sur l'appareil
  (empreinte, visage ou code de l'appareil) : `userVerification: "required"`.
- Un défi réutilisable ou devinable ; une signature rejouée (compteur).
- Enregistrer une clé sans être connecté.

## Approches considérées

- **SimpleWebAuthn** (`@simplewebauthn/server` et `/browser`, 14.x) —
  retenue : bibliothèque de référence, maintenue, sans dépendance à un
  adaptateur de base.
- Module passkey d'Auth.js — expérimental et exige un adaptateur de base de
  données que Patrimo n'utilise pas (sessions JWT) ; écarté.
- Protocole écrit à la main — trop risqué (CBOR, vérifications d'origine) ;
  écarté.

## Détails

- **Données** : table `CleAcces` (identifiant de la clé en base64url, compte,
  clé publique, compteur, transports, nom, créée le, dernière utilisation) ;
  migration additive.
- **Défi** : généré par le serveur (SimpleWebAuthn), conservé dans un cookie
  `HttpOnly`, `Secure`, `SameSite=Strict`, valable 5 minutes, effacé après
  usage.
- **Site** (`rpID` / origine) : déduit de l'adresse configurée
  (`AUTH_URL`, ou adresse de production Vercel), jamais de la requête ; en
  développement, `localhost:3000`. Une clé est liée à ce domaine : changer de
  domaine oblige à réenregistrer les appareils (README).
- **Connexion** : clés « découvrables » (l'appareil propose le compte, pas
  d'email à saisir) ; un second fournisseur Credentials d'Auth.js (`cle-acces`)
  vérifie la réponse, met à jour le compteur et la date d'utilisation, ouvre
  la session. Chaque essai compte dans la limite par IP.
- **Retrait** : supprimer une clé la rend inutilisable immédiatement.

## Laissé au constructeur

- Le nom proposé par défaut pour l'appareil (à partir du navigateur).
- La mise en page du bouton et de la liste.
