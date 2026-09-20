"use client";

import { useActionState } from "react";
import { updateName, type UpdateNameState } from "./actions";

const initialState: UpdateNameState = {};

export function NameForm({ defaultName }: { defaultName: string }) {
  const [state, formAction, isPending] = useActionState(updateName, initialState);

  return (
    <form action={formAction} className="max-w-sm space-y-3">
      <input
        type="text"
        name="name"
        required
        defaultValue={defaultName}
        placeholder="Prénom Nom"
        className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20"
      />
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.success && <p className="text-sm text-green-600">Nom mis à jour.</p>}
      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        Enregistrer
      </button>
    </form>
  );
}
