import { test } from "node:test";
import assert from "node:assert/strict";
import { lireActifFinance } from "./loans";

test("champ « Actif financé » : un crédit finance un bien, un autre actif, ou rien", () => {
  assert.deepEqual(lireActifFinance("bien:p1"), { propertyId: "p1", otherAssetId: null });
  assert.deepEqual(lireActifFinance("autre:a1"), { propertyId: null, otherAssetId: "a1" });
  assert.deepEqual(lireActifFinance(""), { propertyId: null, otherAssetId: null });
  assert.deepEqual(lireActifFinance("bien:"), { propertyId: null, otherAssetId: null });
});
