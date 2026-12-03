// Client Enable Banking (DSP2) — remplace GoCardless Bank Account Data,
// qui a fermé les inscriptions en libre-service (juillet 2025). Accès
// "Restricted Production" gratuit tant que l'app ne connecte que ses
// propres comptes (mono-utilisateur, cf. mémoire de session).
//
// Auth par JWT RS256 auto-signé (pas de secret_id/secret_key comme
// GoCardless) : une paire de clés RSA + certificat sont enregistrées sur
// enablebanking.com/cp/applications, qui renvoie un app_id utilisé comme
// `kid` du JWT. Le JWT est signé localement, jamais persisté.
import { createSign } from "node:crypto";

const BASE_URL = "https://api.enablebanking.com";

function getPrivateKey(): string {
  const b64 = process.env.ENABLE_BANKING_PRIVATE_KEY_B64;
  if (!b64) throw new Error("ENABLE_BANKING_PRIVATE_KEY_B64 manquante dans l'environnement.");
  return Buffer.from(b64, "base64").toString("utf8");
}

let cachedJwt: { token: string; expiresAt: number } | null = null;

// JWT RS256 signé avec node:crypto (audit n° 12 : plus de bibliothèque pour
// une seule signature) — en-tête et contenu en base64url, signés ensemble.
export function jetonEnableBanking(): string {
  if (cachedJwt && cachedJwt.expiresAt > Date.now() + 60_000) {
    return cachedJwt.token;
  }
  const appId = process.env.ENABLE_BANKING_APP_ID;
  if (!appId) throw new Error("ENABLE_BANKING_APP_ID manquant dans l'environnement.");

  const now = Math.floor(Date.now() / 1000);
  const ttlSeconds = 3600; // largement sous le maximum de 86400s autorisé
  const enBase64 = (valeur: object) => Buffer.from(JSON.stringify(valeur)).toString("base64url");
  const signe = `${enBase64({ typ: "JWT", alg: "RS256", kid: appId })}.${enBase64({
    iss: "enablebanking.com",
    aud: "api.enablebanking.com",
    iat: now,
    exp: now + ttlSeconds,
  })}`;
  const token = `${signe}.${createSign("RSA-SHA256").update(signe).sign(getPrivateKey(), "base64url")}`;
  cachedJwt = { token, expiresAt: Date.now() + ttlSeconds * 1000 };
  return token;
}

async function ebFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = jetonEnableBanking();
  const res = await fetch(`${BASE_URL}${path}`, {
    // Une banque qui ne répond pas ne doit pas bloquer toute la synchro du matin (audit n° 5).
    signal: AbortSignal.timeout(30_000),
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Enable Banking ${path} → ${res.status}: ${body}`);
  }
  return res.json() as Promise<T>;
}

export type AuthMethod = { name: string; psu_type: string; approach: string };

export type Aspsp = {
  name: string;
  country: string;
  bic?: string;
  logo?: string;
  psu_types: string[];
  auth_methods: AuthMethod[];
  maximum_consent_validity: number; // en secondes
};

export async function listAspsps(country: string): Promise<Aspsp[]> {
  const data = await ebFetch<{ aspsps: Aspsp[] }>(`/aspsps?country=${encodeURIComponent(country)}`);
  return data.aspsps;
}

export async function startAuth(input: {
  aspspName: string;
  aspspCountry: string;
  authMethod?: string;
  redirectUrl: string;
  state: string;
  validUntil: Date;
}): Promise<{ url: string; authorization_id: string }> {
  return ebFetch(`/auth`, {
    method: "POST",
    body: JSON.stringify({
      aspsp: { name: input.aspspName, country: input.aspspCountry },
      // `accounts` volontairement omis (pas envoyé comme tableau vide) :
      // laisse la banque proposer la sélection des comptes dans son UI de
      // consentement plutôt que d'exiger une liste de comptes qu'on ne
      // connaît pas encore avant l'authentification.
      access: { valid_until: input.validUntil.toISOString(), balances: true, transactions: true },
      state: input.state,
      redirect_url: input.redirectUrl,
      psu_type: "personal",
      ...(input.authMethod ? { auth_method: input.authMethod } : {}),
      language: "fr",
    }),
  });
}

export type EbAccount = {
  uid: string;
  account_id?: { iban?: string };
  name?: string;
  currency: string;
  cash_account_type?: string;
};

export type EbSession = {
  session_id: string;
  accounts: EbAccount[];
  aspsp: { name: string; country: string };
  access: { valid_until: string };
};

export async function exchangeCodeForSession(code: string): Promise<EbSession> {
  return ebFetch(`/sessions`, { method: "POST", body: JSON.stringify({ code }) });
}

export async function getAccountBalances(
  accountUid: string
): Promise<{ balances: { balance_amount: { amount: string; currency: string }; balance_type: string }[] }> {
  return ebFetch(`/accounts/${accountUid}/balances`);
}

export type EbTransaction = {
  transaction_id?: string;
  // BOOK comptabilisée ; PDNG/HOLD/SCHD pas encore ; CNCL/RJCT annulée ou rejetée ; OTHR inconnu.
  status?: string;
  booking_date?: string;
  transaction_date?: string;
  transaction_amount: { amount: string; currency: string };
  credit_debit_indicator: "CRDT" | "DBIT";
  remittance_information?: string[];
  creditor?: { name?: string };
  debtor?: { name?: string };
};

export async function getAccountTransactions(
  accountUid: string,
  options?: { continuationKey?: string; dateFrom?: string }
): Promise<{ transactions: EbTransaction[]; continuation_key?: string }> {
  const params = new URLSearchParams();
  // Les pages suivantes doivent répéter exactement les paramètres de la
  // première : sans date_from à côté de continuation_key, Enable Banking
  // répond 422 « dateFrom in request is not the same as in continuationKey ».
  if (options?.dateFrom) params.set("date_from", options.dateFrom);
  if (options?.continuationKey) params.set("continuation_key", options.continuationKey);
  const query = params.toString() ? `?${params.toString()}` : "";
  return ebFetch(`/accounts/${accountUid}/transactions${query}`);
}
