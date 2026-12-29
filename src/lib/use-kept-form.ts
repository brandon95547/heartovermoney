"use client";

// A form's Server Action, sent so that an error leaves everything typed where it is. React
// empties a form after its `action` runs, whatever the answer; sending it from `onSubmit` doesn't,
// and `action` stays for a page whose script hasn't loaded yet. Once the answer has no error, the
// form goes back to its saved values, as React would have done, unless the answer says `keep`
// (there is more to type before it is done).
import { startTransition, useActionState, useEffect, useRef, useState } from "react";

export function useKeptForm<S extends { error?: string; keep?: boolean } | undefined>(
  action: (state: Awaited<S>, form: FormData) => Promise<S>,
  { confirmText, check }: {
    // Asked first, for a change that can't be undone.
    confirmText?: string;
    // Why the form can't be sent as it is, or null. Nothing is sent, and everything stays typed.
    check?: (form: FormData) => string | null;
  } = {},
) {
  const [state, send, pending] = useActionState<S, FormData>(action, undefined as Awaited<S>);
  const [problem, setProblem] = useState<string | null>(null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state && !state.error && !state.keep) ref.current?.reset();
  }, [state]);
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    const form = new FormData(e.currentTarget);
    const found = check?.(form) ?? null;
    setProblem(found);
    if (found || (confirmText && !window.confirm(confirmText))) return;
    startTransition(() => send(form));
  };
  // A failed check is shown where the server's own answer would be.
  return { state: problem ? ({ error: problem } as Awaited<S>) : state, pending, form: { ref, action: send, onSubmit } };
}
