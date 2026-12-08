# Import CSV des relevés (ticket #37) — conception

**Date :** 08/12/2026 · **Décidé par Christian :** import des comptes en euros
d'abord (les devises viendront dans un chantier séparé) ; approche A,
correspondance des colonnes à la manière de Sure.

## Pourquoi

Certains comptes ne passent pas par Enable Banking : une banque d'un autre
pays, une banque non couverte, un contrat d'assurance-vie ou de PER. Leurs
opérations n'existent aujourd'hui dans Patrimo que si on les saisit une à une.
Patrimo devient open source : chaque utilisateur aura des banques différentes,
donc l'import doit accepter n'importe quel relevé CSV, sans format prévu
d'avance.

## Objectifs

- Charger un relevé CSV sur un compte non connecté ; ses opérations rejoignent
  celles du compte comme si elles venaient de la banque (budget, catégories,
  récurrents, virements internes).
- Fonctionner avec n'importe quelle banque : séparateur, encodage, format de
  date, format de montant et colonnes détectés, corrigeables à la main.
- **Réimporter le même fichier, ou un relevé qui chevauche le précédent, ne
  crée aucun doublon.**
- Voir avant de valider ce qui sera importé, ce qui est déjà présent, et la
  catégorie proposée.
- Pouvoir annuler un import (mauvaise colonne, signe inversé).

## Non-objectifs

- Les devises autres que l'euro (chantier suivant).
- Les formats OFX, QIF, PDF.
- L'import des supports détenus (lignes d'un PEA, d'une assurance-vie) : la
  valeur d'un contrat reste celle de ses supports.
- Les comptes synchronisés par Enable Banking (risque de doublons avec la
  synchronisation) et les wallets crypto.

## Anti-objectifs

- Des opérations importées en double, ou avec le mauvais signe, sans moyen
  simple de revenir en arrière.
- Une correspondance de colonnes à refaire à chaque relevé.
- Une catégorie corrigée à la main écrasée par un réimport.

## Approches considérées

- **A. Correspondance des colonnes, mémorisée par compte** — retenue.
  Fonctionne avec toute banque de tout pays ; contrepartie : un écran de
  réglage et d'aperçu.
- B. Formats prêts à l'emploi par banque — ne couvre jamais la banque d'un
  autre utilisateur ; écartée.
- C. Modèle CSV imposé — pénible à chaque relevé ; écartée.

## Comportement

### Où

Onglet « Transactions » d'un compte en mode `MANUAL` (non crypto). Cet onglet
n'existe aujourd'hui que pour les comptes synchronisés : il apparaît
désormais aussi pour les comptes manuels, avec un bloc « Importer un
relevé CSV » au-dessus de la liste.

### Étapes

1. **Choisir le fichier** (2 Mo au plus).
2. **Détection automatique** :
   - encodage : UTF-8 (avec ou sans BOM), sinon Windows-1252 (exports Excel
     français) ;
   - séparateur : `;`, `,` ou tabulation (celui qui donne le même nombre de
     champs sur le plus de lignes) ;
   - ligne d'en-tête : la première ligne qui a ce nombre de champs (les
     banques ajoutent souvent des lignes de présentation avant le tableau) ;
   - colonnes, d'après les en-têtes (français et anglais : date, date
     opération, libellé, description, montant, débit, crédit, solde…) ;
   - format de date : `JJ/MM/AAAA`, `JJ/MM/AA`, `AAAA-MM-JJ`, `JJ.MM.AAAA`,
     `JJ-MM-AAAA` (celui qui lit toutes les dates de la colonne) ;
   - format de nombre : virgule ou point décimal, espaces et espaces
     insécables comme séparateurs de milliers, signe `-` ou `+`, symbole `€`
     toléré.
3. **Réglages, pré-remplis et modifiables** : colonne date, colonne libellé,
   montant en **une colonne signée** ou en **deux colonnes Débit / Crédit**,
   colonne solde (facultative), format de date, « inverser le signe »,
   nombre de lignes à ignorer avant l'en-tête.
4. **Aperçu** : nombre de lignes lues, nouvelles opérations, déjà présentes
   (ignorées), lignes illisibles (avec leur numéro et la raison) ; tableau
   date / libellé / montant / catégorie proposée.
5. **Importer** : insère les nouvelles opérations et mémorise les réglages sur
   le compte pour le relevé suivant.

```
Relevé.csv — 148 lignes
  132 nouvelles · 16 déjà présentes (ignorées) · 0 illisible
  Date        Libellé                    Montant   Catégorie
  03/11/2026  CARREFOUR MARKET            -54,20   Alimentation
  05/11/2026  VIR SALAIRE               2 300,00   Salaire
                               [ Annuler ]  [ Importer 132 opérations ]
```

### Règles d'import

- **Déduplication** : `aInserer` existant (clé de repli date + montant +
  libellé, comptée : deux achats identiques le même jour restent deux
  opérations), contre toutes les opérations du compte. `externalId` = null.
- **Catégorie** : règles de catégorisation existantes (`matchTransaction`),
  comme à la synchronisation. Une opération déjà présente n'est jamais
  modifiée.
- **Virements internes** : `detectInternalTransfers()` après l'import, comme
  après une synchronisation.
- **Dates** : `bookingDate` = `valueDate` = la date lue, à minuit UTC.
- **Montant** : arrondi au centime ; débit converti en négatif, crédit en
  positif ; une ligne sans montant, ou avec débit et crédit tous deux
  remplis, est illisible.
- **Solde** : si une colonne solde est choisie, la valeur de la ligne la plus
  récente devient un relevé de solde `MANUAL` à sa date (remplace celui du
  même jour) ; le solde courant du compte n'est mis à jour que si cette date
  est la plus récente de ses relevés. Sans colonne solde, le solde ne bouge
  pas.
- **Annulation** : chaque import est enregistré (fichier, date, nombre
  d'opérations) ; « Annuler » supprime les opérations de cet import et lui
  seul. Le relevé de solde éventuellement créé n'est pas retiré (corrigeable
  comme toute saisie manuelle).

## Données

- `Account.importCsv` (JSON, facultatif) : derniers réglages de
  correspondance du compte.
- Nouveau modèle `ImportReleve` (id, compte, nom du fichier, nombre
  d'opérations, date) ; `Transaction.importReleveId` (facultatif, suppression
  en cascade de l'import → opérations).
- Migration additive (`migrate diff` puis `migrate deploy`), sans toucher aux
  données existantes.

## Cas limites

- Ligne vide, ligne de total en bas de relevé (« Solde au… ») : illisible,
  signalée, non importée.
- Libellés entre guillemets contenant le séparateur ou des guillemets
  doublés : lus correctement.
- Fichier d'un autre compte importé par erreur : pas de garde-fou automatique
  ; l'aperçu montre les libellés et l'annulation répare.
- Date future ou antérieure à 1990 : illisible.

## Laissé au constructeur

- Parseur CSV maison (quelques dizaines de lignes, guillemets RFC 4180) plutôt
  qu'une dépendance.
- Lecture du fichier dans le navigateur, analyse et aperçu par Server Action
  (le texte est renvoyé avec les réglages ; rien n'est stocké avant
  « Importer »).
- La liste exacte des en-têtes reconnus.
