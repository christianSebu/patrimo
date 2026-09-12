import { sendMagicLink } from "./actions";

export default async function ConnexionPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const { callbackUrl } = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-1 text-center">
          <h1 className="text-2xl font-semibold">Patrimo</h1>
          <p className="text-sm text-neutral-500">
            Connexion par lien magique
          </p>
        </div>
        <form action={sendMagicLink} className="space-y-3">
          <input type="hidden" name="callbackUrl" value={callbackUrl ?? ""} />
          <input
            type="email"
            name="email"
            required
            autoFocus
            placeholder="ton@email.com"
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-neutral-500 dark:border-neutral-700 dark:bg-neutral-900"
          />
          <button
            type="submit"
            className="w-full rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
          >
            Recevoir le lien de connexion
          </button>
        </form>
      </div>
    </main>
  );
}
