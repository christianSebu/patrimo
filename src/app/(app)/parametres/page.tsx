import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { lireReglagesAlertes } from "@/lib/data/alertes";
import { BoutonEnvoi } from "@/components/bouton-envoi";
import { ChangePasswordForm } from "./change-password-form";
import { ProfilForm } from "./profil-form";
import { Categories } from "./categories";
import { listerCategories } from "@/lib/data/categories";
import { emplacementsPossibles } from "@/lib/categories";
import { AlertesAppareil } from "./alertes-appareil";
import { enregistrerReglagesAlertes } from "./alertes-actions";
import { EnTete, Selecteur } from "@/components/mise-en-page";
import { listerSocietes } from "@/lib/data/societes";
import { MesSocietes } from "./societes";
import { DeuxFacteurs } from "./deux-facteurs";
import { etatDeuxFacteurs } from "@/lib/data/deux-facteurs";
import { headers } from "next/headers";
import { listerCles } from "@/lib/data/cles-acces";
import { nomAppareil, siteWebAuthn } from "@/lib/cles-acces";
import { ClesAcces } from "./cles-acces";

const ALERTES = [
  { nom: "plafonds", titre: "Plafonds de budget", detail: "Une catégorie atteint 80 % de son plafond du mois, ou le dépasse." },
  { nom: "depenseInhabituelle", titre: "Grosses dépenses", detail: "Une nouvelle dépense atteint le seuil ci-dessous." },
  { nom: "virementsRecus", titre: "Virements reçus", detail: "De l'argent arrive sur un de tes comptes, quel que soit le montant." },
  { nom: "consentements", titre: "Consentements bancaires", detail: "Une banque est à reconnecter, ou son accès a expiré." },
  { nom: "synchroEchec", titre: "Synchro en échec", detail: "Un compte n'a pas pu être mis à jour ce matin." },
  { nom: "precaution", titre: "Épargne de précaution", detail: "Tes liquidités couvrent moins de mois de dépenses que l'objectif ci-dessous (une fois par mois)." },
] as const;

const ONGLETS = [
  { valeur: "profil", libelle: "Profil" },
  { valeur: "societes", libelle: "Sociétés" },
  { valeur: "categories", libelle: "Catégories" },
  { valeur: "alertes", libelle: "Alertes" },
  { valeur: "mot-de-passe", libelle: "Mot de passe" },
  { valeur: "deux-facteurs", libelle: "Double authentification" },
] as const;
type Onglet = (typeof ONGLETS)[number]["valeur"];

// Mon compte (lien sur le nom, en bas du menu) : un onglet par sujet, seules
// les données de l'onglet ouvert sont chargées.
export default async function ParametresPage({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  const { onglet: demande } = await searchParams;
  const onglet: Onglet = ONGLETS.some((o) => o.valeur === demande) ? (demande as Onglet) : "profil";
  const session = await auth();
  const email = session?.user?.email;
  const user =
    onglet === "profil" && email
      ? await prisma.authUser.findUnique({ where: { email }, select: { prenom: true, nom: true, telephone: true } })
      : null;
  const reglages = onglet === "alertes" ? await lireReglagesAlertes() : null;
  const deuxFacteurs = onglet === "deux-facteurs" && email ? await etatDeuxFacteurs(email) : { actif: false, codesRestants: 0 };
  const cles = onglet === "deux-facteurs" && email && siteWebAuthn() ? await listerCles(email) : null;
  const appareil = nomAppareil((await headers()).get("user-agent") ?? "");
  const [societes, personnel] =
    onglet === "societes"
      ? await Promise.all([listerSocietes(), prisma.owner.findFirst({ where: { type: "PERSONNEL" }, select: { id: true } })])
      : [[], null];
  const categories = onglet === "categories" ? await listerCategories() : [];

  return (
    <div className="space-y-8">
      <EnTete etiquette="Mon compte" titre="Paramètres" />
      <Selecteur
        label="Sections des paramètres"
        options={ONGLETS.map((o) => ({ href: `/parametres?onglet=${o.valeur}`, label: o.libelle, actif: o.valeur === onglet }))}
      />
      {onglet === "profil" && (
      <div className="space-y-2">
        <h2 className="text-sm font-medium text-muted-foreground">Profil</h2>
        <ProfilForm profil={{ prenom: user?.prenom ?? "", nom: user?.nom ?? "", email: email ?? "", telephone: user?.telephone ?? "" }} />
      </div>
      )}
      {onglet === "categories" && (
        <div className="space-y-2">
          <div>
            <h2 className="text-sm font-medium text-muted-foreground">Catégories</h2>
            <p className="text-xs text-muted-foreground">
              Pour classer tes opérations. Déplace-les pour les regrouper (Maison › Logement, Énergie…) ; seules celles que tu ajoutes se renomment.
            </p>
          </div>
          <Categories categories={categories} emplacements={emplacementsPossibles(categories)} />
        </div>
      )}
      {onglet === "societes" && (
      <div className="space-y-2">
        <div>
          <h2 className="text-sm font-medium text-muted-foreground">Mes sociétés</h2>
          <p className="text-xs text-muted-foreground">
            Chaque société peut détenir comptes, biens, crédits et actifs ; elles sont regroupées dans la vue
            Professionnel.
          </p>
        </div>
        <MesSocietes societes={societes} personnelId={personnel?.id ?? ""} />
      </div>
      )}
      {onglet === "mot-de-passe" && (
      <div className="space-y-2">
        <h2 className="text-sm font-medium text-muted-foreground">Mot de passe</h2>
        <ChangePasswordForm />
      </div>
      )}
      {onglet === "deux-facteurs" && (
      <div className="space-y-2">
        <h2 className="text-sm font-medium text-muted-foreground">Double authentification</h2>
        <DeuxFacteurs actif={deuxFacteurs.actif} codesRestants={deuxFacteurs.codesRestants} />
        {cles && (
          <>
            <h2 className="pt-4 text-sm font-medium text-muted-foreground">Clés d&apos;accès (empreinte, visage)</h2>
            <ClesAcces cles={cles} nomParDefaut={appareil} totpActif={deuxFacteurs.actif} />
          </>
        )}
      </div>
      )}
      {onglet === "alertes" && reglages && (
      <div className="max-w-xl space-y-4">
        <div>
          <h2 className="text-sm font-medium text-muted-foreground">Alertes sur le téléphone</h2>
          <p className="text-xs text-muted-foreground">
            Envoyées après la synchro du matin, une seule fois par événement. Active-les sur chaque appareil qui doit les
            recevoir.
          </p>
        </div>
        <AlertesAppareil clePublique={process.env.VAPID_PUBLIC_KEY ?? null} />

        <form action={enregistrerReglagesAlertes} className="apparition space-y-3 rounded-card border border-border bg-card p-4 shadow-[var(--shadow-card)]">
          {ALERTES.map((a) => (
            <label key={a.nom} className="flex items-start gap-2">
              <input type="checkbox" name={a.nom} defaultChecked={reglages[a.nom]} className="mt-1" />
              <span className="text-sm">
                {a.titre}
                <br />
                <span className="text-xs text-muted-foreground">{a.detail}</span>
              </span>
            </label>
          ))}
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>Seuil d&apos;une grosse dépense (€)</span>
            <input
              name="seuilDepense"
              inputMode="decimal"
              required
              defaultValue={Number(reglages.seuilDepense)}
              className="w-28 rounded-lg border border-input bg-transparent px-2 py-1 text-right text-sm tabular-nums focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </label>
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>Objectif d&apos;épargne de précaution (mois de dépenses)</span>
            <input
              name="objectifPrecaution"
              type="number"
              min={1}
              max={36}
              required
              defaultValue={reglages.objectifPrecaution}
              className="w-28 rounded-lg border border-input bg-transparent px-2 py-1 text-right text-sm tabular-nums focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </label>
          <BoutonEnvoi className="rounded-full bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90">
            Enregistrer les alertes
          </BoutonEnvoi>
        </form>
      </div>
      )}
    </div>
  );
}
