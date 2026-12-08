import { test } from "node:test";
import assert from "node:assert/strict";
import { secretMcpValide } from "./acces";

const secret = "a".repeat(40);

test("bon secret accepté", () => {
  assert.equal(secretMcpValide(secret, { MCP_SECRET: secret }), true);
});

test("mauvais secret, longueur différente, vide : refusés", () => {
  assert.equal(secretMcpValide("b".repeat(40), { MCP_SECRET: secret }), false);
  assert.equal(secretMcpValide("a", { MCP_SECRET: secret }), false);
  assert.equal(secretMcpValide("", { MCP_SECRET: secret }), false);
});

test("serveur désactivé sans MCP_SECRET ou avec un secret trop court", () => {
  assert.equal(secretMcpValide("x".repeat(40), {}), false);
  assert.equal(secretMcpValide("court", { MCP_SECRET: "court" }), false);
});
