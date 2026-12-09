import { test } from "node:test";
import assert from "node:assert/strict";
import { validerProfil } from "./profil";

test("profil : prénom et nom obligatoires, nom affiché « Prénom Nom »", () => {
  assert.deepEqual(validerProfil({ prenom: " Marie ", nom: " Durand ", telephone: "" }), {
    ok: true,
    data: { prenom: "Marie", nom: "Durand", telephone: null, name: "Marie Durand" },
  });
  assert.equal(validerProfil({ prenom: "", nom: "Durand", telephone: "" }).ok, false);
  assert.equal(validerProfil({ prenom: "Marie", nom: "  ", telephone: "" }).ok, false);
});

test("profil : téléphone facultatif, formats français et international, espaces normalisés", () => {
  const r = validerProfil({ prenom: "M", nom: "D", telephone: " 06 12  34 56 78 " });
  assert.equal(r.ok && r.data.telephone, "06 12 34 56 78");
  assert.equal(validerProfil({ prenom: "M", nom: "D", telephone: "+33 6 12 34 56 78" }).ok, true);
  assert.equal(validerProfil({ prenom: "M", nom: "D", telephone: "06.12.34.56.78" }).ok, true);
  assert.equal(validerProfil({ prenom: "M", nom: "D", telephone: "appelle-moi" }).ok, false);
  assert.equal(validerProfil({ prenom: "M", nom: "D", telephone: "123" }).ok, false);
});

test("profil : longueurs bornées", () => {
  assert.equal(validerProfil({ prenom: "a".repeat(61), nom: "D", telephone: "" }).ok, false);
});
