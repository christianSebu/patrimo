import { test } from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { creerServeurMcp } from "./serveur";

async function connecter() {
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "test", version: "1" });
  await Promise.all([creerServeurMcp().connect(a), client.connect(b)]);
  return client;
}

test("8 outils, categoriser seul en écriture", async () => {
  const client = await connecter();
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => t.name).sort(), [
    "a_categoriser", "biens", "budget", "categoriser", "comptes", "credits", "patrimoine", "rechercher_transactions",
  ]);
  assert.deepEqual(tools.filter((t) => !t.annotations?.readOnlyHint).map((t) => t.name), ["categoriser"]);
  await client.close();
});

test("paramètre invalide : erreur renvoyée à Claude, sans toucher la base", async () => {
  const client = await connecter();
  const r = await client.callTool({ name: "rechercher_transactions", arguments: { du: "01/02/2026" } });
  assert.equal(r.isError, true);
  assert.match(JSON.stringify(r.content), /AAAA-MM-JJ/);
  await client.close();
});
