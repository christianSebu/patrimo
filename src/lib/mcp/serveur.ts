import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { listerSocietesVue } from "@/lib/data/societes";
import { z } from "zod";
import { TYPES_PERIODE } from "@/lib/budget-calcul";
import {
  aCategoriser,
  biens,
  budget,
  categoriser,
  comptes,
  credits,
  McpErreur,
  vueMcp,
  patrimoine,
  rechercherTransactions,
} from "@/lib/mcp/outils";

// Serveur MCP de Patrimo (#35) : 7 outils en lecture et `categoriser`, seule
// écriture possible. Un serveur neuf par requête (mode sans état).

const vue = z
  .string()
  .optional()
  .describe("CONSOLIDE (défaut) : tout ; PERSONNEL ; PROFESSIONNEL : toutes les sociétés ; ou le nom d'une société (ex. « Les Tilleuls »), tel qu'indiqué dans le détenteur des comptes");

// Vue demandée → périmètre (nom de société résolu à chaque appel).
const vueDe = async (v?: string) => vueMcp(v, await listerSocietesVue());

const LECTURE = { readOnlyHint: true, openWorldHint: false } as const;

// Réponse texte JSON ; une erreur prévue (paramètre, catégorie inconnue…) est
// renvoyée à Claude au lieu de faire échouer l'appel.
async function repondre(f: () => Promise<unknown>) {
  try {
    return { content: [{ type: "text" as const, text: JSON.stringify(await f()) }] };
  } catch (e) {
    if (e instanceof McpErreur) return { content: [{ type: "text" as const, text: e.message }], isError: true };
    throw e;
  }
}

export function creerServeurMcp(): McpServer {
  const serveur = new McpServer({ name: "patrimo", version: "1.0.0" });

  serveur.registerTool(
    "patrimoine",
    {
      description: "Patrimoine net et brut, dettes, répartition par classe d'actifs et par enveloppe fiscale, variation sur 1 mois, 3 mois et 1 an, historique des 12 derniers mois. Montants en euros.",
      inputSchema: { vue },
      annotations: LECTURE,
    },
    ({ vue: v }) => repondre(async () => patrimoine(await vueDe(v)))
  );

  serveur.registerTool(
    "budget",
    {
      description: "Budget d'une période, calculé comme la page Budget : revenus, dépenses, épargne, dépenses par catégorie (avec plafond), période précédente, transactions non catégorisées. Seuls les comptes inclus au budget comptent ; virements internes et opérations mises de côté exclus.",
      inputSchema: {
        vue,
        mois: z.string().optional().describe("Mois de départ AAAA-MM (défaut : mois en cours)"),
        periode: z.enum(TYPES_PERIODE).optional().describe("mois (défaut), 3mois ou annee"),
      },
      annotations: LECTURE,
    },
    ({ vue: v, mois, periode }) => repondre(async () => budget(await vueDe(v), mois, periode ?? "mois"))
  );

  serveur.registerTool(
    "rechercher_transactions",
    {
      description: "Recherche des transactions bancaires. Renvoie le nombre et le total (en euros, dépenses négatives) sur TOUT le filtre, et le détail des plus récentes. Pour « combien ai-je dépensé en X », utiliser texte (libellé) et une période, et lire le total.",
      inputSchema: {
        texte: z.string().optional().describe("Morceau du libellé, insensible à la casse (ex. UBER)"),
        du: z.string().optional().describe("Date de début incluse, AAAA-MM-JJ"),
        au: z.string().optional().describe("Date de fin incluse, AAAA-MM-JJ"),
        categorie: z.string().optional().describe("Nom (ou morceau du nom) de catégorie"),
        compte: z.string().optional().describe("Nom (ou morceau du nom) de compte"),
        montantMin: z.number().optional().describe("Montant minimum signé (dépenses négatives)"),
        montantMax: z.number().optional().describe("Montant maximum signé (ex. 0 pour les seules dépenses)"),
        nonCategorisees: z.boolean().optional().describe("Seulement les transactions sans catégorie"),
        limite: z.number().int().optional().describe("Nombre de lignes détaillées, 50 par défaut, 200 au plus"),
      },
      annotations: LECTURE,
    },
    (f) => repondre(() => rechercherTransactions(f))
  );

  serveur.registerTool(
    "comptes",
    { description: "Comptes actifs : nom, établissement, type, détenteur, solde et date du solde.", inputSchema: { vue }, annotations: LECTURE },
    ({ vue: v }) => repondre(async () => comptes(await vueDe(v)))
  );

  serveur.registerTool(
    "credits",
    { description: "Crédits : capital restant dû aujourd'hui, mensualité, taux, date de fin, bien financé.", inputSchema: { vue }, annotations: LECTURE },
    ({ vue: v }) => repondre(async () => credits(await vueDe(v)))
  );

  serveur.registerTool(
    "biens",
    { description: "Biens immobiliers : valeur actuelle, date de valorisation, crédits liés.", inputSchema: { vue }, annotations: LECTURE },
    ({ vue: v }) => repondre(async () => biens(await vueDe(v)))
  );

  serveur.registerTool(
    "a_categoriser",
    {
      description: "Transactions sans catégorie, regroupées par commerçant (cle, exemple de libellé, nombre, total), et la liste des catégories existantes avec leur id. À utiliser avant categoriser.",
      inputSchema: { limite: z.number().int().optional().describe("Nombre de groupes, 30 par défaut, 100 au plus") },
      annotations: LECTURE,
    },
    ({ limite }) => repondre(() => aCategoriser(limite ?? 30))
  );

  serveur.registerTool(
    "categoriser",
    {
      description: "Applique une catégorie EXISTANTE à toutes les transactions sans catégorie d'un groupe de commerçant (cle renvoyée par a_categoriser). Avec creerRegle, les prochaines transactions du même commerçant seront catégorisées automatiquement. Avant d'appeler cet outil, présenter les catégories proposées à l'utilisateur et attendre son accord explicite.",
      inputSchema: {
        cle: z.string().describe("Clé du groupe, telle que renvoyée par a_categoriser"),
        categorieId: z.string().describe("Id d'une catégorie existante, renvoyé par a_categoriser"),
        creerRegle: z.boolean().describe("Créer une règle pour les prochaines transactions de ce commerçant"),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    ({ cle, categorieId, creerRegle }) => repondre(() => categoriser(cle, categorieId, creerRegle))
  );

  return serveur;
}
