import { test } from "node:test";
import assert from "node:assert/strict";
import { clientResend } from "./email";

test("sans RESEND_API_KEY : le module se charge, l'envoi refuse avec un message clair", () => {
  assert.throws(() => clientResend({}), /RESEND_API_KEY/);
  assert.ok(clientResend({ RESEND_API_KEY: "re_test" }));
});
