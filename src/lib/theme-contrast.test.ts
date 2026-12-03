import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Lit les jetons de couleur de globals.css et vérifie le contraste WCAG des
// textes (≥ 4,5:1) en clair comme en sombre — thème « Pétrole et sable » (#39).
const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");

function jetons(selecteur: string): Map<string, string> {
  const debut = css.indexOf(selecteur);
  assert.ok(debut >= 0, `bloc introuvable : ${selecteur}`);
  const ouvre = css.indexOf("{", debut + selecteur.length - 1);
  const ferme = css.indexOf("}", ouvre);
  const corps = css.slice(ouvre + 1, ferme);
  return new Map([...corps.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].replace(/\s+/g, " ").trim()]));
}

const CLAIR = jetons("\n:root {");
const SOMBRE_SYSTEME = jetons(':root:not([data-theme="light"]) {');
const SOMBRE_BASCULE = jetons(':root[data-theme="dark"] {');

type Rgb = [number, number, number];

// #rrggbb, ou rgba(r, g, b, a) composé sur le fond donné.
function couleur(valeur: string, fond: Rgb = [255, 255, 255]): Rgb {
  const hex = /^#([0-9a-f]{6})$/i.exec(valeur);
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)) as Rgb;
  const rgba = /^rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\s*\)$/i.exec(valeur);
  assert.ok(rgba, `couleur illisible : ${valeur}`);
  const alpha = rgba[4] === undefined ? 1 : Number(rgba[4]);
  return [1, 2, 3].map((i, k) => Number(rgba[i]) * alpha + fond[k] * (1 - alpha)) as Rgb;
}

function luminance([r, g, b]: Rgb): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contraste(a: Rgb, b: Rgb): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

function verifierTextes(theme: Map<string, string>, nom: string) {
  const fond = couleur(theme.get("background")!);
  const carte = couleur(theme.get("card")!, fond);
  const primaire = couleur(theme.get("primary")!, fond);
  const paires: [string, Rgb, string][] = [
    ...["foreground", "muted-foreground", "positif", "negatif", "alerte", "destructive"].map((j) => [j, fond, "background"] as [string, Rgb, string]),
    ["foreground", carte, "card"],
    ["muted-foreground", carte, "card"],
    ["primary-foreground", primaire, "primary"],
  ];
  for (const [jeton, sur, nomFond] of paires) {
    const valeur = theme.get(jeton);
    assert.ok(valeur, `${nom} : jeton --${jeton} absent`);
    const ratio = contraste(couleur(valeur, sur), sur);
    assert.ok(ratio >= 4.5, `${nom} : --${jeton} (${valeur}) sur --${nomFond} = ${ratio.toFixed(2)}:1, il faut 4,5:1`);
  }
}

test("thème clair : textes, montants et erreurs lisibles (≥ 4,5:1) sur le fond et les cartes", () => {
  verifierTextes(CLAIR, "clair");
});

test("thème sombre : textes, montants et erreurs lisibles (≥ 4,5:1) sur le fond et les cartes", () => {
  verifierTextes(SOMBRE_SYSTEME, "sombre");
});

test("les deux blocs sombres (préférence système et bascule manuelle) déclarent les mêmes jetons", () => {
  assert.deepEqual([...SOMBRE_BASCULE].sort(), [...SOMBRE_SYSTEME].sort());
});

test("palette Pétrole et sable : fond et accent de la maquette", () => {
  assert.equal(CLAIR.get("background"), "#f5f1ea");
  assert.equal(CLAIR.get("primary"), "#145c5a");
  assert.equal(SOMBRE_SYSTEME.get("background"), "#0c1a1c");
  assert.equal(SOMBRE_SYSTEME.get("primary"), "#e6d3b0");
});
