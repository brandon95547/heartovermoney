// What a form's Server Action answered: an error, or a confirmation, under its button.
export function Message({ state }: { state: { error?: string; ok?: string } | undefined }) {
  if (state?.error) return <p role="alert" className="mt-2 text-sm text-alert">{state.error}</p>;
  if (state?.ok) return <p role="status" className="mt-2 text-sm text-go">{state.ok}</p>;
  return null;
}
