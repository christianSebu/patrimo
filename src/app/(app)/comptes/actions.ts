"use server";

import { exigerSession } from "@/lib/exiger-session";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  createManualAccount,
  updateAccount,
  setAccountActive,
  deleteAccountIfEmpty,
  mergeIntoManualAccount,
  createCryptoAccount,
  refreshCryptoBalance,
  getAccountConnectionInfo,
  addPositionToAccount,
  deletePosition,
  updatePositionQuantity,
  refreshAccountPositions,
  setCashPosition,
  removeCashPosition,
} from "@/lib/data/accounts";
import { startConnection } from "@/lib/data/connections";
import { synchroniserCompteBancaire } from "@/lib/data/sync";
import { validateAddressForChain } from "@/lib/wallet/client";
import { getBaseUrl } from "@/lib/base-url";
import { submitValuations } from "@/lib/data/valuations";
import type { AccountType, FiscalEnvelope, CryptoChain } from "@/generated/prisma/client";

function parseOptionalNumber(value: FormDataEntryValue | null): number | undefined {
  if (typeof value !== "string" || value.trim() === "") return undefined;
  const n = Number(value.replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
}

export async function createAccountAction(formData: FormData) {
  await exigerSession();
  const ownerId = String(formData.get("ownerId"));
  const institutionName = String(formData.get("institutionName") ?? "").trim();
  const label = String(formData.get("label") ?? "").trim();
  const accountType = String(formData.get("accountType")) as AccountType;
  const fiscalEnvelope = String(formData.get("fiscalEnvelope")) as FiscalEnvelope;
  const initialBalance = parseOptionalNumber(formData.get("initialBalance"));
  const iban = String(formData.get("iban") ?? "").trim().replace(/\s+/g, "").toUpperCase() || undefined;

  if (!ownerId || !institutionName || !label || !accountType || !fiscalEnvelope) {
    throw new Error("Tous les champs obligatoires doivent être renseignés.");
  }

  const account = await createManualAccount({
    ownerId,
    institutionName,
    label,
    accountType,
    fiscalEnvelope,
    initialBalance,
    iban,
  });

  revalidatePath("/comptes");
  redirect(`/comptes/${account.id}`);
}

export async function updateAccountAction(accountId: string, formData: FormData) {
  await exigerSession();
  const ownerId = String(formData.get("ownerId"));
  const label = String(formData.get("label") ?? "").trim();
  const institutionName = String(formData.get("institutionName") ?? "").trim();
  const fiscalEnvelope = String(formData.get("fiscalEnvelope")) as FiscalEnvelope;
  const iban = String(formData.get("iban") ?? "").trim().replace(/\s+/g, "").toUpperCase() || undefined;
  const includeInBudget = formData.get("includeInBudget") === "on";
  const inclureEpargnePrecaution = formData.get("inclureEpargnePrecaution") === "on";
  // Champ présent seulement sur les comptes d'investissement ; vide = non renseigné.
  const fraisGestion = formData.has("fraisGestion") ? (parseOptionalNumber(formData.get("fraisGestion")) ?? null) : undefined;
  if (fraisGestion != null && (fraisGestion < 0 || fraisGestion > 10)) {
    throw new Error("Frais de gestion invalides (entre 0 et 10 %).");
  }

  if (!ownerId || !label || !institutionName || !fiscalEnvelope) {
    throw new Error("Tous les champs obligatoires doivent être renseignés.");
  }

  await updateAccount(accountId, {
    ownerId,
    label,
    institutionName,
    fiscalEnvelope,
    iban,
    includeInBudget,
    inclureEpargnePrecaution,
    fraisGestion,
  });
  revalidatePath("/comptes");
  revalidatePath(`/comptes/${accountId}`);
}

export async function mergeAccountAction(manualAccountId: string, formData: FormData) {
  await exigerSession();
  const apiAccountId = String(formData.get("apiAccountId") ?? "").trim();
  if (!apiAccountId) {
    throw new Error("Sélectionne le compte connecté à fusionner.");
  }
  await mergeIntoManualAccount(manualAccountId, apiAccountId);
  revalidatePath("/comptes");
  revalidatePath(`/comptes/${manualAccountId}`);
}

export async function createCryptoAccountAction(formData: FormData) {
  await exigerSession();
  const ownerId = String(formData.get("ownerId"));
  const label = String(formData.get("label") ?? "").trim();
  const cryptoChain = String(formData.get("cryptoChain")) as CryptoChain;
  const cryptoAddress = String(formData.get("cryptoAddress") ?? "").trim();

  if (!ownerId || !label || !cryptoChain || !cryptoAddress) {
    throw new Error("Tous les champs obligatoires doivent être renseignés.");
  }

  const addressError = validateAddressForChain(cryptoChain, cryptoAddress);
  if (addressError) {
    redirect(`/comptes/crypto/nouveau?formError=${encodeURIComponent(addressError)}`);
  }

  const account = await createCryptoAccount({ ownerId, label, cryptoChain, cryptoAddress });
  const firstRefreshError = await refreshCryptoBalance(account.id).then(
    () => null,
    (error: unknown) => (error instanceof Error ? error.message : "Erreur inconnue.")
  );

  revalidatePath("/comptes");
  redirect(
    firstRefreshError
      ? `/comptes/${account.id}?walletError=${encodeURIComponent(firstRefreshError)}`
      : `/comptes/${account.id}`
  );
}

export async function refreshCryptoBalanceAction(accountId: string) {
  await exigerSession();
  try {
    await refreshCryptoBalance(accountId);
  } catch (error) {
    // Affichée sur la fiche compte plutôt que de faire planter toute la page
    // (§ API publiques crypto : peuvent timeout/rate-limit sans prévenir).
    const message = error instanceof Error ? error.message : "Erreur inconnue lors du rafraîchissement.";
    revalidatePath(`/comptes/${accountId}`);
    redirect(`/comptes/${accountId}?walletError=${encodeURIComponent(message)}`);
  }
  revalidatePath("/comptes");
  revalidatePath(`/comptes/${accountId}`);
  redirect(`/comptes/${accountId}`);
}

export async function synchroniserCompteAction(accountId: string) {
  await exigerSession();
  try {
    await synchroniserCompteBancaire(accountId);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur inconnue lors de la synchronisation.";
    revalidatePath(`/comptes/${accountId}`);
    redirect(`/comptes/${accountId}?syncError=${encodeURIComponent(message)}`);
  }
  revalidatePath("/comptes");
  revalidatePath(`/comptes/${accountId}`);
  redirect(`/comptes/${accountId}`);
}

// Relance le flow Enable Banking sur la même banque/détenteur qu'un compte
// déjà connecté — sert à la fois à réparer un compte connecté avant l'ajout
// d'externalAccountId (backfill) et, plus tard, à renouveler un consentement
// DSP2 proche de l'expiration (L8) sans perdre l'historique (réconciliation
// par IBAN déjà en place dans startConnection/completeConnection).
export async function reconnectAccountAction(accountId: string) {
  await exigerSession();
  const account = await getAccountConnectionInfo(accountId);
  if (account.feedMode !== "API_SYNC") {
    throw new Error("Ce compte n'est pas connecté à une banque.");
  }
  const baseUrl = await getBaseUrl();
  const { redirectLink } = await startConnection(account.institutionId, account.ownerId, baseUrl);
  redirect(redirectLink);
}

export async function setAccountActiveAction(accountId: string, isActive: boolean) {
  await exigerSession();
  await setAccountActive(accountId, isActive);
  revalidatePath("/comptes");
  revalidatePath(`/comptes/${accountId}`);
}

export async function deleteAccountAction(accountId: string) {
  await exigerSession();
  await deleteAccountIfEmpty(accountId);
  revalidatePath("/comptes");
  redirect("/comptes");
}

export async function addPositionAction(accountId: string, formData: FormData) {
  await exigerSession();
  const isin = String(formData.get("isin") ?? "").trim();
  const label = String(formData.get("label") ?? "").trim();
  const quantity = parseOptionalNumber(formData.get("quantity"));

  if (!isin || !label || quantity === undefined) {
    throw new Error("ISIN, libellé et quantité doivent être renseignés.");
  }

  try {
    await addPositionToAccount({ accountId, isin, label, quantity, averageCost: parseOptionalNumber(formData.get("averageCost")) ?? null });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur inconnue lors de l'ajout de la position.";
    revalidatePath(`/comptes/${accountId}`);
    redirect(`/comptes/${accountId}?positionError=${encodeURIComponent(message)}`);
  }

  revalidatePath("/comptes");
  revalidatePath(`/comptes/${accountId}`);
  redirect(`/comptes/${accountId}`);
}

export async function updatePositionQuantityAction(holdingId: string, formData: FormData) {
  await exigerSession();
  const quantity = parseOptionalNumber(formData.get("quantity"));
  if (quantity === undefined) {
    throw new Error("Quantité invalide.");
  }
  // Champ PRU vide = PRU effacé ; champ absent du formulaire = inchangé.
  const averageCost = formData.has("averageCost") ? (parseOptionalNumber(formData.get("averageCost")) ?? null) : undefined;
  const accountId = await updatePositionQuantity(holdingId, quantity, averageCost);
  revalidatePath("/comptes");
  revalidatePath(`/comptes/${accountId}`);
  redirect(`/comptes/${accountId}`);
}

export async function deletePositionAction(holdingId: string) {
  await exigerSession();
  const accountId = await deletePosition(holdingId);
  revalidatePath("/comptes");
  revalidatePath(`/comptes/${accountId}`);
  redirect(`/comptes/${accountId}`);
}

export async function setCashPositionAction(accountId: string, formData: FormData) {
  await exigerSession();
  const amount = parseOptionalNumber(formData.get("amount"));
  if (amount === undefined || amount < 0) {
    throw new Error("Montant invalide.");
  }
  await setCashPosition(accountId, amount);
  revalidatePath("/comptes");
  revalidatePath(`/comptes/${accountId}`);
  redirect(`/comptes/${accountId}`);
}

export async function removeCashPositionAction(accountId: string) {
  await exigerSession();
  await removeCashPosition(accountId);
  revalidatePath("/comptes");
  revalidatePath(`/comptes/${accountId}`);
  redirect(`/comptes/${accountId}`);
}

export async function refreshPositionsAction(accountId: string) {
  await exigerSession();
  const result = await refreshAccountPositions(accountId);
  revalidatePath("/comptes");
  revalidatePath(`/comptes/${accountId}`);
  if (result.errors.length > 0) {
    const message = result.errors.map((e) => `${e.label} : ${e.detail}`).join(" · ");
    redirect(`/comptes/${accountId}?positionError=${encodeURIComponent(message)}`);
  }
  redirect(`/comptes/${accountId}`);
}

// Solde saisi à la main d'un compte manuel sans lignes (livret…), ex-page Valorisation.
export async function valoriserCompteAction(accountId: string, formData: FormData) {
  await exigerSession();
  const brut = String(formData.get("balance") ?? "").replace(/\s/g, "").replace(",", ".");
  const balance = Number(brut);
  if (brut === "" || !Number.isFinite(balance)) throw new Error("Merci de saisir un solde.");
  await submitValuations([{ accountId, balance }]);
  revalidatePath("/comptes");
  revalidatePath(`/comptes/${accountId}`);
}
