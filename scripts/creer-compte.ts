// Crée (ou réinitialise) le compte de connexion de Patrimo, mono-utilisateur.
// Usage : npm run creer-compte -- moi@exemple.fr
// Le mot de passe est demandé au clavier (jamais en argument : il finirait
// dans l'historique du terminal). L'email doit être celui de AUTH_ALLOWED_EMAIL.
import "dotenv/config";
import { createInterface } from "node:readline";
import { prisma } from "../src/lib/db";
import { hashPassword } from "../src/lib/password";

function demanderMotDePasse(question: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  // Masque la saisie : seule la question s'affiche.
  const sortie = rl as unknown as { _writeToOutput: (s: string) => void; output: NodeJS.WritableStream };
  sortie._writeToOutput = (s) => {
    if (s.includes(question)) sortie.output.write(s);
  };
  return new Promise((resolve) =>
    rl.question(question, (reponse) => {
      rl.close();
      process.stdout.write("\n");
      resolve(reponse);
    })
  );
}

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email || !email.includes("@")) throw new Error("Usage : npm run creer-compte -- moi@exemple.fr");
  const autorise = process.env.AUTH_ALLOWED_EMAIL?.toLowerCase();
  if (autorise && autorise !== email) throw new Error(`AUTH_ALLOWED_EMAIL vaut ${autorise} : seule cette adresse pourra se connecter.`);

  const motDePasse = await demanderMotDePasse("Mot de passe (8 caractères minimum) : ");
  if (motDePasse.length < 8) throw new Error("Mot de passe trop court (8 caractères minimum).");
  if ((await demanderMotDePasse("Confirmation : ")) !== motDePasse) throw new Error("La confirmation ne correspond pas.");

  const passwordHash = await hashPassword(motDePasse);
  // Réinitialise aussi la double authentification : secours si le téléphone et
  // les codes de secours sont perdus.
  const sans2fa = { totpActif: false, totpSecret: null, totpDernierPas: null, codesSecours: [] };
  await prisma.authUser.upsert({ where: { email }, create: { email, passwordHash }, update: { passwordHash, ...sans2fa } });
  console.log(`Compte ${email} prêt (double authentification désactivée) : connectez-vous sur /connexion.`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
