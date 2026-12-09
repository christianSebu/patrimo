# Détenteurs : Perso et sociétés — conception

**Date :** 09/12/2026 · **Décidé par Christian :** deux catégories, Perso et
Pro ; dans Pro, chaque utilisateur déclare ses sociétés ; **une vue par
société** ; approche A (forme juridique choisie dans une liste fixe).

> **Révision du 09/12/2026 (Christian, après essai en local) :** retour au
> sélecteur d'origine **Consolidé · Personnel · Professionnel** — pas de vue
> par société. On garde la gestion des sociétés (Paramètres → Mes sociétés,
> formes juridiques) et le champ Détenteur groupé. Les sections « Vues » et
> les mentions de vue par société ci-dessous ne s'appliquent plus.

## Pourquoi

Patrimo est public : chaque installation correspond à une personne
différente. Aujourd'hui les détenteurs sont figés (Personnel, EURL, SCI),
créés par le seed et non modifiables dans l'appli : un nouvel utilisateur se
retrouve avec une EURL et une SCI qu'il n'a pas, et ne peut pas déclarer sa
SAS. Celui qui a plusieurs sociétés veut suivre chacune comme une entreprise
distincte.

## Objectifs

- Un détenteur **Personnel** unique, toujours présent.
- Des **sociétés** que l'utilisateur crée, renomme, supprime (Paramètres →
  « Mes sociétés »), avec une forme juridique : SCI, EURL, SARL, SASU, SAS, EI
  (entreprise individuelle, micro-entreprise), Autre.
- Un **sélecteur de vue unique**, construit à partir des sociétés :
  Consolidé · Personnel · Professionnel (toutes les sociétés) · une entrée par
  société. Il s'applique au tableau de bord, au budget (plafonds et revenu
  attendu compris), aux alertes de budget, à la projection, au rapport, aux
  récurrents et à l'outil MCP.
- Les formulaires (compte, connexion bancaire, wallet, bien, autre actif,
  crédit) proposent Personnel puis les sociétés, groupées sous
  « Professionnel ».
- Installation neuve : seul Personnel est créé.

## Non-objectifs

- Règles propres à une forme juridique (fiscalité d'une SCI, etc.).
- Plusieurs détenteurs personnels (foyer, conjoint).
- Transfert d'un actif d'une société à une autre en masse (le détenteur reste
  modifiable actif par actif, comme aujourd'hui).

## Anti-objectifs

- Perdre ou déplacer une donnée existante : chaque compte, bien, crédit et
  actif garde son détenteur.
- Pouvoir supprimer une société qui détient encore quelque chose.
- Des plafonds ou alertes de budget orphelins après suppression d'une société.

## Approches considérées

- **A. Forme juridique comme type, liste fixe** — retenue : l'appli connaît la
  nature de chaque société (règles futures possibles), pas de faute de frappe,
  migration simple.
- B. Case Perso/Pro + forme en texte libre — plus souple, mais l'appli ne sait
  rien de la forme ; écartée.

## Données

- `enum OwnerType` : `PERSONNEL`, `SCI`, `EURL` existants, plus `SARL`,
  `SASU`, `SAS`, `EI`, `AUTRE` (ajout de valeurs, rien de supprimé).
- `Owner.name` devient le **nom affiché** de la société (« Les Tilleuls ») ;
  pour Personnel, « Personnel ». Migration : pour chaque société, `name` reçoit
  `legalName` quand il est renseigné ; puis la colonne `legalName` est
  supprimée (sa valeur a été recopiée).
- Libellé d'une société partout : `<FORME> — <nom>` (« SCI — Les Tilleuls »).
- Pro = tout détenteur de type autre que `PERSONNEL`.
- Une seule ligne `PERSONNEL` : impossible d'en créer une seconde ou de la
  supprimer, ni de changer le type d'une société en `PERSONNEL`.

## Vues

- Valeur d'une vue (paramètre `?vue=` de l'URL, colonne `vue` des plafonds et
  du revenu attendu) : `CONSOLIDE`, `PERSONNEL`, `PROFESSIONNEL`, ou
  `SOCIETE:<id du détenteur>`.
- Un module unique (`src/lib/vues.ts`) remplace les six listes recopiées :
  options du sélecteur (libellés compris), lecture et validation du paramètre
  (vue inconnue ou société supprimée → `CONSOLIDE`), libellé d'une vue.
- `resolveOwnerIds` accepte `SOCIETE:<id>` (seulement l'id d'une société
  existante).
- Outil MCP : le paramètre `vue` accepte aussi le **nom d'une société**
  (insensible à la casse) ; l'outil `comptes` indique le détenteur de chaque
  compte, ce qui suffit à Claude pour découvrir les noms.

## Gestion des sociétés (Paramètres)

```
Mes sociétés
  SCI — Les Tilleuls      12 éléments   [Renommer] [Supprimer]
  EURL — Mon Conseil       4 éléments   [Renommer] [Supprimer]
  [Nom ____________] [Forme ▾] [Ajouter]
```

- Renommer : nom et forme modifiables.
- Supprimer : seulement si la société ne détient plus ni compte, ni bien, ni
  crédit, ni autre actif ; supprime aussi ses plafonds et revenus attendus de
  budget (`vue = SOCIETE:<id>`).
- Le compteur « éléments » = comptes + biens + crédits + autres actifs.

## Comportements conservés

- Un compte courant n'entre par défaut dans le budget que s'il appartient à
  Personnel (`inclusDansBudgetParDefaut`).
- Les plafonds et alertes des vues existantes (`CONSOLIDE`, `PERSONNEL`,
  `PROFESSIONNEL`) restent valables.

## Laissé au constructeur

- L'ordre des sociétés dans les listes (proposition : par forme puis par nom).
- Le découpage des composants du sélecteur et des listes groupées.
