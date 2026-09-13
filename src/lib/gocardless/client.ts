// Client GoCardless Bank Account Data (DSP2) — spec §5.
//
// L'access_token (24h) n'est jamais persisté en base : mis en cache en
// mémoire pour la durée du process (dev) / de l'invocation (prod serverless),
// et refetché à la demande sinon. Rien de stocké = rien à chiffrer côté DB
// pour ce token — seul l'IBAN (donnée réellement persistée) l'est (§3.3).

const BASE_URL = "https://bankaccountdata.gocardless.com/api/v2";

let cachedToken: { access: string; expiresAt: number } | null = null;

async function fetchNewToken(): Promise<string> {
  const secretId = process.env.GOCARDLESS_SECRET_ID;
  const secretKey = process.env.GOCARDLESS_SECRET_KEY;
  if (!secretId || !secretKey) {
    throw new Error("GOCARDLESS_SECRET_ID / GOCARDLESS_SECRET_KEY manquants dans l'environnement.");
  }

  const res = await fetch(`${BASE_URL}/token/new/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ secret_id: secretId, secret_key: secretKey }),
  });
  if (!res.ok) {
    throw new Error(`Échec obtention token GoCardless (${res.status}) : ${await res.text()}`);
  }
  const data = (await res.json()) as { access: string; access_expires: number };
  return data.access;
}

async function getAccessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.access;
  }
  const access = await fetchNewToken();
  // access_expires ~24h ; on retranche une marge de sécurité de 5 min.
  cachedToken = { access, expiresAt: Date.now() + 23.9 * 60 * 60 * 1000 };
  return access;
}

async function gcFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await getAccessToken();
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`GoCardless ${path} → ${res.status}: ${body}`);
  }
  return res.json() as Promise<T>;
}

export type Institution = {
  id: string;
  name: string;
  bic?: string;
  logo?: string;
  max_access_valid_for_days?: string;
};

export async function listInstitutions(country: string): Promise<Institution[]> {
  return gcFetch<Institution[]>(`/institutions/?country=${encodeURIComponent(country)}`);
}

export type AgreementParams = {
  institutionId: string;
  maxHistoricalDays?: number;
  accessValidForDays?: number;
  accessScope?: string[];
};

export async function createAgreement(params: AgreementParams): Promise<{ id: string }> {
  return gcFetch<{ id: string }>(`/agreements/enduser/`, {
    method: "POST",
    body: JSON.stringify({
      institution_id: params.institutionId,
      max_historical_days: params.maxHistoricalDays ?? 730,
      access_valid_for_days: params.accessValidForDays ?? 90,
      access_scope: params.accessScope ?? ["balances", "details", "transactions"],
    }),
  });
}

export async function createRequisition(input: {
  institutionId: string;
  agreementId: string;
  redirectUrl: string;
  reference: string;
}): Promise<{ id: string; link: string }> {
  return gcFetch<{ id: string; link: string }>(`/requisitions/`, {
    method: "POST",
    body: JSON.stringify({
      institution_id: input.institutionId,
      agreement: input.agreementId,
      redirect: input.redirectUrl,
      reference: input.reference,
      user_language: "FR",
    }),
  });
}

export type Requisition = {
  id: string;
  status: string;
  accounts: string[];
  institution_id: string;
};

export async function getRequisition(id: string): Promise<Requisition> {
  return gcFetch<Requisition>(`/requisitions/${id}/`);
}

export type AccountDetails = {
  account: {
    iban?: string;
    currency?: string;
    ownerName?: string;
    name?: string;
    product?: string;
    cashAccountType?: string;
  };
};

export async function getAccountDetails(accountId: string): Promise<AccountDetails> {
  return gcFetch<AccountDetails>(`/accounts/${accountId}/details/`);
}

export type Balance = {
  balanceAmount: { amount: string; currency: string };
  balanceType: string;
  referenceDate?: string;
};

export async function getAccountBalances(accountId: string): Promise<{ balances: Balance[] }> {
  return gcFetch<{ balances: Balance[] }>(`/accounts/${accountId}/balances/`);
}

export type GCTransaction = {
  transactionId?: string;
  internalTransactionId?: string;
  bookingDate?: string;
  valueDate?: string;
  transactionAmount: { amount: string; currency: string };
  remittanceInformationUnstructured?: string;
  creditorName?: string;
  debtorName?: string;
};

export async function getAccountTransactions(
  accountId: string
): Promise<{ transactions: { booked: GCTransaction[]; pending: GCTransaction[] } }> {
  return gcFetch(`/accounts/${accountId}/transactions/`);
}
