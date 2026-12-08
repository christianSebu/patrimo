// Lecture des relevés CSV (#37) : décodage, séparateur et découpage des
// champs. Sans dépendance : guillemets RFC 4180 (séparateur, "" et retours à
// la ligne dans un champ).

// UTF-8 si le fichier est valide en UTF-8, sinon Windows-1252 (exports Excel
// des banques françaises). Le BOM éventuel est retiré.
export function decoderFichier(octets: Uint8Array): string {
  let texte: string;
  try {
    texte = new TextDecoder("utf-8", { fatal: true }).decode(octets);
  } catch {
    texte = new TextDecoder("windows-1252").decode(octets);
  }
  return texte.replace(/^﻿/, "");
}

const SEPARATEURS = [";", ",", "\t"] as const;

// Le séparateur qui donne le même nombre de champs (au moins 3) sur le plus
// de lignes : un relevé a un tableau régulier, les virgules décimales non.
export function detecterSeparateur(texte: string): ";" | "," | "\t" {
  let meilleur: (typeof SEPARATEURS)[number] = ";";
  let meilleurScore = -1;
  for (const sep of SEPARATEURS) {
    const comptes = new Map<number, number>();
    for (const ligne of lireCsv(texte, sep)) {
      if (ligne.length >= 3) comptes.set(ligne.length, (comptes.get(ligne.length) ?? 0) + 1);
    }
    const score = Math.max(0, ...comptes.values());
    if (score > meilleurScore) {
      meilleur = sep;
      meilleurScore = score;
    }
  }
  return meilleur;
}

export function lireCsv(texte: string, separateur: string): string[][] {
  const lignes: string[][] = [];
  let ligne: string[] = [];
  let champ = "";
  let entreGuillemets = false;
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (entreGuillemets) {
      if (c === '"' && texte[i + 1] === '"') {
        champ += '"';
        i++;
      } else if (c === '"') {
        entreGuillemets = false;
      } else {
        champ += c;
      }
    } else if (c === '"') {
      entreGuillemets = true;
    } else if (c === separateur) {
      ligne.push(champ.trim());
      champ = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && texte[i + 1] === "\n") i++;
      ligne.push(champ.trim());
      lignes.push(ligne);
      ligne = [];
      champ = "";
    } else {
      champ += c;
    }
  }
  if (champ !== "" || ligne.length > 0) {
    ligne.push(champ.trim());
    lignes.push(ligne);
  }
  return lignes;
}
