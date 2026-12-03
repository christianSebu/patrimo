# Patrimo — thème « Pétrole et sable » et finitions haut de gamme

Date : 2026-12-02 · Taille : petit chantier (thème global, peu de fichiers, aucune page réorganisée)

## Pourquoi

Christian trouve que l'application « fait vieux » : violet, cartes en verre translucide, dégradés radiaux en fond, montants dans une police à empattements. Sur maquette, il a retenu la direction **« Pétrole et sable »** (E), puis demandé d'appliquer les finitions du skill **high-end-visual-design**.

## Objectifs

- Nouvelle palette Pétrole et sable, en clair et en sombre.
- Police **Geist** partout, montants compris (chiffres tabulaires), Geist Mono pour le code et les références.
- Finitions haut de gamme : cartes « à double bord » (carte posée dans un plateau, liseré fin, reflet intérieur), boutons principaux en pilule qui s'enfoncent légèrement au clic, transitions souples (courbe personnalisée), léger grain papier sur le fond, icônes fines dans la barre latérale.
- Graphiques accordés à la palette (camembert des classes d'actifs ; les autres suivent déjà les couleurs du thème).
- Icône de l'app, couleur de la barre du navigateur et manifeste en pétrole.

## Non-objectifs

- Aucune page réorganisée (ce serait l'approche 2, à faire plus tard page par page).
- Pas de menu flottant, pas d'animations au défilement sur les données, pas d'espacements de site vitrine : Patrimo est une app consultée tous les jours, dense en chiffres.
- Aucune nouvelle dépendance.

## À éviter absolument

- Changer le fonctionnement d'une page.
- Du bleu (réservé à l'appli de gestion locative) ou du violet.
- Une couleur d'accent confondable avec le vert des gains, le rouge des pertes ou l'ambre des alertes.
- Un texte sous 4,5:1 de contraste, en clair comme en sombre.

## Contraintes

- Tailwind v4 : jetons dans `src/app/globals.css`, déclarés pour le clair, puis deux fois pour le sombre (préférence du système et bascule manuelle).
- Les cartes existantes partagent toutes `rounded-card border border-border bg-card shadow-[var(--shadow-card)]` (78 usages). Les finitions passent par des règles CSS globales hors couche, comme le verre aujourd'hui, sans toucher chaque page.
- Polices via `next/font/google` (Geist et Geist Mono disponibles).

## Approches

1. **Thème et finitions haut de gamme** — retenue par Christian. Palette, police, cartes, boutons, transitions, grain, icônes et graphiques, sans changer la disposition des pages.
2. **Refonte complète** — la 1, plus une nouvelle mise en page de chaque page (tableau de bord en mosaïque, en-têtes éditoriaux, page d'accueil). Écartée pour l'instant : gros chantier, à faire ensuite page par page.
3. **Couleurs seulement** — écartée : garderait le verre, les dégradés et la police à empattements, ce qui fait daté.

## Décidé par Christian

- La palette de la maquette E. Sombre : fond pétrole #0c1a1c, cartes #122426, contours #23393c, texte #eef3f1, accent sable #e6d3b0. Clair : fond sable #f5f1ea, cartes #fffdf8, contours #e5ddd0, texte #10302f, accent pétrole #145c5a.
- Les finitions du skill high-end-visual-design, adaptées à une application.

## Mes choix (à confirmer en relisant)

- **Double bord** seulement sur les vraies cartes (`rounded-card`). Les petits contrôles (filtres, menus) gardent un contour fin et une ombre douce.
- **Pilule** : tous les boutons et liens à fond d'accent deviennent arrondis, par une règle globale. Pas d'icône dans une bulle à l'intérieur des boutons, peu utile ici.
- **Geist partout**, y compris le nom « Patrimo » et les titres de la page d'accueil publique, pour un ensemble cohérent.
- **Icônes** de la barre latérale dessinées en SVG fins dans le code, sans bibliothèque.
- **Grain** : calque fixe à 3 % d'opacité, qui ne capte pas les clics.
- **Verre supprimé** : plus de flou derrière les cartes, conformément au skill qui le réserve aux éléments fixes.
- Gains, pertes et alertes gardent leurs teintes actuelles, ajustées si un contraste est insuffisant sur les nouveaux fonds.

## Laissé à l'exécution

- Valeurs exactes des jetons secondaires (texte atténué, survol, anneau de focus), vérifiées au contraste.
- Les 7 couleurs du camembert, dans la famille pétrole, sable et terre : distinctes entre elles, sans bleu, violet ni rouge de perte.
- La courbe et les durées exactes des transitions.
