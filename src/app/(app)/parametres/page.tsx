import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { lireReglagesAlertes } from "@/lib/data/alertes";
import { BoutonEnvoi } from "@/components/bouton-envoi";
import { ChangePasswordForm } from "./change-password-form";
import { NameForm } from "./name-form";
import { AlertesAppareil } from "./alertes-appareil";
import { enregistrerReglagesAlertes } from "./alertes-actions";
import { EnTete } from "@/components/mise-en-page";
import { listerSocietes } from "@/lib/data/societes";
import { MesSocietes } from "./societes";
import { DeuxFacteurs } from "./deux-facteurs";
import { etatDeuxFacteurs } from "@/lib/data/deux-facteurs";

const ALERTES = [
  { nom: "plafonds", titre: "Plafonds de budget", detail: "Une catégorie atteint 80 % de son plafond du mois, ou le dépasse." },
  { nom: "depenseInhabituelle", titre: "Grosses dépenses", detail: "Une nouvelle dépense atteint le seuil ci-dessous." },
  { nom: "virementsRecus", titre: "Virements reçus", detail: "De l'argent arrive sur un de tes comptes, quel que soit le montant." },
  { nom: "consentements", titre: "Consentements bancaires", detail: "Une banque est à reconnecter, ou son accès a expiré." },
  { nom: "synchroEchec", titre: "Synchro en échec", detail: "Un compte n'a pas pu être mis à jour ce matin." },
] as const;

export default async function ParametresPage() {
  const session = await auth();
  const [user, reglages] = await Promise.all([
    session?.user?.email
      ? prisma.authUser.findUnique({ where: { email: session.user.email }, select: { name: true } })
      : null,
    lireReglagesAlertes(),
  ]);
  const deuxFacteurs = session?.user?.email ? await etatDeuxFacteurs(session.user.email) : { actif: false, codesRestants: 0 };
  const [societes, personnel] = await Promise.all([listerSocietes(), prisma.owner.findFirst({ where: { type: "PERSONNEL" }, select: { id: true } })]);

  return (
    <div className="space-y-8">
      <EnTete etiquette="Compte et alertes" titre="Paramètres" />
      <div className="space-y-2">
        <h2 className="text-sm font-medium text-muted-foreground">Nom affiché</h2>
        <NameForm defaultName={user?.name ?? ""} />
      </div>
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
      <div className="space-y-2">
        <h2 className="text-sm font-medium text-muted-foreground">Mot de passe</h2>
        <ChangePasswordForm />
      </div>
      <div className="space-y-2">
        <h2 className="text-sm font-medium text-muted-foreground">Double authentification</h2>
        <DeuxFacteurs actif={deuxFacteurs.actif} codesRestants={deuxFacteurs.codesRestants} />
      </div>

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
          <BoutonEnvoi className="rounded-full bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90">
            Enregistrer les alertes
          </BoutonEnvoi>
        </form>
      </div>
    </div>
  );
}
