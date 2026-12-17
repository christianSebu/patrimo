import { ChampDetenteur } from "@/components/champ-detenteur";
import { compteDansEpargnePrecaution } from "@/lib/epargne-precaution";
import { ImportReleve } from "@/components/import-releve";
import { ImportPositions } from "@/components/import-positions";
import { listerImportsPositions, TYPES_IMPORT_POSITIONS } from "@/lib/data/import-positions";
import { validerReglagesPositions } from "@/lib/import-csv/positions";
import { listerImports } from "@/lib/data/import-releve";
import { validerReglages } from "@/lib/import-csv/reglages";
import { annulerImportAction } from "./import-actions";
import { notFound } from "next/navigation";
import { getAccountDetail, listOwners, listApiSyncAccounts } from "@/lib/data/accounts";
import { ACCOUNT_TYPE_LABELS, FISCAL_ENVELOPE_LABELS, categoryForAccountType } from "@/lib/account-labels";
import { formatDate, formatPourcent } from "@/lib/format";
import { Amount } from "@/components/amount";
import { BoutonEnvoi } from "@/components/bouton-envoi";
import { EnTete, Carte, Titre, Selecteur } from "@/components/mise-en-page";
import { listTransactions, listCategoriesFlat } from "@/lib/data/transactions";
import { ListeTransactions, OptionsCategories } from "@/components/transactions";
import { NetWorthChart } from "@/components/net-worth-chart";
import { soldesMensuels } from "@/lib/historique-compte";
import { performanceLigne, performanceEnveloppe } from "@/lib/performance";
import { coutFrais, fraisPonderes } from "@/lib/projection";
import {
  updateAccountAction,
  setAccountActiveAction,
  deleteAccountAction,
  mergeAccountAction,
  refreshCryptoBalanceAction,
  reconnectAccountAction,
  synchroniserCompteAction,
  valoriserCompteAction,
  addPositionAction,
  deletePositionAction,
  updatePositionQuantityAction,
  refreshPositionsAction,
  setCashPositionAction,
  removeCashPositionAction,
} from "../actions";

export default async function CompteDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    walletError?: string;
    positionError?: string;
    syncError?: string;
    onglet?: string;
    categoryId?: string;
    uncategorized?: string;
    deCote?: string;
  }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const { walletError, positionError, syncError } = sp;
  const [account, owners] = await Promise.all([getAccountDetail(id), listOwners()]);

  if (!account) notFound();

  const boundUpdate = updateAccountAction.bind(null, account.id);
  const boundMerge = mergeAccountAction.bind(null, account.id);
  const boundAddPosition = addPositionAction.bind(null, account.id);
  const hasHistory = account.balanceSnapshots.length > 0;
  const historique = soldesMensuels(
    account.balanceSnapshots.map((s) => ({ valuationDate: s.valuationDate, value: Number(s.balance) })),
    new Date()
  );
  // Coût des frais du contrat (#34), au rendement médian de la projection.
  const fraisCompte =
    account.fraisGestion !== null && Number(account.fraisGestion) > 0
      ? (() => {
          const valeur = Number(account.currentBalance);
          const taux = Number(account.fraisGestion);
          return { annuel: coutFrais(valeur, taux, 5, 1).annuel, dix: coutFrais(valeur, taux, 5, 10), vingt: coutFrais(valeur, taux, 5, 20) };
        })()
      : null;
  const perfEnveloppe = performanceEnveloppe(
    account.holdings
      .filter((h) => h.isin)
      .map((h) => ({
        quantity: h.quantity === null ? null : Number(h.quantity),
        unitValue: h.unitValue === null ? null : Number(h.unitValue),
        averageCost: h.averageCost === null ? null : Number(h.averageCost),
      }))
  );
  // Frais des fonds de l'enveloppe (lus sur Boursorama), pondérés par la valeur des lignes.
  const lignesAvecFrais = account.holdings.filter((h) => h.isin && h.fraisCourants !== null);
  const fraisFonds = lignesAvecFrais.length
    ? fraisPonderes(lignesAvecFrais.map((h) => ({ valeur: Number(h.totalValue), fraisPct: Number(h.fraisCourants) })))
    : null;
  const coutFraisFonds = lignesAvecFrais.reduce((s, h) => s + (Number(h.totalValue) * Number(h.fraisCourants)) / 100, 0);
  const isCrypto = account.accountType === "CRYPTO";
  // Wallet suivi par son adresse, ou crypto détenue sur une plateforme (Trade
  // Republic…) suivie ligne par ligne, comme un compte-titres.
  const isWallet = isCrypto && account.cryptoAddress !== null;
  const isInvestment = categoryForAccountType(account.accountType) === "INVESTISSEMENTS";
  const avecPositions = isInvestment || (isCrypto && !isWallet);
  // Compte manuel sans lignes ni wallet (livret…) : solde saisi à la main.
  const soldeManuel = account.feedMode === "MANUAL" && !isCrypto && !account.holdings.some((h) => h.isin);
  const cashHolding = account.holdings.find((h) => h.isin === null && h.assetClass.bucket === "LIQUIDITES");
  // Un seul holding par wallet crypto (cf. refreshCryptoBalance), quantité
  // en unité native (BTC/ETH/SOL/XRP), jamais affichée jusqu'ici — seule la
  // valeur EUR l'était.
  const cryptoHolding = isCrypto ? account.holdings.find((h) => h.isin === null) : undefined;

  // Fusion possible uniquement vers un compte saisi manuellement (hors
  // wallets crypto, jamais concernés par une connexion bancaire) — les
  // doublons à absorber sont les comptes créés automatiquement par une
  // connexion bancaire (§5.4).
  // Transactions : synchronisées (comptes connectés) ou importées d'un relevé CSV (comptes manuels, #37).
  const aTransactions = !isCrypto;
  const importable = account.feedMode === "MANUAL" && !isCrypto;
  const onglet = sp.onglet === "parametres" || (sp.onglet === "transactions" && aTransactions) ? sp.onglet : "apercu";
  const onglets = [
    { href: `/comptes/${account.id}`, label: "Aperçu", actif: onglet === "apercu" },
    ...(aTransactions
      ? [{ href: `/comptes/${account.id}?onglet=transactions`, label: "Transactions", actif: onglet === "transactions" }]
      : []),
    { href: `/comptes/${account.id}?onglet=parametres`, label: "Paramètres", actif: onglet === "parametres" },
  ];
  const [transactions, categories] =
    onglet === "transactions"
      ? await Promise.all([
          listTransactions({
            accountId: account.id,
            categoryId: sp.categoryId || undefined,
            uncategorizedOnly: sp.uncategorized === "1",
            miseDeCoteOnly: sp.deCote === "1",
          }),
          listCategoriesFlat(),
        ])
      : [[], []];
  const imports = onglet === "transactions" && importable ? await listerImports(account.id) : [];
  // Import CSV des positions (#50).
  const positionsImportables = onglet === "apercu" && account.feedMode === "MANUAL" && TYPES_IMPORT_POSITIONS.includes(account.accountType);
  const importsPositions = positionsImportables ? await listerImportsPositions(account.id) : [];

  const mergeCandidates =
    onglet === "parametres" && account.feedMode === "MANUAL" && !isCrypto
      ? (await listApiSyncAccounts()).filter((a) => a.id !== account.id)
      : [];

  return (
    <div className="max-w-5xl space-y-8">
      <EnTete
        etiquette={`${account.institution.name} · ${ACCOUNT_TYPE_LABELS[account.accountType]}`}
        titre={account.label}
        description={account.isActive ? undefined : "Compte archivé"}
      />

      <Selecteur label="Sections du compte" options={onglets} />

      {onglet === "apercu" && (
        <>
        <Carte>
          <Titre>Évolution sur 12 mois</Titre>
          {historique.length < 2 ? (
            <p className="mt-2 text-sm text-muted-foreground">Pas encore assez d&apos;historique pour tracer une courbe.</p>
          ) : (
            <div className="mt-3 h-56">
              <NetWorthChart data={historique} label={`Évolution du solde de ${account.label}, mois par mois`} />
            </div>
          )}
        </Carte>

        <Carte>
          <Titre>Valeur actuelle</Titre>
          <div className="mt-1 flex flex-wrap items-baseline gap-2">
            <div className="text-4xl font-semibold tracking-tight tabular-nums">
              <Amount value={account.currentBalance.toString()} />
            </div>
            {cryptoHolding?.quantity != null && (
              <div className="text-sm font-medium tabular-nums text-muted-foreground">
                (
                {Number(cryptoHolding.quantity).toLocaleString("fr-FR", { maximumFractionDigits: 8 })}{" "}
                {account.cryptoChain})
              </div>
            )}
          </div>
          <div className="text-xs text-muted-foreground">
            {account.lastValuedAt ? `au ${formatDate(account.lastValuedAt)}` : "jamais valorisé"}
          </div>
          {soldeManuel && (
            <form action={valoriserCompteAction.bind(null, account.id)} className="mt-3 flex items-center gap-2">
              <input
                name="balance"
                type="text"
                inputMode="decimal"
                required
                aria-label="Nouveau solde du compte"
                placeholder="Nouveau solde (€)"
                className="w-full rounded-lg border border-input bg-transparent px-3 py-1.5 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              <BoutonEnvoi className="shrink-0 rounded-full border border-input px-4 py-1.5 text-sm transition-colors hover:bg-muted">Mettre à jour</BoutonEnvoi>
            </form>
          )}
          {account.feedMode === "API_SYNC" && !isCrypto && (
            <div className="mt-4 flex flex-wrap gap-2">
              <form action={synchroniserCompteAction.bind(null, account.id)}>
                <BoutonEnvoi
                  title="Met à jour le solde et récupère les nouvelles transactions (fait automatiquement chaque matin)"
                  className="rounded-full bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
                >
                  Synchroniser
                </BoutonEnvoi>
              </form>
              <form
                action={async () => {
                  "use server";
                  await reconnectAccountAction(account.id);
                }}
              >
                <BoutonEnvoi
                  title="Relance le consentement chez la banque — renouvelle un consentement qui expire"
                  className="rounded-full border border-input px-4 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  ↻ Reconnecter cette banque
                </BoutonEnvoi>
              </form>
            </div>
          )}
        </Carte>

        {syncError && (
          <p className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-2 text-xs text-destructive">
            Échec de la synchronisation : {syncError}
          </p>
        )}

        {isWallet && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3 rounded-card border border-border bg-card p-4 shadow-[var(--shadow-card)]">
              <div className="min-w-0">
                <div className="text-xs text-muted-foreground">
                  {account.cryptoChain} · adresse
                </div>
                <div className="truncate font-mono text-xs">{account.cryptoAddress}</div>
              </div>
              <form
                action={async () => {
                  "use server";
                  await refreshCryptoBalanceAction(account.id);
                }}
              >
                <BoutonEnvoi
                  className="shrink-0 rounded-lg border border-input px-3 py-1.5 text-sm transition-colors hover:bg-muted"
                >
                  Rafraîchir
                </BoutonEnvoi>
              </form>
            </div>
            {walletError && (
              <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                Échec du rafraîchissement : {walletError}
              </p>
            )}
          </div>
        )}

        {avecPositions && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium text-muted-foreground">Positions</h2>
              {account.holdings.some((h) => h.isin) && (
                <form
                  action={async () => {
                    "use server";
                    await refreshPositionsAction(account.id);
                  }}
                >
                  <BoutonEnvoi
                    className="rounded-lg border border-input px-2.5 py-1 text-xs transition-colors hover:bg-muted"
                  >
                    Rafraîchir les prix
                  </BoutonEnvoi>
                </form>
              )}
            </div>

            {fraisCompte && (
              <p className="rounded-lg border border-alerte/40 bg-alerte/10 px-3 py-2 text-sm">
                Frais de gestion {formatPourcent(Number(account.fraisGestion))}/an : ≈ <Amount value={fraisCompte.annuel} /> cette année,
                soit un manque à gagner d&apos;environ <Amount value={fraisCompte.dix.cumule} /> sur 10 ans et{" "}
                <Amount value={fraisCompte.vingt.cumule} /> sur 20 ans (rendement de 5 %/an supposé, sans nouveau versement).
              </p>
            )}

            {positionError && (
              <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {positionError}
              </p>
            )}

            {account.holdings.filter((h) => h.isin).length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucune position renseignée.</p>
            ) : (
              <>
              {/* Performance de l'enveloppe (issue #33) : seulement les lignes dont le PRU est connu. */}
              {perfEnveloppe.investi > 0 && (
                <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 rounded-card border border-border bg-card px-4 py-3 text-sm shadow-[var(--shadow-card)]">
                  <span className="text-muted-foreground">
                    Investi <Amount value={perfEnveloppe.investi} />
                  </span>
                  <span className={`font-semibold ${perfEnveloppe.plusValue < 0 ? "text-negatif" : "text-positif"}`}>
                    {perfEnveloppe.plusValue >= 0 ? "+" : ""}
                    <Amount value={perfEnveloppe.plusValue} />
                    {perfEnveloppe.pourcent !== null && ` (${formatPourcent(perfEnveloppe.pourcent, { signe: true })})`}
                  </span>
                  <span className="text-xs text-muted-foreground">plus/moins-value latente</span>
                  {perfEnveloppe.lignesSansPru > 0 && (
                    <span className="text-xs text-alerte">
                      {perfEnveloppe.lignesSansPru} ligne{perfEnveloppe.lignesSansPru > 1 ? "s" : ""} sans PRU non comptée
                      {perfEnveloppe.lignesSansPru > 1 ? "s" : ""}
                    </span>
                  )}
                  {fraisFonds !== null && (
                    <span className="text-xs text-muted-foreground" title="Frais courants des fonds, déjà inclus dans leurs cours">
                      Frais des fonds {fraisFonds.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} % en moyenne (≈{" "}
                      <Amount value={Math.round(coutFraisFonds * 100) / 100} />
                      /an, déjà inclus dans les cours)
                    </span>
                  )}
                </div>
              )}
              <div className="overflow-x-auto rounded-card border border-border bg-card shadow-[var(--shadow-card)]">
                <table className="w-full whitespace-nowrap text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs text-muted-foreground">
                      <th className="px-4 py-2 text-left font-medium">Nom</th>
                      <th className="px-4 py-2 text-left font-medium">ISIN</th>
                      <th className="px-4 py-2 text-right font-medium">Quantité</th>
                      <th className="px-4 py-2 text-right font-medium" title="Prix de revient unitaire">PRU</th>
                      <th className="px-4 py-2 text-right font-medium">Cours</th>
                      <th className="px-4 py-2 text-right font-medium" title="Frais courants annuels du fonds ou de l'ETF, lus sur Boursorama">
                        Frais
                      </th>
                      <th className="px-4 py-2 text-right font-medium">Valeur totale</th>
                      <th className="px-4 py-2 text-right font-medium">+/- latente</th>
                      <th className="px-2 py-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {account.holdings
                      .filter((h) => h.isin)
                      .map((holding) => {
                        const perf = performanceLigne({
                          quantity: holding.quantity === null ? null : Number(holding.quantity),
                          unitValue: holding.unitValue === null ? null : Number(holding.unitValue),
                          averageCost: holding.averageCost === null ? null : Number(holding.averageCost),
                        });
                        const formId = `position-${holding.id}`;
                        return (
                        <tr key={holding.id}>
                          <td className="max-w-72 truncate px-4 py-2.5 font-medium">{holding.label}</td>
                          <td className="px-4 py-2.5 text-muted-foreground">{holding.isin}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">
                            {/* Quantité et PRU dans deux cellules, un seul formulaire (attribut form). */}
                            <form id={formId} action={updatePositionQuantityAction.bind(null, holding.id)} />
                            <input
                              form={formId}
                              name="quantity"
                              type="text"
                              inputMode="decimal"
                              aria-label={`Quantité de ${holding.label}`}
                              defaultValue={holding.quantity?.toString() ?? ""}
                              className="w-24 rounded-md border border-input bg-transparent px-1.5 py-0.5 text-right tabular-nums transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                            />
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums">
                            <div className="flex items-center justify-end gap-1">
                              <input
                                form={formId}
                                name="averageCost"
                                type="text"
                                inputMode="decimal"
                                placeholder="—"
                                aria-label={`Prix de revient unitaire de ${holding.label}`}
                                defaultValue={holding.averageCost?.toString() ?? ""}
                                className="w-20 rounded-md border border-input bg-transparent px-1.5 py-0.5 text-right tabular-nums transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                              />
                              <button
                                type="submit"
                                form={formId}
                                title="Enregistrer la quantité et le PRU"
                                className="rounded-md border border-input px-1.5 py-0.5 text-xs transition-colors hover:bg-muted"
                              >
                                OK
                              </button>
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums">
                            {holding.unitValue ? <Amount value={holding.unitValue.toString()} /> : "—"}
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                            {holding.fraisCourants === null
                              ? "—"
                              : `${Number(holding.fraisCourants).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} %`}
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums">
                            <Amount value={holding.totalValue.toString()} />
                          </td>
                          <td className={`px-4 py-2.5 text-right tabular-nums ${perf ? (perf.plusValue < 0 ? "text-negatif" : "text-positif") : "text-muted-foreground"}`}>
                            {perf ? (
                              <>
                                {perf.plusValue >= 0 ? "+" : ""}
                                <Amount value={perf.plusValue} />
                                {perf.pourcent !== null && (
                                  <span className="block text-xs">
                                    {formatPourcent(perf.pourcent, { signe: true })}
                                  </span>
                                )}
                              </>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="px-2 py-2.5 text-right">
                            <form
                              action={async () => {
                                "use server";
                                await deletePositionAction(holding.id);
                              }}
                            >
                              <BoutonEnvoi
                                className="text-xs text-muted-foreground transition-colors hover:text-destructive"
                                title="Supprimer cette position"
                              >
                                ✕
                              </BoutonEnvoi>
                            </form>
                          </td>
                        </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
              </>
            )}

            {positionsImportables && (
              <ImportPositions
                accountId={account.id}
                reglagesMemorises={validerReglagesPositions(account.importPositions)}
                dernierImport={importsPositions[0] ?? null}
              />
            )}

            <form action={boundAddPosition} className="flex flex-wrap items-end gap-2">
              <div className="space-y-1">
                <label className="text-xs font-medium">{isCrypto ? "Crypto (BTC, ETH, SOL, XRP)" : "ISIN"}</label>
                <input
                  name="isin"
                  required
                  placeholder={isCrypto ? "BTC" : "IE00B4L5Y983"}
                  className="w-36 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Libellé</label>
                <input
                  name="label"
                  required
                  placeholder="iShares MSCI World"
                  className="w-40 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Quantité</label>
                <input
                  name="quantity"
                  required
                  type="text"
                  inputMode="decimal"
                  placeholder="12"
                  className="w-24 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium" title="Prix de revient unitaire, facultatif">
                  PRU <span className="font-normal text-muted-foreground">(facultatif)</span>
                </label>
                <input
                  name="averageCost"
                  type="text"
                  inputMode="decimal"
                  placeholder="98,50"
                  className="w-24 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
              <BoutonEnvoi
                className="rounded-lg border border-input px-3 py-1.5 text-sm transition-colors hover:bg-muted"
              >
                + Ajouter
              </BoutonEnvoi>
            </form>
            <p className="text-xs text-muted-foreground">
              {isCrypto && "Cours des cryptos récupéré chaque matin sur CoinGecko. "}
              Prix récupéré automatiquement sur Boursorama à partir de l&apos;ISIN (cotation en euros) — pas de DSP2
              disponible pour le détail des lignes PEA/assurance-vie/PER. Quantité et PRU (prix de revient unitaire, sur
              le relevé de ta banque) modifiables dans le tableau, validés par OK. Sans PRU, aucune plus-value n&apos;est
              affichée pour la ligne.
            </p>

            <div className="space-y-2 border-t border-border pt-4">
              <h2 className="text-sm font-medium text-muted-foreground">Poche espèces</h2>
              <p className="text-xs text-muted-foreground">
                Solde non investi de ce compte (versement en attente d&apos;affectation, produit d&apos;une vente...) —
                distinct des positions ci-dessus, compté dans la valeur totale du compte.
              </p>
              <form action={setCashPositionAction.bind(null, account.id)} className="flex flex-wrap items-end gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-medium">Montant</label>
                  <input
                    name="amount"
                    required
                    type="text"
                    inputMode="decimal"
                    defaultValue={cashHolding ? cashHolding.totalValue.toString() : ""}
                    placeholder="0"
                    className="w-32 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
                <BoutonEnvoi
                  className="rounded-lg border border-input px-3 py-1.5 text-sm transition-colors hover:bg-muted"
                >
                  {cashHolding ? "Mettre à jour" : "+ Ajouter"}
                </BoutonEnvoi>
                {cashHolding && (
                  <button
                    type="submit"
                    formAction={removeCashPositionAction.bind(null, account.id)}
                    className="rounded-lg border border-input px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                  >
                    Retirer
                  </button>
                )}
              </form>
            </div>
          </div>
        )}

        </>
      )}

      {onglet === "transactions" && (
        <>
          {importable && (
            <>
              <ImportReleve
                accountId={account.id}
                reglagesMemorises={validerReglages(account.importCsv)}
                categories={categories}
              />
              {imports.length > 0 && (
                <div className="rounded-card border border-border bg-card p-4 text-sm shadow-[var(--shadow-card)]">
                  <h2 className="mb-2 text-sm font-medium">Derniers imports</h2>
                  <ul className="divide-y divide-border">
                    {imports.map((imp) => (
                      <li key={imp.id} className="flex items-center justify-between gap-3 py-1.5">
                        <span>
                          {imp.nomFichier} · {imp.nbOperations} opération(s) · {formatDate(imp.createdAt)}
                        </span>
                        <form action={annulerImportAction.bind(null, imp.id)}>
                          <BoutonEnvoi className="text-xs text-destructive hover:underline">Annuler</BoutonEnvoi>
                        </form>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
          <form method="GET" className="flex flex-wrap items-end gap-3 rounded-card border border-border bg-card p-4 shadow-[var(--shadow-card)]">
            <input type="hidden" name="onglet" value="transactions" />
            <div className="space-y-1">
              <label htmlFor="categoryId" className="text-xs font-medium text-muted-foreground">Catégorie</label>
              <select id="categoryId" name="categoryId" defaultValue={sp.categoryId ?? ""} className="rounded-lg border border-input bg-transparent px-2 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20">
                <option value="">Toutes</option>
                <OptionsCategories categories={categories} />
              </select>
            </div>
            <label className="flex items-center gap-1.5 pb-1.5 text-sm">
              <input type="checkbox" name="uncategorized" value="1" defaultChecked={sp.uncategorized === "1"} />
              Non catégorisées
            </label>
            <label className="flex items-center gap-1.5 pb-1.5 text-sm">
              <input type="checkbox" name="deCote" value="1" defaultChecked={sp.deCote === "1"} />
              Mises de côté
            </label>
            <BoutonEnvoi className="rounded-full bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90">
              Filtrer
            </BoutonEnvoi>
          </form>
          {transactions.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune transaction pour ces filtres.</p>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">
                {transactions.length} opération{transactions.length > 1 ? "s" : ""}
                {transactions.length >= 300 && " (les 300 plus récentes)"} — catégorisées par règles ; les virements
                entre tes propres comptes sont détectés et exclus des revenus et dépenses.
              </p>
              <ListeTransactions transactions={transactions} categories={categories} />
            </>
          )}
        </>
      )}

      {onglet === "parametres" && (
        <>
        <form action={boundUpdate} className="space-y-4">
          <h2 className="text-sm font-medium text-muted-foreground">Modifier</h2>
          <div className="space-y-1">
            <label className="text-sm font-medium">Libellé</label>
            <input
              name="label"
              defaultValue={account.label}
              required
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Banque / établissement</label>
            <input
              name="institutionName"
              defaultValue={account.institution.name}
              required
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-sm font-medium">Détenteur</label>
              <ChampDetenteur detenteurs={owners} defaut={account.ownerId} />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Enveloppe fiscale</label>
              <select
                name="fiscalEnvelope"
                defaultValue={account.fiscalEnvelope}
                required
                className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                {Object.entries(FISCAL_ENVELOPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {!isCrypto && (
            <div className="space-y-1">
              <label className="text-sm font-medium">IBAN</label>
              <input
                name="iban"
                placeholder={account.hasIban ? "IBAN déjà enregistré — laisser vide pour ne pas changer" : "FR76 XXXX XXXX XXXX XXXX XXXX XXX"}
                className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              <p className="text-xs text-muted-foreground">
                Permet de rattacher automatiquement ce compte si tu le connectes plus tard via une banque, au lieu
                d&apos;en créer un doublon.
              </p>
            </div>
          )}
          {isInvestment && (
            <label className="block space-y-1 rounded-card border border-border bg-card p-3">
              <span className="text-sm">Frais de gestion annuels (%)</span>
              <input
                name="fraisGestion"
                type="text"
                inputMode="decimal"
                placeholder="0,85"
                defaultValue={account.fraisGestion?.toString() ?? ""}
                className="block w-28 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm tabular-nums transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              <span className="block text-xs text-muted-foreground">
                Frais prélevés chaque année par le contrat (assurance-vie, PER…), hors frais des supports — voir la
                brochure tarifaire. Vide = non renseignés.
              </span>
            </label>
          )}
          <label className="flex items-start gap-2 rounded-card border border-border bg-card p-3">
            <input
              type="checkbox"
              name="includeInBudget"
              defaultChecked={account.includeInBudget}
              className="mt-0.5"
            />
            <span className="text-sm">
              Compte de la vie courante
              <br />
              <span className="text-xs text-muted-foreground">
                Pris en compte dans le module budget (revenus, dépenses, épargne nette…) — décoche pour un compte
                d&apos;investissement ou professionnel qui ne sert pas les dépenses du quotidien.
              </span>
            </span>
          </label>
          <label className="flex items-start gap-2 rounded-card border border-border bg-card p-3">
            <input
              type="checkbox"
              name="inclureEpargnePrecaution"
              defaultChecked={compteDansEpargnePrecaution(account.accountType, account.inclureEpargnePrecaution)}
              className="mt-0.5"
            />
            <span className="text-sm">
              Épargne de précaution
              <br />
              <span className="text-xs text-muted-foreground">
                Argent disponible tout de suite en cas de coup dur : compté dans les mois de dépenses couverts du tableau
                de bord. Coché par défaut pour les comptes courants et les livrets.
              </span>
            </span>
          </label>
          <BoutonEnvoi
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
          >
            Enregistrer
          </BoutonEnvoi>
        </form>

        {mergeCandidates.length > 0 && (
          <div className="space-y-2 border-t border-border pt-4">
            <h2 className="text-sm font-medium text-muted-foreground">Lier un compte connecté</h2>
            <p className="text-xs text-muted-foreground">
              Un compte créé par une connexion bancaire fait doublon avec celui-ci ? Sélectionne-le pour le fusionner
              ici : ce compte devient synchronisé automatiquement, garde son historique, et le doublon est supprimé.
            </p>
            <form action={boundMerge} className="flex items-center gap-2">
              <select
                name="apiAccountId"
                required
                className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="">Choisir un compte connecté…</option>
                {mergeCandidates.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.label} — {candidate.institution.name} ({candidate.owner.name})
                  </option>
                ))}
              </select>
              <BoutonEnvoi
                className="shrink-0 rounded-lg border border-input px-3 py-2 text-sm transition-colors hover:bg-muted"
              >
                Fusionner
              </BoutonEnvoi>
            </form>
          </div>
        )}

        <div className="flex items-center gap-3 border-t border-border pt-4">
          <form
            action={async () => {
              "use server";
              await setAccountActiveAction(account.id, !account.isActive);
            }}
          >
            <BoutonEnvoi
              className="rounded-lg border border-input px-3 py-1.5 text-sm transition-colors hover:bg-muted"
            >
              {account.isActive ? "Archiver" : "Réactiver"}
            </BoutonEnvoi>
          </form>

          {(!hasHistory || isCrypto) && (
            <form
              action={async () => {
                "use server";
                await deleteAccountAction(account.id);
              }}
            >
              <BoutonEnvoi
                className="rounded-lg border border-destructive/30 px-3 py-1.5 text-sm text-destructive transition-colors hover:bg-destructive/10"
              >
                Supprimer
              </BoutonEnvoi>
            </form>
          )}
        </div>
        </>
      )}
    </div>
  );
}
