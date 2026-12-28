"use client";

// A form's Server Action, sent so that an error leaves everything typed where it is. React
// empties a form after its `action` runs, whatever the answer; sending it from `onSubmit` doesn't,
// and `action` stays for a page whose script hasn't loaded yet. Once the answer has no error, the
// form goes back to its saved values, as React would have done.
import { startTransition, useActionState, useEffect, useRef } from "react";

export function useKeptForm<S extends { error?: string } | undefined>(
  action: (state: Awaited<S>, form: FormData) => Promise<S>,
  // Asked first, for a change that can't be undone.
  confirmText?: string,
) {
  const [state, send, pending] = useActionState<S, FormData>(action, undefined as Awaited<S>);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state && !state.error) ref.current?.reset();
  }, [state]);
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending || (confirmText && !window.confirm(confirmText))) return;
    const form = new FormData(e.currentTarget);
    startTransition(() => send(form));
  };
  return { state, pending, form: { ref, action: send, onSubmit } };
}
