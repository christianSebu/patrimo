import { ChangePasswordForm } from "./change-password-form";

export default function ParametresPage() {
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Paramètres</h1>
      <div className="space-y-2">
        <h2 className="text-sm font-medium text-muted-foreground">Mot de passe</h2>
        <ChangePasswordForm />
      </div>
    </div>
  );
}
