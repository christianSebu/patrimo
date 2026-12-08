import { test } from "node:test";
import assert from "node:assert/strict";
import { decoderFichier, detecterSeparateur, lireCsv } from "./csv";

test("guillemets : séparateur et guillemets doublés dans un champ", () => {
  assert.deepEqual(lireCsv('a;"b;c ""x""";d\n', ";"), [["a", 'b;c "x"', "d"]]);
});

test("fins de ligne Windows et ligne vide finale", () => {
  assert.deepEqual(lireCsv("a,b\r\nc,d\r\n", ","), [["a", "b"], ["c", "d"]]);
});

test("retour à la ligne dans un champ entre guillemets", () => {
  assert.deepEqual(lireCsv('a;"ligne 1\nligne 2";c\n', ";"), [["a", "ligne 1\nligne 2", "c"]]);
});

test("séparateur : point-virgule malgré des virgules décimales", () => {
  assert.equal(detecterSeparateur("Date;Libellé;Montant\n01/02/2026;CB;-12,50\n02/02/2026;VIR;100,00\n"), ";");
});

test("séparateur : virgule et tabulation", () => {
  assert.equal(detecterSeparateur("Date,Label,Amount\n2026-02-01,CB,-12.50\n"), ",");
  assert.equal(detecterSeparateur("Date\tLabel\tAmount\n2026-02-01\tCB\t-12.50\n"), "\t");
});

test("Windows-1252 : accents décodés", () => {
  assert.equal(decoderFichier(new Uint8Array([0x4c, 0x69, 0x62, 0x65, 0x6c, 0x6c, 0xe9])), "Libellé");
});

test("UTF-8 avec BOM : BOM retiré", () => {
  assert.equal(decoderFichier(new Uint8Array([0xef, 0xbb, 0xbf, 0x61])), "a");
});
