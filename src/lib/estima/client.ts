import type { EstimaPropertyType, EstimaPropertyCondition } from "@/generated/prisma/enums";

export interface EstimaValuationInput {
  externalRef: string;
  address: string;
  propertyType: EstimaPropertyType;
  surface: number;
  rooms: number;
  floor?: number | null;
  hasElevator?: boolean | null;
  hasOutdoor?: boolean | null;
  hasParking?: boolean | null;
  condition?: EstimaPropertyCondition | null;
  dpeClass?: string | null;
}

export interface EstimaValuationResult {
  estimatedValue: number;
  pricePerSqm: number;
  confidenceScore: number;
  comparablesUsed: number;
  computedAt: string;
}

export class EstimaError extends Error {}

// Estima est facultatif : sans URL ni jeton, Patrimo n'en montre rien et la
// valorisation des biens reste manuelle.
export function estimaConfigure(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.ESTIMA_API_URL && env.ESTIMA_API_TOKEN);
}

// Appelle le service Estima (voir specs-module-valorisation-immobiliere.md,
// repo séparé github.com/christianSebu/Estima) pour valoriser un bien à
// partir de ses caractéristiques. `sourceApp` est fixé à "patrimo" ici —
// Estima l'utilise pour retrouver/mettre à jour le même Property d'un appel
// à l'autre via `externalRef` (id du Property Patrimo).
export async function requestEstimaValuation(
  input: EstimaValuationInput
): Promise<EstimaValuationResult> {
  const baseUrl = process.env.ESTIMA_API_URL;
  const token = process.env.ESTIMA_API_TOKEN;
  if (!baseUrl || !token) {
    throw new EstimaError("ESTIMA_API_URL / ESTIMA_API_TOKEN non configurés");
  }

  const response = await fetch(`${baseUrl}/api/valuations`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ ...input, sourceApp: "patrimo" }),
    signal: AbortSignal.timeout(30_000),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new EstimaError(
      typeof data?.error === "string" ? data.error : `Estima a répondu ${response.status}`
    );
  }

  return data.valuation as EstimaValuationResult;
}
