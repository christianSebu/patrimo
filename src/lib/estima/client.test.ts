import { test } from "node:test";
import assert from "node:assert/strict";
import { estimaConfigure } from "./client";

test("Estima n'est actif que si l'URL et le jeton sont tous deux définis", () => {
  assert.equal(estimaConfigure({}), false);
  assert.equal(estimaConfigure({ ESTIMA_API_URL: "https://estima.example.com" }), false);
  assert.equal(estimaConfigure({ ESTIMA_API_URL: "", ESTIMA_API_TOKEN: "x" }), false);
  assert.equal(estimaConfigure({ ESTIMA_API_URL: "https://estima.example.com", ESTIMA_API_TOKEN: "x" }), true);
});
