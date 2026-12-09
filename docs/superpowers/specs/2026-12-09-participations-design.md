# Participations dans les sociétés — conception

**Date :** 09/12/2026 · **Décidé par Christian :** approche A — on décrit qui
détient chaque société (l'utilisateur ou une de ses sociétés, avec un
pourcentage) et Patrimo calcule la part réelle de l'utilisateur, en suivant
les détentions en cascade. Exemple : une EURL détenue à 100 % par
l'utilisateur ; une SCI détenue 10 % par l'utilisateur et 90 % par l'EURL →
part réelle de la SCI = 10 % + 100 % × 90 % = 100 %.

## Pourquoi

Les vues Consolidé et Professionnel additionnent aujourd'hui 100 % de chaque
société. C'est faux dès qu'une société a des associés extérieurs (SCI à
50/50 avec un conjoint, part minoritaire) : le patrimoine est surestimé. Un
simple pourcentage par société ne suffit pas, car une société peut être
détenue par une autre (holding, EURL qui détient la SCI) : la part réelle se
calcule par transparence.

## Objectifs

- Pour chaque société : la liste de ses associés **connus** — l'utilisateur
  (détenteur Personnel) ou une autre de ses sociétés — avec un pourcentage.
  Le reste éventuel appartient à des associés extérieurs, non saisis.
- La **part réelle** de l'utilisateur dans chaque société, calculée et
  affichée dans « Mes sociétés ».
- Les montants de patrimoine des vues **Consolidé** et **Professionnel**
  comptent chaque élément d'une société pour la part réelle : tableau de bord
  (patrimoine net, brut, dettes, répartitions, variation, historique),
  rapport, projection, outil MCP `patrimoine`.
- Sans associé saisi, une société compte à **100 %** : rien ne change tant que
  l'utilisateur ne remplit rien.

## Non-objectifs

- Le budget (flux de trésorerie) : il reste à 100 % des comptes inclus.
- Les fiches d'un compte, bien, crédit ou actif, et les listes : montants
  réels de l'élément, à 100 %.
- Les associés extérieurs nommés, l'historique des pourcentages dans le temps,
  les droits de vote, la valorisation des parts sociales.

## Anti-objectifs

- Faire disparaître une société du patrimoine parce que seule la part directe
  a été saisie (le piège « 10 % de la SCI ») : la cascade doit être suivie.
- Accepter une boucle (A détient B qui détient A) ou un total d'associés
  au-dessus de 100 %.
- Compter deux fois une société détenue par une autre : les parts de la SCI ne
  doivent pas être saisies comme actif de l'EURL (avertissement dans l'écran).

## Approches considérées

- **A. Participations + part réelle calculée** — retenue : fidèle, utile à
  toute structure (associés, holding), recalculée seule quand la structure
  change.
- B. Part réelle saisie directement par société — l'utilisateur fait le
  calcul ; écartée.

## Données

Nouvelle table (migration additive) :

```
Participation
  id            cuid
  societeId     → Owner (la société détenue, jamais Personnel)
  detenteurId   → Owner (Personnel ou une autre société)
  pourcentage   Decimal(5,2), 0 < p ≤ 100
  @@unique([societeId, detenteurId])
  suppression en cascade avec l'une ou l'autre société
```

## Calcul de la part réelle

`partsReelles(societes, participations, personnelId) → Map<id, number>`
(fonction pure, en fraction de 0 à 1) :

- société sans participation : 1 ;
- sinon : somme, pour chaque participation, de
  `pourcentage / 100 × (1 si le détenteur est Personnel, sinon part réelle du détenteur)`.

Règles vérifiées à l'enregistrement d'une participation :
- détenteur différent de la société ;
- total des pourcentages de la société ≤ 100 ;
- pas de boucle (en ajoutant « X détient Y », Y ne doit pas déjà détenir X,
  directement ou en cascade).

## Écran (Paramètres → Mes sociétés)

```
SCI — Les Tilleuls              ta part réelle : 100 %
  Associés : Toi 10 %  ✕ · EURL — Mon Conseil 90 %  ✕
  [Détenteur ▾] [ % ] [Ajouter]          (total saisi : 100 %)
EURL — Mon Conseil              ta part réelle : 100 %
  Associés : aucun (comptée à 100 %)
```

Note sous la liste : « Ne saisissez pas les parts d'une de vos sociétés
comme actif d'une autre : la détention est déjà prise en compte ici. »

## Application aux montants

Dans le calcul du patrimoine (vues Consolidé et Professionnel), chaque valeur
d'un élément détenu par une société est multipliée par la part réelle de
cette société ; les éléments du détenteur Personnel restent à 1. La vue
Personnel n'est pas concernée.

## Laissé au constructeur

- L'endroit exact de la pondération dans `dashboard.ts` / `projection.ts`
  (au plus près du chargement, une seule fois).
- L'arrondi d'affichage de la part réelle (proposition : entier, ou une
  décimale si nécessaire).
