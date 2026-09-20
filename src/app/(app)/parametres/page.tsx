import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ChangePasswordForm } from "./change-password-form";
import { NameForm } from "./name-form";

export default async function ParametresPage() {
  const session = await auth();
  const user = session?.user?.email
    ? await prisma.authUser.findUnique({ where: { email: session.user.email }, select: { name: true } })
    : null;

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Paramètres</h1>
      <div className="space-y-2">
        <h2 className="text-sm font-medium text-muted-foreground">Nom affiché</h2>
        <NameForm defaultName={user?.name ?? ""} />
      </div>
      <div className="space-y-2">
        <h2 className="text-sm font-medium text-muted-foreground">Mot de passe</h2>
        <ChangePasswordForm />
      </div>
    </div>
  );
}
